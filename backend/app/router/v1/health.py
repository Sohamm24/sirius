from fastapi import APIRouter
from app.models.health import HealthResponse
from app.services.health_service import get_health_status

router = APIRouter(prefix="/health", tags=["health"])


@router.get("", response_model=HealthResponse)
def health_check():
    return get_health_status()
