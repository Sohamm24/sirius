import logging
from typing import Any

from app.config.supabase import create_user_supabase_client
from app.file_processing.services.normalization_service import normalize_source_file
from app.file_processing.services.storage_service import download_file_bytes
from app.file_processing.type import CanonicalRecord
from app.matching_service.services.matching_pipeline import run_reconciliation_pipeline
from app.user_service.models.reconciliation import ReconciliationJobPayload
from app.user_service.repository.reconciliation_repo import (
    save_reconciliation_evals,
    save_review_cases,
    update_reconciliation_progress,
)
from app.user_service.utils.auth import utc_now_iso
from app.worker.job_events import JobEventBus

logger = logging.getLogger(__name__)

# Mapping of pipeline stages to job status for progress tracking
PIPELINE_STAGE_STATUS_MAP: dict[str, str] = {
    "Deterministic Matching": "matching",
    "Blocking Ambiguous Cases": "matching",
    "AI Reconciliation": "ai_reconciling",
    "Threshold Gating": "ai_reconciling",
    "Running AI Evals": "evaluating",
}


# Persist job progress to Supabase and broadcast live SSE update to subscribers
async def _emit_progress(
    client: Any,
    event_bus: JobEventBus,
    rec_id: str,
    stage_logs: list[dict[str, Any]],
    status: str,
    stage: str,
    pct: int,
    msg: str,
    proc_tx: int = 0,
    total_tx: int = 0,
    b_done: int = 0,
    b_total: int = 0,
    extra_fields: dict[str, Any] | None = None,
) -> None:
    entry = {
        "timestamp": utc_now_iso(),
        "stage": stage,
        "message": msg,
        "progress_pct": pct,
    }
    stage_logs.append(entry)
    patch: dict[str, Any] = {
        "status": status,
        "current_stage": stage,
        "progress_pct": pct,
        "processed_transactions": proc_tx,
        "total_transactions": total_tx,
        "batches_completed": b_done,
        "batches_total": b_total,
        "stage_logs": stage_logs,
    }
    if extra_fields:
        patch.update(extra_fields)

    await update_reconciliation_progress(client, rec_id, patch)
    await event_bus.publish(
        rec_id,
        {
            "type": "progress",
            "reconciliation_id": rec_id,
            "status": status,
            "current_stage": stage,
            "progress_pct": pct,
            "processed_transactions": proc_tx,
            "total_transactions": total_tx,
            "batches_completed": b_done,
            "batches_total": b_total,
            "latest_log": entry,
            "stage_logs": stage_logs,
        },
    )


# Run the end to end reconciliation workflow for a single queued job
async def execute_reconciliation_job(
    payload: ReconciliationJobPayload,
    event_bus: JobEventBus,
) -> None:
    """Run the end-to-end reconciliation workflow for a single queued job."""
    rec_id = payload.reconciliation_id
    user_id = payload.user_id
    client = await create_user_supabase_client(payload.access_token)
    stage_logs: list[dict[str, Any]] = [
        {
            "timestamp": utc_now_iso(),
            "stage": "Queued",
            "message": "Job accepted by background worker.",
            "progress_pct": 2,
        }
    ]

    try:
        # 1. Download files from Supabase Storage bucket
        await _emit_progress(
            client,
            event_bus,
            rec_id,
            stage_logs,
            "downloading",
            "Fetching Storage Files",
            8,
            f"Downloading {len(payload.uploaded_sources)} source files from Supabase Storage bucket...",
        )
        downloaded_files: list[tuple[dict[str, Any], bytes]] = []
        for src in payload.uploaded_sources:
            raw_bytes = await download_file_bytes(
                bucket=src["bucket"],
                storage_path=src["storage_path"],
                access_token=payload.access_token,
            )
            downloaded_files.append((src, raw_bytes))

        # 2. Schema Normalization for all uploaded files
        await _emit_progress(
            client,
            event_bus,
            rec_id,
            stage_logs,
            "normalizing",
            "Schema Normalization",
            18,
            f"Normalizing {len(downloaded_files)} heterogeneous files into Unified Canonical Schema...",
        )
        normalized_by_role: dict[str, list[CanonicalRecord]] = {}
        normalization_summary: dict[str, Any] = {}
        running_rows = 0

        for idx, (src, raw_bytes) in enumerate(downloaded_files, start=1):
            role = src["role"]
            records, file_summary = await normalize_source_file(
                source_role=role,
                file_name=src["file_name"],
                file_bytes=raw_bytes,
            )
            normalized_by_role[role] = records
            normalization_summary[role] = file_summary
            running_rows += len(records)
            await _emit_progress(
                client,
                event_bus,
                rec_id,
                stage_logs,
                "normalizing",
                "Schema Normalization",
                18 + int((idx / max(1, len(downloaded_files))) * 14),
                f"Normalized '{role}' ({file_summary['normalized_row_count']} rows, {len(file_summary['canonical_mapping'])} fields mapped).",
                proc_tx=0,
                total_tx=running_rows,
                extra_fields={"normalization_summary": normalization_summary},
            )

        # 3. Execute 3-Stage Reconciliation + Distributed LLM + Threshold Gating + Evals
        async def on_pipeline_progress(
            stage: str,
            pct: int,
            msg: str,
            proc_tx: int,
            total_tx: int,
            b_done: int,
            b_total: int,
        ) -> None:
            await _emit_progress(
                client,
                event_bus,
                rec_id,
                stage_logs,
                PIPELINE_STAGE_STATUS_MAP.get(stage, "ai_reconciling"),
                stage,
                pct,
                msg,
                proc_tx=proc_tx,
                total_tx=total_tx,
                b_done=b_done,
                b_total=b_total,
            )

        result = await run_reconciliation_pipeline(
            template_id=payload.template_id,
            normalized_by_role=normalized_by_role,
            normalization_summary=normalization_summary,
            on_progress=on_pipeline_progress,
        )

        # 4. Persist Exception Queue cases & Strong Evals
        review_cases = result["review_cases"]
        await save_review_cases(client, rec_id, user_id, review_cases)
        await save_reconciliation_evals(client, rec_id, user_id, result["evals"])

        # 5. Mark reconciliation complete (or needs_review if exceptions exist)
        final_status = "needs_review" if len(review_cases) > 0 else "completed"
        final_stage = (
            f"Completed ({len(review_cases)} cases queued for human review)"
            if review_cases
            else "Completed (100% reconciled)"
        )
        await _emit_progress(
            client,
            event_bus,
            rec_id,
            stage_logs,
            final_status,
            final_stage,
            100,
            f"Reconciliation finished: {result['agent_resolved_count']} resolved automatically, {len(review_cases)} routed to exception queue.",
            proc_tx=result["processed_transactions"],
            total_tx=result["total_transactions"],
            b_done=result["batches_completed"],
            b_total=result["batches_total"],
            extra_fields={
                "metrics": result["metrics"],
                "agent_resolved_count": result["agent_resolved_count"],
                "matched_records": result["matched_records"],
                "agent_resolved_cases": result["agent_resolved_cases"],
                "normalization_summary": result["normalization_summary"],
                "completed_at": utc_now_iso(),
            },
        )
    except Exception as exc:
        logger.exception("Reconciliation job %s failed: %s", rec_id, exc)
        await _emit_progress(
            client,
            event_bus,
            rec_id,
            stage_logs,
            "failed",
            "Failed",
            100,
            f"Reconciliation failed: {exc}",
            extra_fields={"error_message": str(exc)},
        )
