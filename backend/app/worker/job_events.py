import asyncio
from typing import Any


class JobEventBus:
    def __init__(self) -> None:
        self._subscribers: dict[str, set[asyncio.Queue[dict[str, Any]]]] = {}
        self._latest_state: dict[str, dict[str, Any]] = {}
        self._lock = asyncio.Lock()

    # Subscribe to events for a specific reconciliation job
    async def subscribe(self, reconciliation_id: str) -> asyncio.Queue[dict[str, Any]]:
        q: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=100)
        async with self._lock:
            self._subscribers.setdefault(reconciliation_id, set()).add(q)
            if reconciliation_id in self._latest_state:
                await q.put(self._latest_state[reconciliation_id])
        return q

    # Unsubscribe from events for a specific reconciliation job
    async def unsubscribe(
        self, reconciliation_id: str, q: asyncio.Queue[dict[str, Any]]
    ) -> None:
        async with self._lock:
            subs = self._subscribers.get(reconciliation_id)
            if subs:
                subs.discard(q)
                if not subs:
                    self._subscribers.pop(reconciliation_id, None)

    # Publish an event to all subscribers of a specific reconciliation job
    async def publish(self, reconciliation_id: str, event: dict[str, Any]) -> None:
        async with self._lock:
            self._latest_state[reconciliation_id] = event
            subs = list(self._subscribers.get(reconciliation_id, ()))
        for q in subs:
            try:
                q.put_nowait(event)
            except asyncio.QueueFull:
                pass


job_event_bus = JobEventBus()
