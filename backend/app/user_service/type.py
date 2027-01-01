from dataclasses import dataclass
from typing import Literal

TemplateId = Literal["payment", "bank", "vendor", "marketplace"]
CaseActionStatus = Literal["pending", "approved", "escalated"]


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str
    email: str
    name: str
    access_token: str
