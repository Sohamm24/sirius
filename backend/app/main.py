import logging
import app.config.logging 
from app.router.router import api_router
from app.config.settings import settings
from app.config.supabase import create_supabase_client
from app.services.job_manager import job_manager
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI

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
    lifespan=lifespan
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

app.include_router(
    api_router,
    prefix="/api"
)
