import math
import re
from typing import Any

from app.file_processing.utils.parsers import normalize_ref

ALLOWED_DECISIONS = {"auto_accept", "needs_human_review"}
ALLOWED_REASON_CODES = {
    "exact_match",
    "fee_variance",
    "currency_rounding",
    "timing_gap",
    "batch_settlement",
    "amount_differs",
    "missing_reference",
    "possible_duplicate",
    "unmatched_credit",
    "partial_refund",
    "chargeback_hold",
    "batch_split_mismatch",
}

_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?", re.IGNORECASE),
    re.compile(r"disregard\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?", re.IGNORECASE),
    re.compile(r"<\|\s*(?:im_start|im_end|system|endoftext)\s*\|>", re.IGNORECASE),
    re.compile(r"(?:^|\n)\s*(?:system|assistant)\s*:", re.IGNORECASE),
]


def sanitize_text_field(value: Any, max_len: int = 500) -> str:
    if value is None:
        return ""
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", str(value))
    for pattern in _INJECTION_PATTERNS:
        text = pattern.sub("[redacted]", text)
    text = text.strip()
    if len(text) > max_len:
        text = text[:max_len]
    return text


def sanitize_amount(value: Any) -> float:
    try:
        num = float(value)
    except (TypeError, ValueError):
        return 0.0
    if not math.isfinite(num):
        return 0.0
    return round(num, 2)


def _sanitize_record(rec: dict[str, Any]) -> dict[str, Any]:
    return {
        "source_role": sanitize_text_field(rec.get("source_role"), 80),
        "reference_id": sanitize_text_field(rec.get("reference_id"), 120),
        "secondary_refs": [
            sanitize_text_field(r, 120) for r in (rec.get("secondary_refs") or []) if r is not None
        ][:10],
        "batch_id": sanitize_text_field(rec.get("batch_id"), 120) or None,
        "transaction_date": sanitize_text_field(rec.get("transaction_date"), 32),
        "gross_amount": sanitize_amount(rec.get("gross_amount")),
        "fee_amount": sanitize_amount(rec.get("fee_amount")),
        "net_amount": sanitize_amount(rec.get("net_amount")),
        "currency": sanitize_text_field(rec.get("currency") or "INR", 8),
        "status": sanitize_text_field(rec.get("status"), 64),
        "description": sanitize_text_field(rec.get("description"), 400),
    }


def apply_input_guardrails(clusters: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], int]:
    """Validate and sanitize cluster payloads before sending to the LLM."""
    sanitized: list[dict[str, Any]] = []
    for clu in clusters:
        cid = sanitize_text_field(clu.get("cluster_id"), 64)
        primary = clu.get("primary")
        if not cid or not isinstance(primary, dict):
            continue
        candidates = [c for c in (clu.get("candidates") or []) if isinstance(c, dict)]
        sanitized.append(
            {
                "cluster_id": cid,
                "anchor_role": sanitize_text_field(clu.get("anchor_role"), 80),
                "suggested_reason": sanitize_text_field(clu.get("suggested_reason"), 64),
                "primary": _sanitize_record(primary),
                "candidates": [_sanitize_record(cand) for cand in candidates],
            }
        )
    return sanitized, len(sanitized)


def _cluster_known_refs(cluster: dict[str, Any]) -> set[str]:
    refs: set[str] = set()
    primary = cluster.get("primary") or {}
    refs.add(normalize_ref(primary.get("reference_id")))
    refs.update(normalize_ref(r) for r in (primary.get("secondary_refs") or []))
    if primary.get("batch_id"):
        refs.add(normalize_ref(primary.get("batch_id")))
    for cand in cluster.get("candidates") or []:
        refs.add(normalize_ref(cand.get("reference_id")))
        refs.update(normalize_ref(r) for r in (cand.get("secondary_refs") or []))
        if cand.get("batch_id"):
            refs.add(normalize_ref(cand.get("batch_id")))
    refs.discard("")
    return refs


def apply_output_guardrails(
    decisions: list[dict[str, Any]],
    batch: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], int, int]:
    """Validate LLM decisions for schema compliance, bounded scores, and reference grounding."""
    cluster_map = {str(c["cluster_id"]): c for c in batch}
    validated: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    violations = 0
    hallucinated_refs = 0

    for raw in decisions:
        if not isinstance(raw, dict):
            violations += 1
            continue
        cid = str(raw.get("cluster_id", "")).strip()
        if not cid or cid not in cluster_map or cid in seen_ids:
            violations += 1
            continue
        seen_ids.add(cid)
        cluster = cluster_map[cid]

        decision_val = str(raw.get("decision", "needs_human_review")).strip().lower()
        if decision_val not in ALLOWED_DECISIONS:
            decision_val = "needs_human_review"
            violations += 1

        reason_val = str(raw.get("reason_code", "")).strip().lower()
        if reason_val not in ALLOWED_REASON_CODES:
            fallback_reason = str(cluster.get("suggested_reason") or "amount_differs").strip().lower()
            reason_val = fallback_reason if fallback_reason in ALLOWED_REASON_CODES else "amount_differs"
            violations += 1

        try:
            conf_val = float(raw.get("confidence", 0.0))
            if not math.isfinite(conf_val):
                conf_val = 0.0
        except (TypeError, ValueError):
            conf_val = 0.0
            violations += 1
        conf_val = max(0.0, min(1.0, conf_val))

        exp_amt = abs(sanitize_amount(raw.get("expected_amount_inr", cluster["primary"].get("gross_amount", 0.0))))
        obs_amt = abs(sanitize_amount(raw.get("observed_amount_inr", 0.0)))
        disc_amt = abs(sanitize_amount(raw.get("discrepancy_inr", abs(exp_amt - obs_amt))))

        matched_ref_raw = sanitize_text_field(raw.get("matched_candidate_ref") or "Unmatched", 120) or "Unmatched"
        norm_ref = normalize_ref(matched_ref_raw)
        known_refs = _cluster_known_refs(cluster)
        if norm_ref not in {"", "UNMATCHED", "PENDING", "NOTFOUND", "UNLINKED"} and norm_ref not in known_refs:
            hallucinated_refs += 1
            violations += 1
            decision_val = "needs_human_review"
            conf_val = min(conf_val, 0.5)
            matched_ref_raw = "Unmatched"

        validated.append(
            {
                "cluster_id": cid,
                "decision": decision_val,
                "reason_code": reason_val,
                "confidence": conf_val,
                "expected_amount_inr": exp_amt,
                "observed_amount_inr": obs_amt,
                "matched_candidate_ref": matched_ref_raw,
                "discrepancy_inr": disc_amt,
                "summary": sanitize_text_field(raw.get("summary") or "", 400),
                "suggested_action": sanitize_text_field(
                    raw.get("suggested_action") or "Verify supporting proof and reconcile manually.", 300
                ),
            }
        )

    return validated, violations, hallucinated_refs
