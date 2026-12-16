from .v1 import health
from fastapi import APIRouter

api_router = APIRouter(prefix="/v1")

api_router.include_router(health.router)