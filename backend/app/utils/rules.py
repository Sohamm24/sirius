from dataclasses import dataclass
from app.config.settings import settings

TEMPLATES: dict[str, dict] = {
    "payment": {
        "id": "payment",
        "title": "payment reconciliation",
        "source_roles": [
            "invoice records",
            "payment gateway transactions",
            "bank statements",
        ],
    },
    "bank": {
        "id": "bank",
        "title": "bank reconciliation",
        "source_roles": [
            "internal cash ledger",
            "bank statements",
        ],
    },
    "vendor": {
        "id": "vendor",
        "title": "vendor reconciliation",
        "source_roles": [
            "purchase orders",
            "supplier invoices",
            "accounts payable ledger",
        ],
    },
    "marketplace": {
        "id": "marketplace",
        "title": "marketplace reconciliation",
        "source_roles": [
            "marketplace orders",
            "seller payout records",
            "bank statements",
        ],
    },
}

CRITICAL_FLAGS = {
    "possible_duplicate",
    "chargeback_hold",
    "missing_reference",
    "unmatched_credit",
    "fraud_suspicion",
    "unmatched_debit",
}

TOLERATED_REASON_CODES = {
    "exact_match",
    "fee_variance",
    "currency_rounding",
    "timing_gap",
    "batch_settlement",
}


@dataclass(frozen=True)
class ThresholdDecision:
    auto_accepted: bool
    severity: str
    threshold_reason: str


def compute_case_severity(amount_inr: float, reason_code: str) -> str:
    """Classify discrepancy severity using materiality and risk category."""
    abs_amt = abs(amount_inr)
    if reason_code in {"possible_duplicate", "chargeback_hold", "fraud_suspicion"}:
        return "critical"
    if abs_amt >= settings.MATERIALITY_CAP_INR:
        return "critical"
    if abs_amt >= 5000.0 or reason_code in {"missing_reference", "unmatched_credit"}:
        return "high"
    if abs_amt >= 1000.0:
        return "medium"
    return "low"


def evaluate_threshold_policy(
    confidence: float,
    discrepancy_inr: float,
    base_amount_inr: float,
    reason_code: str,
    ai_decision: str,
) -> ThresholdDecision:
    """
    Industry-grade threshold gating:
    Auto-accept ONLY when:
      1. AI explicitly recommends auto_match / accept
      2. Confidence >= AI_CONFIDENCE_THRESHOLD (0.90)
      3. No critical risk flag (duplicate, chargeback, missing ref, unmatched credit)
      4. Discrepancy <= MATERIALITY_CAP_INR (₹25,000)
      5. Variance is within fee/rounding tolerance for tolerated reason codes
    Everything else is routed to the Human Exception Queue.
    """
    abs_diff = abs(discrepancy_inr)
    severity = compute_case_severity(abs_diff, reason_code)
    norm_reason = reason_code.strip().lower()
    norm_decision = ai_decision.strip().lower()

    if norm_reason in CRITICAL_FLAGS:
        return ThresholdDecision(
            auto_accepted=False,
            severity=severity,
            threshold_reason=f"Critical anomaly flag '{norm_reason}' always requires human approval.",
        )

    if abs_diff > settings.MATERIALITY_CAP_INR:
        return ThresholdDecision(
            auto_accepted=False,
            severity="critical",
            threshold_reason=(
                f"Variance ₹{abs_diff:,.2f} exceeds materiality cap "
                f"₹{settings.MATERIALITY_CAP_INR:,.0f}."
            ),
        )

    if norm_decision not in {"auto_accept", "auto_match", "matched", "accept"}:
        return ThresholdDecision(
            auto_accepted=False,
            severity=severity,
            threshold_reason=f"AI flagged case as '{ai_decision}' for analyst review.",
        )

    if confidence < settings.AI_CONFIDENCE_THRESHOLD:
        return ThresholdDecision(
            auto_accepted=False,
            severity=severity,
            threshold_reason=(
                f"AI confidence {confidence:.0%} is below the "
                f"{settings.AI_CONFIDENCE_THRESHOLD:.0%} auto-accept threshold."
            ),
        )

    allowed_variance = max(
        settings.ROUNDING_TOLERANCE_INR,
        abs(base_amount_inr) * settings.FEE_TOLERANCE_PCT,
    )
    if norm_reason not in TOLERATED_REASON_CODES and abs_diff > settings.ROUNDING_TOLERANCE_INR:
        return ThresholdDecision(
            auto_accepted=False,
            severity=severity,
            threshold_reason=(
                f"Discrepancy type '{norm_reason}' (₹{abs_diff:,.2f}) requires manual sign-off."
            ),
        )

    if abs_diff > allowed_variance:
        return ThresholdDecision(
            auto_accepted=False,
            severity=severity,
            threshold_reason=(
                f"Variance ₹{abs_diff:,.2f} exceeds {settings.FEE_TOLERANCE_PCT:.1%} "
                f"tolerance ceiling (₹{allowed_variance:,.2f})."
            ),
        )

    return ThresholdDecision(
        auto_accepted=True,
        severity="low",
        threshold_reason=(
            f"Auto-accepted: confidence {confidence:.0%} >= {settings.AI_CONFIDENCE_THRESHOLD:.0%} "
            f"and variance ₹{abs_diff:,.2f} within tolerance."
        ),
    )
