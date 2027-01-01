from typing import Any

from app.config.settings import settings
from app.file_processing.type import CanonicalRecord
from app.matching_service.utils.helpers import all_refs, days_between


def score_candidate(primary: CanonicalRecord, cand: CanonicalRecord) -> float:
    score = 0.0
    p_refs = all_refs(primary)
    c_refs = all_refs(cand)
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


def infer_hint_reason(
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


def build_ambiguous_clusters(
    primary_role: str,
    secondary_roles: list[str],
    normalized_by_role: dict[str, list[CanonicalRecord]],
    matched_ids: set[str],
    dup_ids_by_role: dict[str, set[str]],
) -> list[dict[str, Any]]:
    primary_records = normalized_by_role[primary_role]
    secondary_records_by_role = {r: normalized_by_role[r] for r in secondary_roles}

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
            sc = score_candidate(p_rec, cand)
            if sc >= 1.5:
                scored.append((sc, cand))
        scored.sort(key=lambda t: t[0], reverse=True)
        top_cands = [c for _, c in scored[:4]]
        suggested_reason = infer_hint_reason(p_rec, top_cands, is_dup)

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
                    sc = score_candidate(rec, other)
                    if sc >= 1.5:
                        nearby.append((sc, other))
            nearby.sort(key=lambda t: t[0], reverse=True)
            top_nearby = [c for _, c in nearby[:3]]
            reason_hint = (
                "possible_duplicate"
                if is_dup
                else ("unmatched_credit" if not top_nearby else infer_hint_reason(rec, top_nearby, False))
            )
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

    return clusters
