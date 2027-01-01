from contextlib import asynccontextmanager
import logging

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

import app.config.logging  # noqa: F401
from app.config.settings import settings
from app.config.supabase import create_supabase_client
from app.file_processing.router import export, upload_file
from app.user_service.router import authentication, reconciliation
from app.worker.job_manager import job_manager

logger = logging.getLogger(__name__)


# to handle async yeild generator
@asynccontextmanager
async def lifespan(app: FastAPI):
    # startup operations - opening connections and services
    logger.info("SERVER STARTING")
    app.state.supabase = await create_supabase_client()
    await job_manager.start()

    # application starrs running forever
    yield

    # shutdown operations - closing connections and services
    await job_manager.stop()
    logger.info("SERVER SHUTTING DOWN")


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    lifespan=lifespan,
)

# CORS(Cross Origin Resource Sharing) Allows which browser frontend can connect to our backed
# It does not protects agains cURL, Postman and Scripts
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGIN,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_router = APIRouter(prefix="/v1")
api_router.include_router(authentication.router)
api_router.include_router(upload_file.router)
api_router.include_router(reconciliation.router)
api_router.include_router(export.router)

app.include_router(
    api_router,
    prefix="/api",
)
