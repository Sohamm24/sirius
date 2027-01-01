import logging
from typing import Any

logger = logging.getLogger(__name__)


async def create_reconciliation_run(client: Any, record: dict[str, Any]) -> dict[str, Any] | None:
    resp = await client.table("reconciliations").insert(record).execute()
    return resp.data[0] if resp.data else None


async def list_runs_for_user(
    client: Any,
    user_id: str,
    team_id: str | None = None,
) -> list[dict[str, Any]]:
    query = (
        client.table("reconciliations")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(50)
    )
    if team_id:
        query = query.eq("team_id", team_id)
    resp = await query.execute()
    return resp.data or []


async def get_run_by_id(
    client: Any,
    reconciliation_id: str,
    user_id: str,
) -> dict[str, Any] | None:
    resp = await (
        client.table("reconciliations")
        .select("*")
        .eq("id", reconciliation_id)
        .eq("user_id", user_id)
        .execute()
    )
    return resp.data[0] if resp.data else None


async def list_cases_for_runs(client: Any, run_ids: list[str]) -> list[dict[str, Any]]:
    resp = await (
        client.table("review_cases")
        .select("*")
        .in_("reconciliation_id", run_ids)
        .order("created_at", desc=False)
        .execute()
    )
    return resp.data or []


async def list_cases_for_run(client: Any, reconciliation_id: str) -> list[dict[str, Any]]:
    resp = await (
        client.table("review_cases")
        .select("*")
        .eq("reconciliation_id", reconciliation_id)
        .order("created_at", desc=False)
        .execute()
    )
    return resp.data or []


async def list_evals_for_runs(client: Any, run_ids: list[str]) -> list[dict[str, Any]]:
    resp = await (
        client.table("reconciliation_evals")
        .select("*")
        .in_("reconciliation_id", run_ids)
        .execute()
    )
    return resp.data or []


async def get_eval_for_run(client: Any, reconciliation_id: str) -> dict[str, Any] | None:
    resp = await (
        client.table("reconciliation_evals")
        .select("*")
        .eq("reconciliation_id", reconciliation_id)
        .execute()
    )
    return resp.data[0] if resp.data else None


async def get_case_for_user(
    client: Any,
    case_id: str,
    reconciliation_id: str,
    user_id: str,
) -> dict[str, Any] | None:
    resp = await (
        client.table("review_cases")
        .select("*")
        .eq("id", case_id)
        .eq("reconciliation_id", reconciliation_id)
        .eq("user_id", user_id)
        .execute()
    )
    return resp.data[0] if resp.data else None


async def update_case_decision(
    client: Any,
    case_id: str,
    patch: dict[str, Any],
) -> None:
    await client.table("review_cases").update(patch).eq("id", case_id).execute()


async def update_run_fields(
    client: Any,
    reconciliation_id: str,
    patch: dict[str, Any],
) -> dict[str, Any] | None:
    resp = await (
        client.table("reconciliations")
        .update(patch)
        .eq("id", reconciliation_id)
        .execute()
    )
    return resp.data[0] if resp.data else None


async def update_reconciliation_progress(
    client: Any,
    rec_id: str,
    patch: dict[str, Any],
) -> None:
    try:
        await client.table("reconciliations").update(patch).eq("id", rec_id).execute()
    except Exception as db_exc:
        logger.warning("Failed updating progress in DB for %s: %s", rec_id, db_exc)


async def save_review_cases(
    client: Any,
    rec_id: str,
    user_id: str,
    review_cases: list[dict[str, Any]],
) -> None:
    if not review_cases:
        return

    case_rows = [
        {
            "case_code": c["case_code"],
            "reconciliation_id": rec_id,
            "user_id": user_id,
            "source": c["source"],
            "reason": c["reason"],
            "severity": c["severity"],
            "amount_inr": c["amount_inr"],
            "status": c["status"],
            "ai_confidence": c["ai_confidence"],
            "ai_suggestion": c["ai_suggestion"],
            "threshold_reason": c["threshold_reason"],
            "discrepancy_summary": c["discrepancy_summary"],
            "expected_record": c["expected_record"],
            "observed_record": c["observed_record"],
        }
        for c in review_cases
    ]
    await client.table("review_cases").insert(case_rows).execute()


async def save_reconciliation_evals(
    client: Any,
    rec_id: str,
    user_id: str,
    eval_data: dict[str, Any],
) -> None:
    eval_row = {
        "reconciliation_id": rec_id,
        "user_id": user_id,
        "overall_eval_score": eval_data["overall_eval_score"],
        "grounding_score": eval_data["grounding_score"],
        "math_consistency_score": eval_data["math_consistency_score"],
        "policy_compliance_score": eval_data["policy_compliance_score"],
        "judge_agreement_score": eval_data["judge_agreement_score"],
        "auto_accept_rate": eval_data["auto_accept_rate"],
        "hallucination_count": eval_data["hallucination_count"],
        "total_evaluated_cases": eval_data["total_evaluated_cases"],
        "eval_breakdown": eval_data["eval_breakdown"],
    }
    await client.table("reconciliation_evals").upsert(
        eval_row, on_conflict="reconciliation_id"
    ).execute()
