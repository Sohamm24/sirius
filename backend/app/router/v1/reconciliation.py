import asyncio
import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import StreamingResponse

from app.config.supabase import create_user_supabase_client
from app.models.reconciliation import (
    CaseActionRequest,
    CreateReconciliationRequest,
    CreateReconciliationResponse,
    ReconciliationEvalModel,
    ReconciliationMetricsModel,
    ReconciliationRunResponse,
    ReviewCaseModel,
)
from app.services.export_service import generate_reconciliation_excel
from app.services.job_manager import ReconciliationJobPayload, job_manager
from app.utils.auth import AuthenticatedUser, get_current_user
from app.utils.helper import utc_now_iso
from app.utils.rules import TEMPLATES

router = APIRouter(prefix="/reconciliations", tags=["reconciliations"])

TERMINAL_STATUSES = {"completed", "needs_review", "failed"}


def _serialize_run(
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


@router.post("", response_model=CreateReconciliationResponse, status_code=status.HTTP_202_ACCEPTED)
async def create_reconciliation(
    payload: CreateReconciliationRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> CreateReconciliationResponse:
    """
    Create a new reconciliation job attached to user_id, enqueue it in the background worker,
    and return job_id immediately (non-blocking).
    """
    template = TEMPLATES.get(payload.template_id)
    if not template:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown template '{payload.template_id}'.",
        )

    expected_roles = set(template["source_roles"])
    provided_roles = {src.role for src in payload.uploaded_sources}
    missing = expected_roles - provided_roles
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required source files for template '{payload.template_id}': {sorted(missing)}",
        )

    for src in payload.uploaded_sources:
        if not src.storage_path.startswith(f"{current_user.id}/"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Uploaded file path is not owned by the authenticated user.",
            )

    run_name = (
        payload.run_name.strip()
        if payload.run_name and payload.run_name.strip()
        else f"{template['title'].title()} ({payload.uploaded_sources[0].file_name})"
    )

    uploaded_sources_json = [src.model_dump() for src in payload.uploaded_sources]
    initial_logs = [
        {
            "timestamp": utc_now_iso(),
            "stage": "Queued",
            "message": "Reconciliation job created and queued for background processing.",
            "progress_pct": 0,
        }
    ]

    client = await create_user_supabase_client(current_user.access_token)
    insert_resp = await (
        client.table("reconciliations")
        .insert(
            {
                "user_id": current_user.id,
                "team_id": payload.team_id,
                "template_id": payload.template_id,
                "template_label": template["title"],
                "run_name": run_name,
                "status": "queued",
                "current_stage": "Queued",
                "progress_pct": 0,
                "uploaded_sources": uploaded_sources_json,
                "stage_logs": initial_logs,
            }
        )
        .execute()
    )

    if not insert_resp.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create reconciliation job in database.",
        )

    row = insert_resp.data[0]
    rec_id = str(row["id"])

    await job_manager.enqueue(
        ReconciliationJobPayload(
            reconciliation_id=rec_id,
            user_id=current_user.id,
            access_token=current_user.access_token,
            template_id=payload.template_id,
            uploaded_sources=uploaded_sources_json,
        )
    )

    return CreateReconciliationResponse(
        job_id=rec_id,
        reconciliation_id=rec_id,
        status="queued",
        current_stage="Queued",
        progress_pct=0,
    )


@router.get("", response_model=list[ReconciliationRunResponse])
async def list_reconciliations(
    team_id: str | None = Query(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[ReconciliationRunResponse]:
    """Fetch past reconciliation runs attached to the authenticated user."""
    client = await create_user_supabase_client(current_user.access_token)
    query = (
        client.table("reconciliations")
        .select("*")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .limit(50)
    )
    if team_id:
        query = query.eq("team_id", team_id)

    runs_resp = await query.execute()
    rows = runs_resp.data or []
    if not rows:
        return []

    run_ids = [str(r["id"]) for r in rows]
    cases_resp = await (
        client.table("review_cases")
        .select("*")
        .in_("reconciliation_id", run_ids)
        .order("created_at", desc=False)
        .execute()
    )
    evals_resp = await (
        client.table("reconciliation_evals")
        .select("*")
        .in_("reconciliation_id", run_ids)
        .execute()
    )

    cases_by_run: dict[str, list[dict[str, Any]]] = {}
    for c in cases_resp.data or []:
        cases_by_run.setdefault(str(c["reconciliation_id"]), []).append(c)

    evals_by_run: dict[str, dict[str, Any]] = {}
    for e in evals_resp.data or []:
        evals_by_run[str(e["reconciliation_id"])] = e

    return [
        _serialize_run(
            row=r,
            cases=cases_by_run.get(str(r["id"]), []),
            eval_row=evals_by_run.get(str(r["id"])),
        )
        for r in rows
    ]


@router.get("/{reconciliation_id}", response_model=ReconciliationRunResponse)
async def get_reconciliation(
    reconciliation_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ReconciliationRunResponse:
    """Fetch a specific reconciliation run by ID (used for report details and 1-2s polling)."""
    client = await create_user_supabase_client(current_user.access_token)
    run_resp = await (
        client.table("reconciliations")
        .select("*")
        .eq("id", reconciliation_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not run_resp.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reconciliation run not found.",
        )

    row = run_resp.data[0]
    cases_resp = await (
        client.table("review_cases")
        .select("*")
        .eq("reconciliation_id", reconciliation_id)
        .order("created_at", desc=False)
        .execute()
    )
    evals_resp = await (
        client.table("reconciliation_evals")
        .select("*")
        .eq("reconciliation_id", reconciliation_id)
        .execute()
    )
    eval_row = evals_resp.data[0] if evals_resp.data else None
    return _serialize_run(row=row, cases=cases_resp.data or [], eval_row=eval_row)


@router.get("/{reconciliation_id}/stream")
async def stream_reconciliation_progress(
    reconciliation_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> StreamingResponse:
    """Server-Sent Events (SSE) stream for real-time reconciliation progress updates."""
    client = await create_user_supabase_client(current_user.access_token)
    run_resp = await (
        client.table("reconciliations")
        .select("*")
        .eq("id", reconciliation_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not run_resp.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reconciliation run not found.",
        )

    initial_row = run_resp.data[0]

    async def event_generator():
        q = await job_manager.subscribe(reconciliation_id)
        try:
            initial_event = {
                "type": "progress",
                "reconciliation_id": reconciliation_id,
                "status": initial_row.get("status", "queued"),
                "current_stage": initial_row.get("current_stage", "Queued"),
                "progress_pct": int(initial_row.get("progress_pct", 0)),
                "processed_transactions": int(initial_row.get("processed_transactions", 0)),
                "total_transactions": int(initial_row.get("total_transactions", 0)),
                "batches_completed": int(initial_row.get("batches_completed", 0)),
                "batches_total": int(initial_row.get("batches_total", 0)),
                "stage_logs": initial_row.get("stage_logs") or [],
            }
            yield f"data: {json.dumps(initial_event)}\n\n"

            if initial_row.get("status") in TERMINAL_STATUSES:
                return

            while True:
                try:
                    event = await asyncio.wait_for(q.get(), timeout=15.0)
                    yield f"data: {json.dumps(event)}\n\n"
                    if event.get("status") in TERMINAL_STATUSES:
                        break
                except asyncio.TimeoutError:
                    # Keepalive heartbeat
                    yield ": heartbeat\n\n"
        finally:
            await job_manager.unsubscribe(reconciliation_id, q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/{reconciliation_id}/export")
async def export_reconciliation_excel(
    reconciliation_id: str,
    kind: str = Query(default="full", pattern="^(matched|agent_resolved|full)$"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    """Generate and download a real .xlsx Excel workbook for a reconciliation report."""
    client = await create_user_supabase_client(current_user.access_token)
    run_resp = await (
        client.table("reconciliations")
        .select("*")
        .eq("id", reconciliation_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not run_resp.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reconciliation run not found.",
        )

    cases_resp = await (
        client.table("review_cases")
        .select("*")
        .eq("reconciliation_id", reconciliation_id)
        .order("created_at", desc=False)
        .execute()
    )
    evals_resp = await (
        client.table("reconciliation_evals")
        .select("*")
        .eq("reconciliation_id", reconciliation_id)
        .execute()
    )
    eval_row = evals_resp.data[0] if evals_resp.data else None

    xlsx_bytes, filename = generate_reconciliation_excel(
        run=run_resp.data[0],
        review_cases=cases_resp.data or [],
        eval_row=eval_row,
        kind=kind,
    )

    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/{reconciliation_id}/cases/{case_id}/action", response_model=ReconciliationRunResponse)
async def take_case_action(
    reconciliation_id: str,
    case_id: str,
    payload: CaseActionRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ReconciliationRunResponse:
    """Approve, escalate, or reset a case in the human exception queue and recalculate run totals."""
    client = await create_user_supabase_client(current_user.access_token)
    run_resp = await (
        client.table("reconciliations")
        .select("*")
        .eq("id", reconciliation_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not run_resp.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reconciliation run not found.",
        )

    case_resp = await (
        client.table("review_cases")
        .select("*")
        .eq("id", case_id)
        .eq("reconciliation_id", reconciliation_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not case_resp.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Exception case not found.",
        )

    decided_at = utc_now_iso() if payload.status != "pending" else None
    decided_by = current_user.id if payload.status != "pending" else None
    await (
        client.table("review_cases")
        .update(
            {
                "status": payload.status,
                "decision_note": payload.decision_note,
                "decided_by": decided_by,
                "decided_at": decided_at,
            }
        )
        .eq("id", case_id)
        .execute()
    )

    # Recompute pending human approval & run status from authoritative DB rows
    all_cases_resp = await (
        client.table("review_cases")
        .select("*")
        .eq("reconciliation_id", reconciliation_id)
        .order("created_at", desc=False)
        .execute()
    )
    all_cases = all_cases_resp.data or []
    pending_amount = sum(float(c.get("amount_inr", 0.0)) for c in all_cases if c.get("status") == "pending")
    pending_count = sum(1 for c in all_cases if c.get("status") == "pending")

    run_row = run_resp.data[0]
    metrics = dict(run_row.get("metrics") or {})
    metrics["pending_human_approval_inr"] = round(pending_amount, 2)

    new_status = run_row.get("status", "needs_review")
    if new_status in {"completed", "needs_review"}:
        new_status = "completed" if pending_count == 0 else "needs_review"

    updated_run_resp = await (
        client.table("reconciliations")
        .update({"metrics": metrics, "status": new_status})
        .eq("id", reconciliation_id)
        .execute()
    )
    updated_row = updated_run_resp.data[0] if updated_run_resp.data else run_row

    evals_resp = await (
        client.table("reconciliation_evals")
        .select("*")
        .eq("reconciliation_id", reconciliation_id)
        .execute()
    )
    eval_row = evals_resp.data[0] if evals_resp.data else None
    return _serialize_run(row=updated_row, cases=all_cases, eval_row=eval_row)
