from fastapi import HTTPException, status
from supabase import AsyncClient

from app.user_service.models.auth import (
    AuthResponse,
    AuthUserResponse,
    RegisterRequest,
    SignInRequest,
)
from app.user_service.utils.auth import extract_user_name


async def sign_in_user(payload: SignInRequest, supabase: AsyncClient) -> AuthResponse:
    try:
        response = await supabase.auth.sign_in_with_password(
            {
                "email": payload.email.strip().lower(),
                "password": payload.password,
            }
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc) or "Invalid email or password.",
        ) from exc

    if not response.user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    email = response.user.email or payload.email.strip().lower()
    name = extract_user_name(response.user.user_metadata, email)

    return AuthResponse(
        user=AuthUserResponse(id=response.user.id, name=name, email=email),
        access_token=response.session.access_token if response.session else None,
        refresh_token=response.session.refresh_token if response.session else None,
        requires_email_confirmation=False,
    )


async def register_user(payload: RegisterRequest, supabase: AsyncClient) -> AuthResponse:
    email = payload.email.strip().lower()
    full_name = payload.full_name.strip()

    try:
        response = await supabase.auth.sign_up(
            {
                "email": email,
                "password": payload.password,
                "options": {
                    "data": {
                        "full_name": full_name,
                    }
                },
            }
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc) or "Unable to register user.",
        ) from exc

    if not response.user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to register user.",
        )

    return AuthResponse(
        user=AuthUserResponse(
            id=response.user.id,
            name=full_name or extract_user_name(response.user.user_metadata, email),
            email=response.user.email or email,
        ),
        access_token=response.session.access_token if response.session else None,
        refresh_token=response.session.refresh_token if response.session else None,
        requires_email_confirmation=response.session is None,
    )


async def sign_out_user(supabase: AsyncClient) -> None:
    try:
        await supabase.auth.sign_out()
    except Exception:
        pass
