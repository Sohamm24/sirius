from config.settings import settings
from models.health import HealthResponse


def get_health_status() -> HealthResponse:
    return HealthResponse(status="ok", app_name=settings.APP_NAME)
