from dataclasses import dataclass
from typing import Any


@dataclass
class DeterministicMatchOutput:
    matched_ids: set[str]
    dup_ids_by_role: dict[str, set[str]]
    matched_records: list[dict[str, Any]]
    successfully_reconciled_inr: float
