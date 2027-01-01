from dataclasses import asdict, dataclass, field
from typing import Any


# we use dataclass when we need internal data structures which are lightweight
@dataclass
class CanonicalRecord:
    canonical_id: str
    source_role: str
    source_index: int
    reference_id: str
    secondary_refs: list[str]
    batch_id: str | None
    transaction_date: str
    gross_amount: float
    fee_amount: float
    net_amount: float
    currency: str
    direction: str
    counterparty: str
    status: str
    description: str
    raw_payload: dict[str, Any] = field(default_factory=dict)

    # to dict method to convert dataclass to dictionary ( dataclass is not json serializable by default )
    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
