from .v1 import authentication, health, reconciliation, upload_file
from fastapi import APIRouter

api_router = APIRouter(prefix="/v1")

api_router.include_router(health.router)
api_router.include_router(authentication.router)
api_router.include_router(upload_file.router)
api_router.include_router(reconciliation.router)
