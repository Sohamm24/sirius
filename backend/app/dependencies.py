from fastapi import Depends, HTTPException, Query, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import AsyncClient

from app.config.supabase import create_user_supabase_client
from app.user_service.type import AuthenticatedUser
from app.user_service.utils.auth import extract_user_name
from app.worker.job_events import JobEventBus, job_event_bus
from app.worker.job_manager import ReconciliationJobManager, job_manager

bearer_scheme = HTTPBearer(auto_error=False)


def get_supabase_client(request: Request) -> AsyncClient:
    return request.app.state.supabase


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    token: str | None = Query(default=None, description="Optional access token for SSE/downloads"),
) -> AuthenticatedUser:
    raw_token = credentials.credentials if credentials and credentials.credentials else token
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token.",
        )

    supabase: AsyncClient = get_supabase_client(request)
    try:
        user_resp = await supabase.auth.get_user(raw_token)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication session. Please sign in again.",
        ) from exc

    user = getattr(user_resp, "user", None)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication session.",
        )

    email = user.email or ""
    return AuthenticatedUser(
        id=user.id,
        email=email,
        name=extract_user_name(user.user_metadata, email),
        access_token=raw_token,
    )


async def get_user_supabase_client(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AsyncClient:
    return await create_user_supabase_client(current_user.access_token)


def get_job_manager() -> ReconciliationJobManager:
    return job_manager


def get_job_event_bus() -> JobEventBus:
    return job_event_bus
