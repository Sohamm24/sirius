from typing import Any

from fastapi import HTTPException, status
from supabase import AsyncClient

from app.matching_service.utils.rules import TEMPLATES
from app.user_service.models.reconciliation import (
    CreateReconciliationRequest,
    CreateReconciliationResponse,
    ReconciliationJobPayload,
    ReconciliationRunResponse,
)
from app.user_service.repository.reconciliation_repo import (
    create_reconciliation_run,
    get_eval_for_run,
    get_run_by_id,
    list_cases_for_run,
    list_cases_for_runs,
    list_evals_for_runs,
    list_runs_for_user,
)
from app.user_service.type import AuthenticatedUser
from app.user_service.utils.auth import utc_now_iso
from app.user_service.utils.serializers import serialize_run
from app.worker.job_manager import ReconciliationJobManager


async def create_user_reconciliation(
    payload: CreateReconciliationRequest,
    current_user: AuthenticatedUser,
    client: AsyncClient,
    manager: ReconciliationJobManager,
) -> CreateReconciliationResponse:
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

    row = await create_reconciliation_run(
        client,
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
        },
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create reconciliation job in database.",
        )

    rec_id = str(row["id"])
    await manager.enqueue(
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


async def list_user_reconciliations(
    current_user: AuthenticatedUser,
    client: AsyncClient,
    team_id: str | None = None,
) -> list[ReconciliationRunResponse]:
    rows = await list_runs_for_user(client, current_user.id, team_id=team_id)
    if not rows:
        return []

    run_ids = [str(r["id"]) for r in rows]
    cases = await list_cases_for_runs(client, run_ids)
    evals = await list_evals_for_runs(client, run_ids)

    cases_by_run: dict[str, list[dict[str, Any]]] = {}
    for c in cases:
        cases_by_run.setdefault(str(c["reconciliation_id"]), []).append(c)

    evals_by_run: dict[str, dict[str, Any]] = {}
    for e in evals:
        evals_by_run[str(e["reconciliation_id"])] = e

    return [
        serialize_run(
            row=r,
            cases=cases_by_run.get(str(r["id"]), []),
            eval_row=evals_by_run.get(str(r["id"])),
        )
        for r in rows
    ]


async def get_user_reconciliation(
    reconciliation_id: str,
    current_user: AuthenticatedUser,
    client: AsyncClient,
) -> ReconciliationRunResponse:
    row = await get_run_by_id(client, reconciliation_id, current_user.id)
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reconciliation run not found.",
        )

    cases = await list_cases_for_run(client, reconciliation_id)
    eval_row = await get_eval_for_run(client, reconciliation_id)
    return serialize_run(row=row, cases=cases, eval_row=eval_row)
