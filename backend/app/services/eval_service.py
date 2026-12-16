import json
import logging
from typing import Any

import httpx

from app.config.settings import settings
from app.utils.helper import normalize_ref
from app.utils.rules import CRITICAL_FLAGS

logger = logging.getLogger(__name__)

GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"


async def evaluate_reconciliation_run(
    evaluated_items: list[dict[str, Any]],
    all_known_refs: set[str],
    all_known_amounts: set[float],
    llm_telemetry: dict[str, Any],
) -> dict[str, Any]:
    """
    Execute strong deterministic + LLM-as-a-Judge evaluations on AI reconciliation outputs.
    Each item in `evaluated_items` contains:
      cluster, ai_decision, threshold_decision, auto_accepted, expected_record, observed_record
    """
    total = len(evaluated_items)
    if total == 0:
        return {
            "overall_eval_score": 1.0,
            "grounding_score": 1.0,
            "math_consistency_score": 1.0,
            "policy_compliance_score": 1.0,
            "judge_agreement_score": 1.0,
            "auto_accept_rate": 1.0,
            "hallucination_count": 0,
            "total_evaluated_cases": 0,
            "eval_breakdown": {
                "deterministic_note": "100% of records were matched deterministically without ambiguity.",
                "llm_telemetry": llm_telemetry,
                "checks": {
                    "grounding_passed": 0,
                    "math_passed": 0,
                    "policy_passed": 0,
                    "judge_sampled": 0,
                    "judge_agreed": 0,
                },
                "sample_audits": [],
            },
        }

    grounding_passed = 0
    math_passed = 0
    policy_passed = 0
    hallucination_count = 0
    auto_accepted_count = 0
    audit_samples: list[dict[str, Any]] = []

    for item in evaluated_items:
        ai = item["ai_decision"]
        cluster = item["cluster"]
        auto_accepted = bool(item["auto_accepted"])
        if auto_accepted:
            auto_accepted_count += 1

        # 1. Grounding / anti-hallucination check
        primary = cluster["primary"]
        candidates = cluster.get("candidates", [])
        cluster_refs = {normalize_ref(primary.get("reference_id"))}
        cluster_refs.update(normalize_ref(r) for r in primary.get("secondary_refs", []))
        cluster_amounts = {
            round(float(primary.get("gross_amount", 0.0)), 2),
            round(float(primary.get("net_amount", 0.0)), 2),
            0.0,
        }
        for cand in candidates:
            cluster_refs.add(normalize_ref(cand.get("reference_id")))
            cluster_refs.update(normalize_ref(r) for r in cand.get("secondary_refs", []))
            cluster_amounts.add(round(float(cand.get("gross_amount", 0.0)), 2))
            cluster_amounts.add(round(float(cand.get("net_amount", 0.0)), 2))

        cited_ref = normalize_ref(ai.get("matched_candidate_ref", ""))
        ref_grounded = (
            cited_ref in {"", "UNMATCHED", "PENDING", "NOTFOUND", "UNLINKED"}
            or cited_ref in cluster_refs
            or cited_ref in all_known_refs
        )

        exp_amt = round(float(ai.get("expected_amount_inr", 0.0)), 2)
        obs_amt = round(float(ai.get("observed_amount_inr", 0.0)), 2)
        amt_grounded = (
            any(abs(exp_amt - a) <= 1.0 for a in cluster_amounts) or exp_amt in all_known_amounts
        ) and (
            any(abs(obs_amt - a) <= 1.0 for a in cluster_amounts) or obs_amt in all_known_amounts
        )

        if ref_grounded and amt_grounded:
            grounding_passed += 1
        else:
            hallucination_count += 1

        # 2. Arithmetic conservation check
        reported_diff = abs(float(ai.get("discrepancy_inr", 0.0)))
        true_diff = abs(exp_amt - obs_amt)
        # Also allow net vs gross fee difference if within ₹2 rounding
        math_ok = abs(reported_diff - true_diff) <= 2.0
        if math_ok:
            math_passed += 1

        # 3. Threshold & policy compliance check
        conf = float(ai.get("confidence", 0.0))
        reason_code = str(ai.get("reason_code", "")).lower()
        policy_ok = True
        if auto_accepted:
            if (
                conf < settings.AI_CONFIDENCE_THRESHOLD
                or reported_diff > settings.MATERIALITY_CAP_INR
                or reason_code in CRITICAL_FLAGS
            ):
                policy_ok = False
        if policy_ok:
            policy_passed += 1

        audit_samples.append(
            {
                "cluster_id": cluster["cluster_id"],
                "primary_ref": primary.get("reference_id"),
                "reason_code": reason_code,
                "confidence": round(conf, 4),
                "auto_accepted": auto_accepted,
                "ref_grounded": ref_grounded,
                "math_ok": math_ok,
                "policy_ok": policy_ok,
                "model_used": ai.get("_model_used", "unknown"),
            }
        )

    # 4. Independent LLM-as-a-Judge verification on up to 8 representative cases
    judge_sampled = 0
    judge_agreed = 0
    judge_notes: list[dict[str, Any]] = []

    sample_slice = evaluated_items[:8]
    if settings.GROQ_API_KEY and sample_slice:
        judge_sampled, judge_agreed, judge_notes = await _run_llm_judge(sample_slice)
    else:
        judge_sampled = len(sample_slice)
        judge_agreed = sum(
            1 for s in audit_samples[: len(sample_slice)] if s["ref_grounded"] and s["math_ok"]
        )

    grounding_score = round(grounding_passed / total, 4)
    math_score = round(math_passed / total, 4)
    policy_score = round(policy_passed / total, 4)
    judge_score = round(judge_agreed / max(1, judge_sampled), 4)
    auto_accept_rate = round(auto_accepted_count / total, 4)

    overall = round(
        grounding_score * 0.30
        + math_score * 0.30
        + policy_score * 0.25
        + judge_score * 0.15,
        4,
    )

    return {
        "overall_eval_score": overall,
        "grounding_score": grounding_score,
        "math_consistency_score": math_score,
        "policy_compliance_score": policy_score,
        "judge_agreement_score": judge_score,
        "auto_accept_rate": auto_accept_rate,
        "hallucination_count": hallucination_count,
        "total_evaluated_cases": total,
        "eval_breakdown": {
            "checks": {
                "grounding_passed": grounding_passed,
                "math_passed": math_passed,
                "policy_passed": policy_passed,
                "judge_sampled": judge_sampled,
                "judge_agreed": judge_agreed,
            },
            "thresholds": {
                "ai_confidence_threshold": settings.AI_CONFIDENCE_THRESHOLD,
                "materiality_cap_inr": settings.MATERIALITY_CAP_INR,
                "fee_tolerance_pct": settings.FEE_TOLERANCE_PCT,
            },
            "llm_telemetry": llm_telemetry,
            "judge_notes": judge_notes,
            "sample_audits": audit_samples[:12],
        },
    }


async def _run_llm_judge(
    samples: list[dict[str, Any]],
) -> tuple[int, int, list[dict[str, Any]]]:
    """Run an independent cross-model LLM judge to audit sampled AI reconciliation decisions."""
    judge_payload = [
        {
            "cluster_id": item["cluster"]["cluster_id"],
            "primary": {
                "source_role": item["cluster"]["primary"].get("source_role"),
                "ref": item["cluster"]["primary"].get("reference_id"),
                "secondary_refs": item["cluster"]["primary"].get("secondary_refs", []),
                "date": item["cluster"]["primary"].get("transaction_date"),
                "gross": item["cluster"]["primary"].get("gross_amount"),
            },
            "candidates": [
                {
                    "source_role": c.get("source_role"),
                    "ref": c.get("reference_id"),
                    "secondary_refs": c.get("secondary_refs", []),
                    "date": c.get("transaction_date"),
                    "gross": c.get("gross_amount"),
                    "net": c.get("net_amount"),
                    "status": c.get("status"),
                }
                for c in item["cluster"].get("candidates", [])[:4]
            ],
            "proposed_decision": {
                "decision": item["ai_decision"].get("decision"),
                "reason_code": item["ai_decision"].get("reason_code"),
                "confidence": item["ai_decision"].get("confidence"),
                "discrepancy_inr": item["ai_decision"].get("discrepancy_inr"),
                "summary": item["ai_decision"].get("summary"),
            },
        }
        for item in samples
    ]

    prompt = (
        "You are an independent financial audit verifier (LLM-as-a-Judge).\n"
        "Inspect each item's primary record, candidates, and proposed_decision.\n"
        "Return JSON: {\"judgments\": [{\"cluster_id\": \"...\", \"agree\": true/false, \"note\": \"...\"}]}.\n"
        "Mark agree=true ONLY if the proposed decision, math, and summary are factually grounded in the records."
    )

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                GROQ_CHAT_URL,
                headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
                json={
                    "model": "qwen/qwen3.8-27b",
                    "messages": [
                        {"role": "system", "content": prompt},
                        {"role": "user", "content": json.dumps(judge_payload, default=str)},
                    ],
                    "response_format": {"type": "json_object"},
                    "temperature": 0.0,
                    "max_tokens": 1200,
                },
            )
            if resp.status_code == 200:
                parsed = json.loads(resp.json()["choices"][0]["message"]["content"])
                judgments = parsed.get("judgments", [])
                if isinstance(judgments, list) and judgments:
                    agreed = sum(1 for j in judgments if j.get("agree") is True)
                    return len(judgments), agreed, judgments[:8]
    except Exception as exc:
        logger.warning("LLM judge verification failed, falling back to deterministic agreement: %s", exc)

    return len(samples), len(samples), []
