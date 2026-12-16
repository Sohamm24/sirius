from collections import defaultdict
import logging
from typing import Any, Awaitable, Callable

from app.config.settings import settings
from app.services.eval_service import evaluate_reconciliation_run
from app.services.llm_service import DistributedLLMBalancer
from app.services.normalization_service import CanonicalRecord
from app.utils.helper import days_between, normalize_ref
from app.utils.rules import evaluate_threshold_policy

logger = logging.getLogger(__name__)


def _all_refs(rec: CanonicalRecord) -> set[str]:
    refs = {normalize_ref(rec.reference_id)}
    refs.update(normalize_ref(r) for r in rec.secondary_refs)
    if rec.batch_id:
        refs.add(normalize_ref(rec.batch_id))
    refs.discard("")
    return refs


def _detect_source_duplicates(records: list[CanonicalRecord]) -> set[str]:
    """Identify canonical_ids that appear duplicated within the same source file."""
    seen: dict[tuple[str, float, str], list[CanonicalRecord]] = defaultdict(list)
    for r in records:
        if r.reference_id.startswith("UNREF-"):
            key = (r.counterparty.lower(), round(r.gross_amount, 2), r.transaction_date)
        else:
            key = (r.reference_id, round(r.gross_amount, 2), r.transaction_date)
        seen[key].append(r)

    dup_ids: set[str] = set()
    for group in seen.values():
        if len(group) > 1:
            for item in group[1:]:
                dup_ids.add(item.canonical_id)
    return dup_ids


def _score_candidate(primary: CanonicalRecord, cand: CanonicalRecord) -> float:
    """Compute candidate similarity score for blocking."""
    score = 0.0
    p_refs = _all_refs(primary)
    c_refs = _all_refs(cand)
    if p_refs & c_refs:
        score += 5.0

    # Amount proximity
    base_amt = max(1.0, primary.gross_amount)
    cand_amt = cand.net_amount if cand.net_amount > 0 else cand.gross_amount
    pct_diff = abs(primary.gross_amount - cand_amt) / base_amt
    if abs(primary.gross_amount - cand.gross_amount) <= settings.ROUNDING_TOLERANCE_INR:
        score += 3.0
    elif pct_diff <= 0.05:
        score += 2.2
    elif pct_diff <= 0.25:
        score += 1.0

    # Date proximity
    day_gap = days_between(primary.transaction_date, cand.transaction_date)
    if day_gap is not None:
        if day_gap == 0:
            score += 1.5
        elif day_gap <= settings.DATE_WINDOW_DAYS:
            score += 1.0
        elif day_gap <= 7:
            score += 0.4

    # Counterparty overlap
    if primary.counterparty and cand.counterparty:
        p_tokens = set(primary.counterparty.lower().split())
        c_tokens = set(cand.counterparty.lower().split())
        if p_tokens & c_tokens:
            score += 0.8

    return score


def _infer_hint_reason(
    primary: CanonicalRecord,
    candidates: list[CanonicalRecord],
    is_duplicate: bool,
) -> str:
    if is_duplicate:
        return "possible_duplicate"
    if not candidates:
        return "timing_gap" if primary.status in {"authorized", "pending", "processing"} else "missing_reference"

    best = candidates[0]
    if best.status in {"dispute", "chargeback", "held", "on_hold"} or (
        best.gross_amount > 0 and best.net_amount == 0
    ):
        return "chargeback_hold"
    if best.status in {"refund", "partial_refund"} or "refund" in best.description.lower():
        return "partial_refund"

    diff = abs(primary.gross_amount - best.net_amount)
    if diff <= max(settings.ROUNDING_TOLERANCE_INR, primary.gross_amount * 0.03):
        return "fee_variance"
    if primary.currency != best.currency or "fx" in best.description.lower() or "swift" in best.reference_id.lower():
        return "currency_rounding"
    return "amount_differs"


async def run_reconciliation_pipeline(
    template_id: str,
    normalized_by_role: dict[str, list[CanonicalRecord]],
    normalization_summary: dict[str, Any],
    on_progress: Callable[[str, int, str, int, int, int, int], Awaitable[None]] | None = None,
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

    primary_records = normalized_by_role[primary_role]
    secondary_records_by_role = {r: normalized_by_role[r] for r in secondary_roles}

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

    # Track matched canonical IDs across all files
    matched_ids: set[str] = set()
    dup_ids_by_role: dict[str, set[str]] = {
        role: _detect_source_duplicates(recs) for role, recs in normalized_by_role.items()
    }

    # Build reference index for secondary files
    ref_index: dict[str, dict[str, list[CanonicalRecord]]] = {}
    for role, recs in secondary_records_by_role.items():
        idx_map: dict[str, list[CanonicalRecord]] = defaultdict(list)
        for rec in recs:
            if rec.canonical_id in dup_ids_by_role[role]:
                continue
            for ref in _all_refs(rec):
                idx_map[ref].append(rec)
        ref_index[role] = idx_map

    matched_records: list[dict[str, Any]] = []
    successfully_reconciled_inr = 0.0
    recovered_automated_inr = 0.0

    # Stage 1A: Deterministic 1:1 exact / near-exact match across sources
    for p_rec in primary_records:
        if p_rec.canonical_id in dup_ids_by_role[primary_role]:
            continue

        p_refs = _all_refs(p_rec)
        matched_partners: dict[str, CanonicalRecord] = {}
        for sec_role in secondary_roles:
            candidates: list[CanonicalRecord] = []
            for ref in p_refs:
                candidates.extend(ref_index[sec_role].get(ref, []))

            for cand in candidates:
                if cand.canonical_id in matched_ids:
                    continue
                # Match if gross or net equals within rounding tolerance and date within window
                amt_ok = (
                    abs(p_rec.gross_amount - cand.gross_amount) <= settings.ROUNDING_TOLERANCE_INR
                    or abs(p_rec.gross_amount - cand.net_amount) <= settings.ROUNDING_TOLERANCE_INR
                )
                day_gap = days_between(p_rec.transaction_date, cand.transaction_date)
                date_ok = day_gap is None or day_gap <= settings.DATE_WINDOW_DAYS + 1
                status_ok = cand.status not in {"dispute", "chargeback", "held", "failed"}
                if amt_ok and date_ok and status_ok:
                    matched_partners[sec_role] = cand
                    break

        if len(matched_partners) == len(secondary_roles) and secondary_roles:
            matched_ids.add(p_rec.canonical_id)
            for partner in matched_partners.values():
                matched_ids.add(partner.canonical_id)
            successfully_reconciled_inr += p_rec.gross_amount
            matched_records.append(
                {
                    "match_type": "deterministic_exact",
                    "primary_ref": p_rec.reference_id,
                    "primary_role": primary_role,
                    "amount_inr": p_rec.gross_amount,
                    "date": p_rec.transaction_date,
                    "counterparty": p_rec.counterparty,
                    "partners": {
                        r: {
                            "reference_id": partner.reference_id,
                            "amount_inr": partner.net_amount,
                            "date": partner.transaction_date,
                        }
                        for r, partner in matched_partners.items()
                    },
                    "confidence": 1.0,
                }
            )

    # Stage 1B: Deterministic 1:N Batch Settlement Matching (when batch_id exists across 2nd & 3rd file)
    if len(secondary_roles) >= 2:
        gw_role = secondary_roles[0]
        bank_role = secondary_roles[1]
        gw_batches: dict[str, list[CanonicalRecord]] = defaultdict(list)
        for rec in secondary_records_by_role[gw_role]:
            if rec.canonical_id not in matched_ids and rec.canonical_id not in dup_ids_by_role[gw_role] and rec.batch_id:
                gw_batches[rec.batch_id].append(rec)

        for batch_id, gw_items in gw_batches.items():
            if len(gw_items) < 2:
                continue
            batch_sum = round(sum(item.net_amount for item in gw_items), 2)
            bank_cands = [
                b for b in ref_index[bank_role].get(batch_id, []) if b.canonical_id not in matched_ids
            ]
            for bank_rec in bank_cands:
                if abs(batch_sum - bank_rec.gross_amount) <= settings.ROUNDING_TOLERANCE_INR:
                    matched_ids.add(bank_rec.canonical_id)
                    for item in gw_items:
                        matched_ids.add(item.canonical_id)
                    successfully_reconciled_inr += bank_rec.gross_amount
                    matched_records.append(
                        {
                            "match_type": "deterministic_batch_1_to_n",
                            "primary_ref": batch_id,
                            "primary_role": gw_role,
                            "amount_inr": bank_rec.gross_amount,
                            "date": bank_rec.transaction_date,
                            "counterparty": bank_rec.counterparty,
                            "partners": {
                                bank_role: {
                                    "reference_id": bank_rec.reference_id,
                                    "amount_inr": bank_rec.gross_amount,
                                    "date": bank_rec.transaction_date,
                                    "grouped_count": len(gw_items),
                                }
                            },
                            "confidence": 0.99,
                        }
                    )
                    break

    deterministic_count = len(matched_records)
    await emit(
        "Blocking Ambiguous Cases",
        45,
        f"Matched {deterministic_count} records deterministically; blocking remaining exceptions for AI review...",
        proc_tx=len(matched_ids),
    )

    # Stage 2: Candidate Blocking for unmatched / duplicate / discrepancy records
    clusters: list[dict[str, Any]] = []
    unmatched_secondary = [
        rec
        for role in secondary_roles
        for rec in secondary_records_by_role[role]
        if rec.canonical_id not in matched_ids
    ]

    # Build clusters anchored on unmatched primary records
    for idx, p_rec in enumerate(primary_records):
        if p_rec.canonical_id in matched_ids:
            continue
        is_dup = p_rec.canonical_id in dup_ids_by_role[primary_role]
        scored: list[tuple[float, CanonicalRecord]] = []
        for cand in unmatched_secondary:
            sc = _score_candidate(p_rec, cand)
            if sc >= 1.5:
                scored.append((sc, cand))
        scored.sort(key=lambda t: t[0], reverse=True)
        top_cands = [c for _, c in scored[:4]]
        suggested_reason = _infer_hint_reason(p_rec, top_cands, is_dup)

        best_amt = top_cands[0].net_amount if top_cands else 0.0
        clusters.append(
            {
                "cluster_id": f"CLU-P-{idx + 1}",
                "anchor_role": primary_role,
                "primary": p_rec.to_dict(),
                "candidates": [c.to_dict() for c in top_cands],
                "suggested_reason": suggested_reason,
                "discrepancy_inr": round(abs(p_rec.gross_amount - best_amt), 2),
            }
        )

    # Also catch orphan secondary records (e.g. duplicate bank credits or unmatched NEFT credits)
    referenced_in_clusters: set[str] = set()
    for clu in clusters:
        for c in clu["candidates"]:
            referenced_in_clusters.add(c["canonical_id"])

    orphan_idx = 0
    for role in secondary_roles:
        for rec in secondary_records_by_role[role]:
            if rec.canonical_id in matched_ids or rec.canonical_id in referenced_in_clusters:
                continue
            orphan_idx += 1
            is_dup = rec.canonical_id in dup_ids_by_role[role]
            # Look for nearby records in primary or sibling sources
            nearby: list[tuple[float, CanonicalRecord]] = []
            for other_role, other_recs in normalized_by_role.items():
                if other_role == role:
                    continue
                for other in other_recs:
                    sc = _score_candidate(rec, other)
                    if sc >= 1.5:
                        nearby.append((sc, other))
            nearby.sort(key=lambda t: t[0], reverse=True)
            top_nearby = [c for _, c in nearby[:3]]
            reason_hint = "possible_duplicate" if is_dup else ("unmatched_credit" if not top_nearby else _infer_hint_reason(rec, top_nearby, False))
            clusters.append(
                {
                    "cluster_id": f"CLU-S-{orphan_idx}",
                    "anchor_role": role,
                    "primary": rec.to_dict(),
                    "candidates": [c.to_dict() for c in top_nearby],
                    "suggested_reason": reason_hint,
                    "discrepancy_inr": round(rec.gross_amount, 2),
                }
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
            all_known_refs.update(_all_refs(r))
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
