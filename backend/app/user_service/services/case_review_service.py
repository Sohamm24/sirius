from fastapi import HTTPException, status
from supabase import AsyncClient

from app.user_service.models.reconciliation import CaseActionRequest, ReconciliationRunResponse
from app.user_service.repository.reconciliation_repo import (
    get_case_for_user,
    get_eval_for_run,
    get_run_by_id,
    list_cases_for_run,
    update_case_decision,
    update_run_fields,
)
from app.user_service.type import AuthenticatedUser
from app.user_service.utils.auth import utc_now_iso
from app.user_service.utils.serializers import serialize_run


async def apply_case_action(
    reconciliation_id: str,
    case_id: str,
    payload: CaseActionRequest,
    current_user: AuthenticatedUser,
    client: AsyncClient,
) -> ReconciliationRunResponse:
    run_row = await get_run_by_id(client, reconciliation_id, current_user.id)
    if not run_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reconciliation run not found.",
        )

    case_row = await get_case_for_user(client, case_id, reconciliation_id, current_user.id)
    if not case_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Exception case not found.",
        )

    decided_at = utc_now_iso() if payload.status != "pending" else None
    decided_by = current_user.id if payload.status != "pending" else None
    await update_case_decision(
        client,
        case_id,
        {
            "status": payload.status,
            "decision_note": payload.decision_note,
            "decided_by": decided_by,
            "decided_at": decided_at,
        },
    )

    # Recompute pending human approval & run status from authoritative DB rows
    all_cases = await list_cases_for_run(client, reconciliation_id)
    pending_amount = sum(float(c.get("amount_inr", 0.0)) for c in all_cases if c.get("status") == "pending")
    pending_count = sum(1 for c in all_cases if c.get("status") == "pending")

    metrics = dict(run_row.get("metrics") or {})
    metrics["pending_human_approval_inr"] = round(pending_amount, 2)

    new_status = run_row.get("status", "needs_review")
    if new_status in {"completed", "needs_review"}:
        new_status = "completed" if pending_count == 0 else "needs_review"

    updated_row = await update_run_fields(
        client,
        reconciliation_id,
        {"metrics": metrics, "status": new_status},
    )
    eval_row = await get_eval_for_run(client, reconciliation_id)
    return serialize_run(row=updated_row or run_row, cases=all_cases, eval_row=eval_row)
