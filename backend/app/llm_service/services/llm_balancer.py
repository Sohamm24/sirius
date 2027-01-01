import asyncio
import json
import logging
import random
import time
from typing import Any

import httpx

from app.config.settings import settings
from app.llm_service.models.llm import ModelEndpointState
from app.llm_service.services.guardrails import apply_input_guardrails, apply_output_guardrails
from app.llm_service.type import BatchProgressCallback
from app.llm_service.utils.token_utils import estimate_tokens

logger = logging.getLogger(__name__)

GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"


class DistributedLLMBalancer:
    """
    Distributes reconciliation reasoning across multiple Groq models using:
    1. Complexity-tiered routing + Least-In-Flight Weighted Selection
    2. Per-model sliding-window RPM/TPM Token-Bucket rate limiting
    3. Circuit-breaker failover across healthy sibling models
    4. Token-budgeted dynamic micro-batching (bin-packing)
    5. Concurrent async worker pool with jittered exponential backoff
    """

    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._rr_cursor = 0
        self.models: list[ModelEndpointState] = [
            ModelEndpointState(
                model_id="openai/gpt-oss-120b",
                tier="heavy",
                weight=2,
                rpm_limit=24,
                tpm_limit=55000,
            ),
            ModelEndpointState(
                model_id="qwen/qwen3.8-27b",
                tier="heavy",
                weight=2,
                rpm_limit=24,
                tpm_limit=55000,
            ),
            ModelEndpointState(
                model_id="openai/gpt-oss-20b",
                tier="fast",
                weight=3,
                rpm_limit=30,
                tpm_limit=75000,
            ),
        ]

    @staticmethod
    def pack_micro_batches(
        clusters: list[dict[str, Any]],
        token_budget: int | None = None,
        max_items: int | None = None,
    ) -> list[list[dict[str, Any]]]:
        budget = token_budget or settings.LLM_BATCH_TOKEN_BUDGET
        cap = max_items or settings.LLM_MAX_CLUSTERS_PER_BATCH
        if not clusters:
            return []

        weighted = []
        for cluster in clusters:
            tok = estimate_tokens(json.dumps(cluster, default=str))
            weighted.append((tok, cluster))
        # Pack largest clusters first to minimize batch count & variance
        weighted.sort(key=lambda item: item[0], reverse=True)

        bins: list[list[dict[str, Any]]] = []
        bin_tokens: list[int] = []

        for tok, cluster in weighted:
            placed = False
            for idx in range(len(bins)):
                if len(bins[idx]) < cap and (bin_tokens[idx] + tok) <= budget:
                    bins[idx].append(cluster)
                    bin_tokens[idx] += tok
                    placed = True
                    break
            if not placed:
                bins.append([cluster])
                bin_tokens.append(tok)

        return bins

    async def _acquire_model(self, prefer_tier: str, est_tokens: int) -> ModelEndpointState:
        for _attempt in range(25):
            async with self._lock:
                now = time.monotonic()
                preferred = [m for m in self.models if m.tier == prefer_tier and m.can_accept(est_tokens, now)]
                fallback = [m for m in self.models if m.can_accept(est_tokens, now)]
                candidates = preferred or fallback
                if candidates:
                    # Score by (in_flight / weight) + slight round-robin tie-breaker
                    self._rr_cursor = (self._rr_cursor + 1) % len(self.models)
                    chosen = min(
                        candidates,
                        key=lambda m: (
                            m.in_flight / max(1, m.weight),
                            m.total_requests,
                        ),
                    )
                    chosen.record_dispatch(est_tokens, now)
                    return chosen
            await asyncio.sleep(0.35 + random.uniform(0.05, 0.2))

        # Last resort if all buckets are saturated: pick lowest in-flight model
        async with self._lock:
            chosen = min(self.models, key=lambda m: m.in_flight)
            chosen.record_dispatch(est_tokens, time.monotonic())
            return chosen

    async def _invoke_groq_batch(
        self,
        batch: list[dict[str, Any]],
        template_id: str,
        client: httpx.AsyncClient,
    ) -> tuple[list[dict[str, Any]], str, int]:
        is_complex = any(
            abs(c.get("discrepancy_inr", 0.0)) >= 5000 or len(c.get("candidates", [])) > 1
            for c in batch
        )
        prefer_tier = "heavy" if is_complex else "fast"

        system_prompt = (
            "You are Sirius, a senior financial reconciliation AI auditor.\n"
            f"Reconciliation template: {template_id}.\n"
            "For each cluster in `clusters`, inspect `primary` and `candidates` across uploaded sources.\n"
            "Output ONLY a JSON object: {\"decisions\": [...]}. Each item in `decisions` MUST match a cluster_id and have:\n"
            "- cluster_id (string)\n"
            "- decision: 'auto_accept' (only if clearly reconciled/matched within normal MDR/FX/timing tolerance) or 'needs_human_review'\n"
            "- reason_code: one of ['exact_match','fee_variance','currency_rounding','timing_gap','batch_settlement','amount_differs','missing_reference','possible_duplicate','unmatched_credit','partial_refund','chargeback_hold','batch_split_mismatch']\n"
            "- confidence: float between 0.0 and 1.0 (be conservative; <0.90 if uncertain)\n"
            "- expected_amount_inr: number (exact from primary/expected record)\n"
            "- observed_amount_inr: number (exact from best matched candidate, or 0 if missing)\n"
            "- matched_candidate_ref: string (exact reference_id from matched candidate, or 'Unmatched')\n"
            "- discrepancy_inr: number (expected_amount_inr - observed_amount_inr)\n"
            "- summary: concise 1-sentence factual audit explanation citing the actual reference IDs and INR amounts\n"
            "- suggested_action: concise recommendation for finance analyst\n"
            "CRITICAL: Never invent or alter reference IDs, dates, or amounts."
        )

        compact_clusters, _ = apply_input_guardrails(batch)
        if not compact_clusters:
            return self._heuristic_batch_fallback(batch), "heuristic-fallback", 0

        payload_obj = {"clusters": compact_clusters}
        user_content = json.dumps(payload_obj, default=str)
        est_tokens = estimate_tokens(system_prompt + user_content) + 700

        if not settings.GROQ_API_KEY:
            return self._heuristic_batch_fallback(batch), "heuristic-fallback", 0

        last_err: Exception | None = None
        for attempt in range(3):
            model_state = await self._acquire_model(prefer_tier, est_tokens)
            try:
                resp = await client.post(
                    GROQ_CHAT_URL,
                    headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
                    json={
                        "model": model_state.model_id,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_content},
                        ],
                        "response_format": {"type": "json_object"},
                        "temperature": 0.1,
                        "max_tokens": 2200,
                    },
                )
                if resp.status_code in {400, 429} or resp.status_code >= 500:
                    async with self._lock:
                        model_state.record_completion(0, success=False)
                    await asyncio.sleep((0.6 * (2**attempt)) + random.uniform(0.1, 0.3))
                    prefer_tier = "fast" if model_state.tier == "heavy" else "heavy"
                    continue

                resp.raise_for_status()
                data = resp.json()
                usage_tokens = int(data.get("usage", {}).get("total_tokens", est_tokens))
                async with self._lock:
                    model_state.record_completion(usage_tokens, success=True)

                raw_text = data["choices"][0]["message"]["content"]
                parsed = json.loads(raw_text)
                decisions = parsed.get("decisions", [])
                if isinstance(decisions, list) and decisions:
                    validated, violations, hallucinated = apply_output_guardrails(decisions, batch)
                    if violations or hallucinated:
                        logger.info(
                            "Output guardrails adjusted %d fields (%d hallucinated refs) for model %s",
                            violations,
                            hallucinated,
                            model_state.model_id,
                        )
                    if validated:
                        validated_ids = {d["cluster_id"] for d in validated}
                        missing = [c for c in batch if str(c["cluster_id"]) not in validated_ids]
                        if missing:
                            validated.extend(self._heuristic_batch_fallback(missing))
                        return validated, model_state.model_id, usage_tokens
            except Exception as exc:
                last_err = exc
                async with self._lock:
                    model_state.record_completion(0, success=False)
                await asyncio.sleep(0.5 * (attempt + 1))

        logger.warning("Falling back to deterministic scorer after LLM retries failed: %s", last_err)
        return self._heuristic_batch_fallback(batch), "heuristic-fallback", 0

    @staticmethod
    def _heuristic_batch_fallback(batch: list[dict[str, Any]]) -> list[dict[str, Any]]:
        decisions: list[dict[str, Any]] = []
        for c in batch:
            primary = c["primary"]
            candidates = c.get("candidates", [])
            best = candidates[0] if candidates else None
            exp_amt = float(primary.get("gross_amount", 0.0))
            obs_amt = float(best.get("net_amount", best.get("gross_amount", 0.0))) if best else 0.0
            diff = round(abs(exp_amt - obs_amt), 2)
            reason = c.get("suggested_reason") or ("unmatched_credit" if not best else "amount_differs")
            decisions.append(
                {
                    "cluster_id": c["cluster_id"],
                    "decision": "needs_human_review",
                    "reason_code": reason,
                    "confidence": 0.68 if best else 0.55,
                    "expected_amount_inr": exp_amt,
                    "observed_amount_inr": obs_amt,
                    "matched_candidate_ref": best["reference_id"] if best else "Unmatched",
                    "discrepancy_inr": diff,
                    "summary": (
                        f"Record {primary['reference_id']} (₹{exp_amt:,.2f}) flagged as {reason} "
                        f"against {best['reference_id'] if best else 'no matching record'} (₹{obs_amt:,.2f})."
                    ),
                    "suggested_action": "Verify settlement proof and approve or escalate.",
                }
            )
        return decisions

    async def process_clusters(
        self,
        clusters: list[dict[str, Any]],
        template_id: str,
        on_batch_done: BatchProgressCallback | None = None,
    ) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
        """
        Pack clusters into token-bounded batches and execute concurrently across worker pool.
        Returns (decisions_by_cluster_id, balancer_telemetry).
        """
        batches = self.pack_micro_batches(clusters)
        if not batches:
            return {}, {
                "batches_total": 0,
                "batches_completed": 0,
                "total_tokens": 0,
                "model_distribution": {},
                "elapsed_ms": 0,
            }

        started = time.perf_counter()
        semaphore = asyncio.Semaphore(settings.LLM_WORKER_CONCURRENCY)
        results_by_id: dict[str, dict[str, Any]] = {}
        model_counts: dict[str, int] = {}
        total_tokens = 0
        completed_batches = 0
        processed_clusters = 0
        progress_lock = asyncio.Lock()

        async with httpx.AsyncClient(timeout=40.0) as client:
            async def run_one(batch_items: list[dict[str, Any]]) -> None:
                nonlocal completed_batches, processed_clusters, total_tokens
                async with semaphore:
                    decisions, model_used, tokens = await self._invoke_groq_batch(
                        batch_items, template_id, client
                    )
                    async with progress_lock:
                        model_counts[model_used] = model_counts.get(model_used, 0) + len(batch_items)
                        total_tokens += tokens
                        for d in decisions:
                            cid = str(d.get("cluster_id", ""))
                            if cid:
                                d["_model_used"] = model_used
                                results_by_id[cid] = d
                        completed_batches += 1
                        processed_clusters += len(batch_items)
                        if on_batch_done:
                            await on_batch_done(
                                completed_batches,
                                len(batches),
                                processed_clusters,
                                model_used,
                            )

            await asyncio.gather(*(run_one(b) for b in batches))

        elapsed_ms = int((time.perf_counter() - started) * 1000)
        telemetry = {
            "batches_total": len(batches),
            "batches_completed": completed_batches,
            "total_tokens": total_tokens,
            "model_distribution": model_counts,
            "elapsed_ms": elapsed_ms,
            "worker_concurrency": settings.LLM_WORKER_CONCURRENCY,
        }
        return results_by_id, telemetry
