import asyncio
import json

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from supabase import AsyncClient

from app.dependencies import (
    get_current_user,
    get_job_event_bus,
    get_job_manager,
    get_user_supabase_client,
)
from app.user_service.models.reconciliation import (
    CaseActionRequest,
    CreateReconciliationRequest,
    CreateReconciliationResponse,
    ReconciliationRunResponse,
)
from app.user_service.repository.reconciliation_repo import get_run_by_id
from app.user_service.services.case_review_service import apply_case_action
from app.user_service.services.reconciliation_service import (
    create_user_reconciliation,
    get_user_reconciliation,
    list_user_reconciliations,
)
from app.user_service.type import AuthenticatedUser
from app.worker.job_events import JobEventBus
from app.worker.job_manager import ReconciliationJobManager

router = APIRouter(prefix="/reconciliations", tags=["reconciliations"])

TERMINAL_STATUSES = {"completed", "needs_review", "failed"}


@router.post("", response_model=CreateReconciliationResponse, status_code=status.HTTP_202_ACCEPTED)
async def create_reconciliation(
    payload: CreateReconciliationRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: AsyncClient = Depends(get_user_supabase_client),
    manager: ReconciliationJobManager = Depends(get_job_manager),
) -> CreateReconciliationResponse:
    """
    Create a new reconciliation job attached to user_id, enqueue it in the background worker,
    and return job_id immediately (non-blocking).
    """
    return await create_user_reconciliation(payload, current_user, client, manager)


@router.get("", response_model=list[ReconciliationRunResponse])
async def list_reconciliations(
    team_id: str | None = Query(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: AsyncClient = Depends(get_user_supabase_client),
) -> list[ReconciliationRunResponse]:
    """Fetch past reconciliation runs attached to the authenticated user."""
    return await list_user_reconciliations(current_user, client, team_id=team_id)


@router.get("/{reconciliation_id}", response_model=ReconciliationRunResponse)
async def get_reconciliation(
    reconciliation_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: AsyncClient = Depends(get_user_supabase_client),
) -> ReconciliationRunResponse:
    """Fetch a specific reconciliation run by ID (used for report details and 1-2s polling)."""
    return await get_user_reconciliation(reconciliation_id, current_user, client)


@router.get("/{reconciliation_id}/stream")
async def stream_reconciliation_progress(
    reconciliation_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: AsyncClient = Depends(get_user_supabase_client),
    event_bus: JobEventBus = Depends(get_job_event_bus),
) -> StreamingResponse:
    """Server-Sent Events (SSE) stream for real-time reconciliation progress updates."""
    initial_row = await get_run_by_id(client, reconciliation_id, current_user.id)
    if not initial_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reconciliation run not found.",
        )

    async def event_generator():
        q = await event_bus.subscribe(reconciliation_id)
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
            await event_bus.unsubscribe(reconciliation_id, q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/{reconciliation_id}/cases/{case_id}/action", response_model=ReconciliationRunResponse)
async def take_case_action(
    reconciliation_id: str,
    case_id: str,
    payload: CaseActionRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: AsyncClient = Depends(get_user_supabase_client),
) -> ReconciliationRunResponse:
    """Approve, escalate, or reset a case in the human exception queue and recalculate run totals."""
    return await apply_case_action(reconciliation_id, case_id, payload, current_user, client)
