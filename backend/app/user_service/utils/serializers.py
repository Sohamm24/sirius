from typing import Any

from app.user_service.models.reconciliation import (
    ReconciliationEvalModel,
    ReconciliationMetricsModel,
    ReconciliationRunResponse,
    ReviewCaseModel,
)


def serialize_run(
    row: dict[str, Any],
    cases: list[dict[str, Any]],
    eval_row: dict[str, Any] | None,
) -> ReconciliationRunResponse:
    metrics_raw = row.get("metrics") or {}
    metrics = ReconciliationMetricsModel(
        successfully_reconciled_inr=float(metrics_raw.get("successfully_reconciled_inr", 0.0)),
        under_investigation_inr=float(metrics_raw.get("under_investigation_inr", 0.0)),
        pending_human_approval_inr=float(metrics_raw.get("pending_human_approval_inr", 0.0)),
        recovered_automated_inr=float(metrics_raw.get("recovered_automated_inr", 0.0)),
    )
    eval_model = None
    if eval_row:
        eval_model = ReconciliationEvalModel(
            id=str(eval_row.get("id")) if eval_row.get("id") else None,
            reconciliation_id=str(eval_row.get("reconciliation_id", row["id"])),
            overall_eval_score=float(eval_row.get("overall_eval_score", 0.0)),
            grounding_score=float(eval_row.get("grounding_score", 0.0)),
            math_consistency_score=float(eval_row.get("math_consistency_score", 0.0)),
            policy_compliance_score=float(eval_row.get("policy_compliance_score", 0.0)),
            judge_agreement_score=float(eval_row.get("judge_agreement_score", 0.0)),
            auto_accept_rate=float(eval_row.get("auto_accept_rate", 0.0)),
            hallucination_count=int(eval_row.get("hallucination_count", 0)),
            total_evaluated_cases=int(eval_row.get("total_evaluated_cases", 0)),
            eval_breakdown=eval_row.get("eval_breakdown") or {},
            created_at=eval_row.get("created_at"),
        )

    case_models = [
        ReviewCaseModel(
            id=str(c["id"]),
            case_code=str(c["case_code"]),
            reconciliation_id=str(c["reconciliation_id"]),
            source=str(c["source"]),
            reason=str(c["reason"]),
            severity=str(c.get("severity", "medium")),
            amount_inr=float(c.get("amount_inr", 0.0)),
            status=c.get("status", "pending"),
            ai_confidence=float(c["ai_confidence"]) if c.get("ai_confidence") is not None else None,
            ai_suggestion=c.get("ai_suggestion"),
            threshold_reason=c.get("threshold_reason"),
            discrepancy_summary=str(c.get("discrepancy_summary", "")),
            expected_record=c.get("expected_record") or {},
            observed_record=c.get("observed_record") or {},
            decision_note=c.get("decision_note"),
            decided_at=c.get("decided_at"),
        )
        for c in cases
    ]

    return ReconciliationRunResponse(
        id=str(row["id"]),
        user_id=str(row["user_id"]),
        team_id=str(row.get("team_id", "team-personal")),
        template_id=str(row["template_id"]),
        template_label=str(row["template_label"]),
        run_name=str(row["run_name"]),
        status=str(row.get("status", "queued")),
        current_stage=str(row.get("current_stage", "Queued")),
        progress_pct=int(row.get("progress_pct", 0)),
        total_transactions=int(row.get("total_transactions", 0)),
        processed_transactions=int(row.get("processed_transactions", 0)),
        batches_total=int(row.get("batches_total", 0)),
        batches_completed=int(row.get("batches_completed", 0)),
        stage_logs=row.get("stage_logs") or [],
        uploaded_sources=row.get("uploaded_sources") or [],
        normalization_summary=row.get("normalization_summary") or {},
        metrics=metrics,
        agent_resolved_count=int(row.get("agent_resolved_count", 0)),
        review_cases=case_models,
        evals=eval_model,
        error_message=row.get("error_message"),
        created_at=str(row["created_at"]),
        updated_at=row.get("updated_at"),
        completed_at=row.get("completed_at"),
    )
