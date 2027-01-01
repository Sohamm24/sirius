from dataclasses import dataclass
from typing import Any

from pydantic import BaseModel, Field

from app.user_service.type import CaseActionStatus, TemplateId


class UploadedSourceInput(BaseModel):
    role: str = Field(..., min_length=1)
    file_name: str = Field(..., min_length=1)
    file_size: int = Field(..., ge=0)
    file_type: str = Field(default="text/csv")
    bucket: str = Field(..., min_length=1)
    storage_path: str = Field(..., min_length=1)
    staged_at: str = Field(..., min_length=1)


@dataclass
class ReconciliationJobPayload:
    reconciliation_id: str
    user_id: str
    access_token: str
    template_id: str
    uploaded_sources: list[dict[str, Any]]


class CreateReconciliationRequest(BaseModel):
    team_id: str = Field(default="team-personal", min_length=1)
    template_id: TemplateId
    run_name: str | None = None
    uploaded_sources: list[UploadedSourceInput] = Field(..., min_length=2, max_length=5)


class CreateReconciliationResponse(BaseModel):
    job_id: str
    reconciliation_id: str
    status: str
    current_stage: str
    progress_pct: int


class CaseEvidenceRecordModel(BaseModel):
    label: str
    reference_id: str
    date: str
    amount_inr: float
    notes: str


class ReviewCaseModel(BaseModel):
    id: str
    case_code: str
    reconciliation_id: str
    source: str
    reason: str
    severity: str = "medium"
    amount_inr: float
    status: CaseActionStatus
    ai_confidence: float | None = None
    ai_suggestion: str | None = None
    threshold_reason: str | None = None
    discrepancy_summary: str
    expected_record: CaseEvidenceRecordModel
    observed_record: CaseEvidenceRecordModel
    decision_note: str | None = None
    decided_at: str | None = None


class CaseActionRequest(BaseModel):
    status: CaseActionStatus
    decision_note: str | None = Field(default=None, max_length=1000)


class ReconciliationMetricsModel(BaseModel):
    successfully_reconciled_inr: float = 0.0
    under_investigation_inr: float = 0.0
    pending_human_approval_inr: float = 0.0
    recovered_automated_inr: float = 0.0


class ReconciliationEvalModel(BaseModel):
    id: str | None = None
    reconciliation_id: str
    overall_eval_score: float
    grounding_score: float
    math_consistency_score: float
    policy_compliance_score: float
    judge_agreement_score: float
    auto_accept_rate: float
    hallucination_count: int
    total_evaluated_cases: int
    eval_breakdown: dict[str, Any] = Field(default_factory=dict)
    created_at: str | None = None


class StageLogEntry(BaseModel):
    timestamp: str
    stage: str
    message: str
    progress_pct: int


class ReconciliationRunResponse(BaseModel):
    id: str
    user_id: str
    team_id: str
    template_id: str
    template_label: str
    run_name: str
    status: str
    current_stage: str
    progress_pct: int
    total_transactions: int = 0
    processed_transactions: int = 0
    batches_total: int = 0
    batches_completed: int = 0
    stage_logs: list[StageLogEntry] = Field(default_factory=list)
    uploaded_sources: list[dict[str, Any]] = Field(default_factory=list)
    normalization_summary: dict[str, Any] = Field(default_factory=dict)
    metrics: ReconciliationMetricsModel = Field(default_factory=ReconciliationMetricsModel)
    agent_resolved_count: int = 0
    review_cases: list[ReviewCaseModel] = Field(default_factory=list)
    evals: ReconciliationEvalModel | None = None
    error_message: str | None = None
    created_at: str
    updated_at: str | None = None
    completed_at: str | None = None
