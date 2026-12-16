from app.config.settings import settings
from app.models.health import HealthResponse


def get_health_status() -> HealthResponse:
    return HealthResponse(status="ok", app_name=settings.PROJECT_NAME)
