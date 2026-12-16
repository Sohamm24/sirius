import asyncio
from dataclasses import dataclass
import logging
from typing import Any

from app.config.supabase import create_user_supabase_client
from app.services.normalization_service import CanonicalRecord, normalize_source_file
from app.services.reconciliation_service import run_reconciliation_pipeline
from app.services.storage_service import download_file_bytes
from app.utils.helper import utc_now_iso

logger = logging.getLogger(__name__)


@dataclass
class ReconciliationJobPayload:
    reconciliation_id: str
    user_id: str
    access_token: str
    template_id: str
    uploaded_sources: list[dict[str, Any]]


class ReconciliationJobManager:
    """
    Durable DB-backed background worker queue + real-time SSE pub/sub broadcaster.
    - POST /reconciliations enqueues the job and returns job_id immediately.
    - Background workers download uploaded files from Supabase Storage, normalize schemas,
      run distributed LLM reconciliation, apply threshold gating & strong evals, and persist
      incremental progress to Supabase DB + push live SSE events.
    """

    def __init__(self, worker_count: int = 2) -> None:
        self.worker_count = worker_count
        self.queue: asyncio.Queue[ReconciliationJobPayload] = asyncio.Queue()
        self.workers: list[asyncio.Task] = []
        self._subscribers: dict[str, set[asyncio.Queue[dict[str, Any]]]] = {}
        self._latest_state: dict[str, dict[str, Any]] = {}
        self._sub_lock = asyncio.Lock()

    async def start(self) -> None:
        for i in range(self.worker_count):
            task = asyncio.create_task(self._worker_loop(i), name=f"recon-worker-{i}")
            self.workers.append(task)
        logger.info("Started %d reconciliation background workers", self.worker_count)

    async def stop(self) -> None:
        for task in self.workers:
            task.cancel()
        if self.workers:
            await asyncio.gather(*self.workers, return_exceptions=True)
        self.workers.clear()
        logger.info("Stopped reconciliation background workers")

    async def enqueue(self, payload: ReconciliationJobPayload) -> None:
        await self.queue.put(payload)

    async def subscribe(self, reconciliation_id: str) -> asyncio.Queue[dict[str, Any]]:
        q: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=100)
        async with self._sub_lock:
            self._subscribers.setdefault(reconciliation_id, set()).add(q)
            if reconciliation_id in self._latest_state:
                await q.put(self._latest_state[reconciliation_id])
        return q

    async def unsubscribe(self, reconciliation_id: str, q: asyncio.Queue[dict[str, Any]]) -> None:
        async with self._sub_lock:
            subs = self._subscribers.get(reconciliation_id)
            if subs:
                subs.discard(q)
                if not subs:
                    self._subscribers.pop(reconciliation_id, None)

    async def _publish(self, reconciliation_id: str, event: dict[str, Any]) -> None:
        async with self._sub_lock:
            self._latest_state[reconciliation_id] = event
            subs = list(self._subscribers.get(reconciliation_id, ()))
        for q in subs:
            try:
                q.put_nowait(event)
            except asyncio.QueueFull:
                pass

    async def _worker_loop(self, worker_idx: int) -> None:
        while True:
            payload = await self.queue.get()
            try:
                logger.info("Worker-%d processing job %s", worker_idx, payload.reconciliation_id)
                await self._execute_job(payload)
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                logger.exception("Unhandled error in worker-%d for %s: %s", worker_idx, payload.reconciliation_id, exc)
            finally:
                self.queue.task_done()

    async def _execute_job(self, payload: ReconciliationJobPayload) -> None:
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

        async def update_progress(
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

            try:
                await client.table("reconciliations").update(patch).eq("id", rec_id).execute()
            except Exception as db_exc:
                logger.warning("Failed updating progress in DB for %s: %s", rec_id, db_exc)

            await self._publish(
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

        try:
            # 1. Download files from Supabase Storage bucket
            await update_progress(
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
            await update_progress(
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
                await update_progress(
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
                status_map = {
                    "Deterministic Matching": "matching",
                    "Blocking Ambiguous Cases": "matching",
                    "AI Reconciliation": "ai_reconciling",
                    "Threshold Gating": "ai_reconciling",
                    "Running AI Evals": "evaluating",
                }
                await update_progress(
                    status_map.get(stage, "ai_reconciling"),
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

            # 4. Write Exception Queue cases to public.review_cases
            review_cases = result["review_cases"]
            if review_cases:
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

            # 5. Write Strong Evals to public.reconciliation_evals
            eval_data = result["evals"]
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

            # 6. Mark reconciliation complete (or needs_review if exceptions exist)
            final_status = "needs_review" if len(review_cases) > 0 else "completed"
            final_stage = (
                f"Completed ({len(review_cases)} cases queued for human review)"
                if review_cases
                else "Completed (100% reconciled)"
            )
            await update_progress(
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
            await update_progress(
                "failed",
                "Failed",
                100,
                f"Reconciliation failed: {exc}",
                extra_fields={"error_message": str(exc)},
            )


job_manager = ReconciliationJobManager(worker_count=2)
