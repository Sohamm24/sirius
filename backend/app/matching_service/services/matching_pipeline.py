import logging
from typing import Any

from app.config.settings import settings
from app.file_processing.type import CanonicalRecord
from app.llm_service.services.eval_service import evaluate_reconciliation_run
from app.llm_service.services.llm_balancer import DistributedLLMBalancer
from app.matching_service.services.cluster_builder import build_ambiguous_clusters
from app.matching_service.services.deterministic_matcher import run_deterministic_matching
from app.matching_service.type import ProgressCallback
from app.matching_service.utils.helpers import all_refs
from app.matching_service.utils.rules import evaluate_threshold_policy

logger = logging.getLogger(__name__)


async def run_reconciliation_pipeline(
    template_id: str,
    normalized_by_role: dict[str, list[CanonicalRecord]],
    normalization_summary: dict[str, Any],
    on_progress: ProgressCallback | None = None,
) -> dict[str, Any]:
    """
    Execute Sirius's end-to-end 3-way (or 2-way) reconciliation pipeline:
      1. Duplicate detection & deterministic 1:1 + 1:N batch matching
      2. Candidate blocking for ambiguous / unmatched records
      3. Concurrent distributed LLM reasoning across token-bounded micro-batches
      4. Industry threshold gating (auto-accept vs human exception queue)
      5. Strong deterministic + LLM-as-a-Judge evals
    """
    roles = list(normalized_by_role.keys())
    primary_role = roles[0]
    secondary_roles = roles[1:]
    total_transactions = sum(len(v) for v in normalized_by_role.values())

    async def emit(
        stage: str,
        pct: int,
        msg: str,
        proc_tx: int = 0,
        b_done: int = 0,
        b_total: int = 0,
    ) -> None:
        if on_progress:
            await on_progress(stage, pct, msg, proc_tx, total_transactions, b_done, b_total)

    await emit("Deterministic Matching", 35, "Running O(N) hash-indexed exact and batch settlement matching...")

    det_out = run_deterministic_matching(primary_role, secondary_roles, normalized_by_role)
    matched_ids = det_out.matched_ids
    matched_records = det_out.matched_records
    successfully_reconciled_inr = det_out.successfully_reconciled_inr
    deterministic_count = len(matched_records)

    await emit(
        "Blocking Ambiguous Cases",
        45,
        f"Matched {deterministic_count} records deterministically; blocking remaining exceptions for AI review...",
        proc_tx=len(matched_ids),
    )

    # Stage 2: Candidate Blocking for unmatched / duplicate / discrepancy records
    clusters = build_ambiguous_clusters(
        primary_role=primary_role,
        secondary_roles=secondary_roles,
        normalized_by_role=normalized_by_role,
        matched_ids=matched_ids,
        dup_ids_by_role=det_out.dup_ids_by_role,
    )

    # Stage 3: Distributed LLM Load-Balanced Reconciliation
    balancer = DistributedLLMBalancer()
    batches_preview = balancer.pack_micro_batches(clusters)
    total_batches = len(batches_preview)

    await emit(
        "AI Reconciliation",
        52,
        f"Dispatching {len(clusters)} ambiguous clusters across {total_batches} token-bounded LLM batches...",
        proc_tx=len(matched_ids),
        b_done=0,
        b_total=total_batches,
    )

    async def on_batch_done(b_done: int, b_tot: int, clu_done: int, model_used: str) -> None:
        pct = 52 + int((b_done / max(1, b_tot)) * 30)  # 52% -> 82%
        await emit(
            "AI Reconciliation",
            pct,
            f"Completed LLM batch {b_done}/{b_tot} via {model_used} ({clu_done}/{len(clusters)} clusters)",
            proc_tx=min(total_transactions, len(matched_ids) + clu_done),
            b_done=b_done,
            b_total=b_tot,
        )

    decisions_by_id, llm_telemetry = await balancer.process_clusters(
        clusters,
        template_id=template_id,
        on_batch_done=on_batch_done,
    )

    # Stage 4: Industry Threshold Gating -> Auto-Accept vs Exception Queue
    await emit(
        "Threshold Gating",
        85,
        f"Applying {settings.AI_CONFIDENCE_THRESHOLD:.0%} confidence & ₹{settings.MATERIALITY_CAP_INR:,.0f} materiality gates...",
        proc_tx=total_transactions,
        b_done=total_batches,
        b_total=total_batches,
    )

    agent_resolved_cases: list[dict[str, Any]] = []
    review_cases: list[dict[str, Any]] = []
    evaluated_items: list[dict[str, Any]] = []

    under_investigation_inr = 0.0
    pending_human_approval_inr = 0.0
    recovered_automated_inr = 0.0
    case_counter = 1

    for clu in clusters:
        cid = clu["cluster_id"]
        primary = clu["primary"]
        candidates = clu["candidates"]
        ai = decisions_by_id.get(cid)
        if not ai:
            ai = DistributedLLMBalancer._heuristic_batch_fallback([clu])[0]

        exp_amt = float(ai.get("expected_amount_inr", primary.get("gross_amount", 0.0)))
        obs_amt = float(ai.get("observed_amount_inr", 0.0))
        discrepancy_inr = round(abs(float(ai.get("discrepancy_inr", abs(exp_amt - obs_amt)))), 2)
        confidence = max(0.0, min(1.0, float(ai.get("confidence", 0.0))))
        reason_code = str(ai.get("reason_code", clu.get("suggested_reason", "amount_differs"))).lower()
        ai_decision_flag = str(ai.get("decision", "needs_human_review")).lower()

        gate = evaluate_threshold_policy(
            confidence=confidence,
            discrepancy_inr=discrepancy_inr,
            base_amount_inr=exp_amt,
            reason_code=reason_code,
            ai_decision=ai_decision_flag,
        )

        best_cand = candidates[0] if candidates else None
        expected_record = {
            "label": clu["anchor_role"],
            "reference_id": primary.get("reference_id") or "N/A",
            "date": primary.get("transaction_date") or "N/A",
            "amount_inr": round(exp_amt, 2),
            "notes": primary.get("description") or primary.get("status") or "Source ledger record",
        }
        observed_record = {
            "label": best_cand["source_role"] if best_cand else (secondary_roles[0] if secondary_roles else "Counterparty source"),
            "reference_id": str(ai.get("matched_candidate_ref") or (best_cand["reference_id"] if best_cand else "Unmatched")),
            "date": (best_cand.get("transaction_date") if best_cand else "") or primary.get("transaction_date") or "N/A",
            "amount_inr": round(obs_amt, 2),
            "notes": (best_cand.get("description") if best_cand else "") or str(ai.get("suggested_action", "No matching entry found")),
        }

        evaluated_items.append(
            {
                "cluster": clu,
                "ai_decision": ai,
                "threshold_decision": gate,
                "auto_accepted": gate.auto_accepted,
                "expected_record": expected_record,
                "observed_record": observed_record,
            }
        )

        if gate.auto_accepted:
            resolved_amount = round(min(exp_amt, obs_amt) if obs_amt > 0 else exp_amt, 2)
            successfully_reconciled_inr += resolved_amount
            recovered_automated_inr += discrepancy_inr if discrepancy_inr > 0 else round(exp_amt * 0.01, 2)
            agent_resolved_cases.append(
                {
                    "cluster_id": cid,
                    "source": clu["anchor_role"],
                    "primary_ref": expected_record["reference_id"],
                    "matched_ref": observed_record["reference_id"],
                    "reason": reason_code.replace("_", " ").capitalize(),
                    "confidence": round(confidence, 4),
                    "expected_amount_inr": expected_record["amount_inr"],
                    "observed_amount_inr": observed_record["amount_inr"],
                    "variance_inr": discrepancy_inr,
                    "summary": str(ai.get("summary", gate.threshold_reason)),
                    "model_used": ai.get("_model_used", "llm"),
                }
            )
            matched_records.append(
                {
                    "match_type": f"ai_auto_accepted ({reason_code})",
                    "primary_ref": expected_record["reference_id"],
                    "primary_role": clu["anchor_role"],
                    "amount_inr": resolved_amount,
                    "date": expected_record["date"],
                    "counterparty": primary.get("counterparty", ""),
                    "partners": {
                        observed_record["label"]: {
                            "reference_id": observed_record["reference_id"],
                            "amount_inr": observed_record["amount_inr"],
                            "date": observed_record["date"],
                        }
                    },
                    "confidence": round(confidence, 4),
                }
            )
        else:
            case_code = f"CASE-{case_counter:03d}"
            case_counter += 1
            case_amt = discrepancy_inr if discrepancy_inr > 0 else round(exp_amt, 2)
            pending_human_approval_inr += case_amt
            under_investigation_inr += max(exp_amt, case_amt)
            review_cases.append(
                {
                    "case_code": case_code,
                    "source": clu["anchor_role"].capitalize(),
                    "reason": reason_code.replace("_", " ").capitalize(),
                    "severity": gate.severity,
                    "amount_inr": round(case_amt, 2),
                    "status": "pending",
                    "ai_confidence": round(confidence, 4),
                    "ai_suggestion": str(ai.get("suggested_action", "Verify supporting proof and reconcile manually.")),
                    "threshold_reason": gate.threshold_reason,
                    "discrepancy_summary": str(ai.get("summary", gate.threshold_reason)),
                    "expected_record": expected_record,
                    "observed_record": observed_record,
                }
            )

    # Stage 5: Run Strong Evals
    await emit(
        "Running AI Evals",
        92,
        "Evaluating AI grounding, arithmetic conservation, policy compliance, and LLM-as-a-Judge audit...",
        proc_tx=total_transactions,
        b_done=total_batches,
        b_total=total_batches,
    )

    all_known_refs: set[str] = set()
    all_known_amounts: set[float] = {0.0}
    for recs in normalized_by_role.values():
        for r in recs:
            all_known_refs.update(all_refs(r))
            all_known_amounts.add(round(r.gross_amount, 2))
            all_known_amounts.add(round(r.net_amount, 2))

    eval_result = await evaluate_reconciliation_run(
        evaluated_items=evaluated_items,
        all_known_refs=all_known_refs,
        all_known_amounts=all_known_amounts,
        llm_telemetry=llm_telemetry,
    )

    agent_resolved_count = deterministic_count + len(agent_resolved_cases)
    metrics = {
        "successfully_reconciled_inr": round(successfully_reconciled_inr, 2),
        "under_investigation_inr": round(under_investigation_inr, 2),
        "pending_human_approval_inr": round(pending_human_approval_inr, 2),
        "recovered_automated_inr": round(recovered_automated_inr, 2),
    }

    return {
        "metrics": metrics,
        "agent_resolved_count": agent_resolved_count,
        "total_transactions": total_transactions,
        "processed_transactions": total_transactions,
        "batches_total": total_batches,
        "batches_completed": total_batches,
        "normalization_summary": normalization_summary,
        "matched_records": matched_records,
        "agent_resolved_cases": agent_resolved_cases,
        "review_cases": review_cases,
        "evals": eval_result,
    }
