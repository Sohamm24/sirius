import asyncio
import logging

from app.user_service.models.reconciliation import ReconciliationJobPayload
from app.worker.job_events import JobEventBus, job_event_bus
from app.worker.job_runner import execute_reconciliation_job

logger = logging.getLogger(__name__)


class ReconciliationJobManager:
    def __init__(
        self,
        worker_count: int = 2,
        event_bus: JobEventBus = job_event_bus,
    ) -> None:
        self.worker_count = worker_count
        self.event_bus = event_bus
        self.queue: asyncio.Queue[ReconciliationJobPayload] = asyncio.Queue()
        self.workers: list[asyncio.Task] = []

    # Start the background worker pool
    async def start(self) -> None:
        for i in range(self.worker_count):
            task = asyncio.create_task(self._worker_loop(i), name=f"recon-worker-{i}")
            self.workers.append(task)
        logger.info("Started %d reconciliation background workers", self.worker_count)

    # Stop the background worker pool and cancel all running tasks
    async def stop(self) -> None:
        for task in self.workers:
            task.cancel()
        if self.workers:
            await asyncio.gather(*self.workers, return_exceptions=True)
        self.workers.clear()
        logger.info("Stopped reconciliation background workers")

    # Enqueue a new reconciliation job payload for processing
    async def enqueue(self, payload: ReconciliationJobPayload) -> None:
        await self.queue.put(payload)

    # Worker loop that continuously processes jobs from the queue
    async def _worker_loop(self, worker_idx: int) -> None:
        while True:
            payload = await self.queue.get()
            try:
                logger.info(
                    "Worker-%d processing job %s", worker_idx, payload.reconciliation_id
                )
                await execute_reconciliation_job(payload, self.event_bus)
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                logger.exception(
                    "Unhandled error in worker-%d for %s: %s",
                    worker_idx,
                    payload.reconciliation_id,
                    exc,
                )
            finally:
                self.queue.task_done()


# worker count can be adjusted based on expected load and available resources
job_manager = ReconciliationJobManager(worker_count=2)
