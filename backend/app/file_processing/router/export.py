from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from supabase import AsyncClient

from app.dependencies import get_current_user, get_user_supabase_client
from app.file_processing.services.export_service import generate_reconciliation_excel
from app.user_service.repository.reconciliation_repo import (
    get_eval_for_run,
    get_run_by_id,
    list_cases_for_run,
)
from app.user_service.type import AuthenticatedUser

router = APIRouter(prefix="/reconciliations", tags=["reconciliations"])


@router.get("/{reconciliation_id}/export")
async def export_reconciliation_excel(
    reconciliation_id: str,
    kind: str = Query(default="full", pattern="^(matched|agent_resolved|full)$"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: AsyncClient = Depends(get_user_supabase_client),
) -> Response:
    """Generate and download a real .xlsx Excel workbook for a reconciliation report."""
    run = await get_run_by_id(client, reconciliation_id, current_user.id)
    if not run:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reconciliation run not found.",
        )

    cases = await list_cases_for_run(client, reconciliation_id)
    eval_row = await get_eval_for_run(client, reconciliation_id)

    xlsx_bytes, filename = generate_reconciliation_excel(
        run=run,
        review_cases=cases,
        eval_row=eval_row,
        kind=kind,
    )

    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
