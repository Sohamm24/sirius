from collections import defaultdict
from typing import Any

from app.config.settings import settings
from app.file_processing.type import CanonicalRecord
from app.matching_service.models.matching import DeterministicMatchOutput
from app.matching_service.utils.helpers import all_refs, days_between


def detect_source_duplicates(records: list[CanonicalRecord]) -> set[str]:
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


def run_deterministic_matching(
    primary_role: str,
    secondary_roles: list[str],
    normalized_by_role: dict[str, list[CanonicalRecord]],
) -> DeterministicMatchOutput:
    primary_records = normalized_by_role[primary_role]
    secondary_records_by_role = {r: normalized_by_role[r] for r in secondary_roles}

    # Track matched canonical IDs across all files
    matched_ids: set[str] = set()
    dup_ids_by_role: dict[str, set[str]] = {
        role: detect_source_duplicates(recs) for role, recs in normalized_by_role.items()
    }

    # Build reference index for secondary files
    ref_index: dict[str, dict[str, list[CanonicalRecord]]] = {}
    for role, recs in secondary_records_by_role.items():
        idx_map: dict[str, list[CanonicalRecord]] = defaultdict(list)
        for rec in recs:
            if rec.canonical_id in dup_ids_by_role[role]:
                continue
            for ref in all_refs(rec):
                idx_map[ref].append(rec)
        ref_index[role] = idx_map

    matched_records: list[dict[str, Any]] = []
    successfully_reconciled_inr = 0.0

    # Stage 1A: Deterministic 1:1 exact / near-exact match across sources
    for p_rec in primary_records:
        if p_rec.canonical_id in dup_ids_by_role[primary_role]:
            continue

        p_refs = all_refs(p_rec)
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

    return DeterministicMatchOutput(
        matched_ids=matched_ids,
        dup_ids_by_role=dup_ids_by_role,
        matched_records=matched_records,
        successfully_reconciled_inr=successfully_reconciled_inr,
    )
