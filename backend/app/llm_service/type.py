from dataclasses import dataclass
from typing import Any, Awaitable, Callable

LLMDecisionDict = dict[str, Any]
LLMTelemetryDict = dict[str, Any]
BatchProgressCallback = Callable[[int, int, int, str], Awaitable[None]]


@dataclass(frozen=True)
class GuardrailReport:
    sanitized_clusters: int
    output_violations: int
    hallucinated_refs_blocked: int
