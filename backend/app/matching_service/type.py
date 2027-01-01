from dataclasses import dataclass
from typing import Any, Awaitable, Callable

ProgressCallback = Callable[[str, int, str, int, int, int, int], Awaitable[None]]
ClusterDict = dict[str, Any]


@dataclass(frozen=True)
class ThresholdDecision:
    auto_accepted: bool
    severity: str
    threshold_reason: str
