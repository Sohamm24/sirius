from fastapi import APIRouter, Depends, status
from supabase import AsyncClient

from app.dependencies import get_current_user, get_supabase_client
from app.user_service.models.auth import (
    AuthResponse,
    AuthUserResponse,
    RegisterRequest,
    SignInRequest,
)
from app.user_service.services.auth_service import (
    register_user,
    sign_in_user,
    sign_out_user,
)
from app.user_service.type import AuthenticatedUser

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signin", response_model=AuthResponse)
async def sign_in(
    payload: SignInRequest,
    supabase: AsyncClient = Depends(get_supabase_client),
) -> AuthResponse:
    """Authenticate a user with email and password."""
    return await sign_in_user(payload, supabase)


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    supabase: AsyncClient = Depends(get_supabase_client),
) -> AuthResponse:
    """Register a new user account in Supabase Auth."""
    return await register_user(payload, supabase)


@router.post("/signout", status_code=status.HTTP_204_NO_CONTENT)
async def sign_out(supabase: AsyncClient = Depends(get_supabase_client)) -> None:
    """Sign out the current Supabase Auth session."""
    await sign_out_user(supabase)


@router.get("/me", response_model=AuthUserResponse)
async def get_me(current_user: AuthenticatedUser = Depends(get_current_user)) -> AuthUserResponse:
    """Return the currently authenticated user's profile."""
    return AuthUserResponse(
        id=current_user.id,
        name=current_user.name,
        email=current_user.email,
    )
