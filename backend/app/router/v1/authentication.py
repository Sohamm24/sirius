from fastapi import APIRouter, Depends, HTTPException, Request, status
from supabase import AsyncClient

from app.models.auth import AuthResponse, AuthUserResponse, RegisterRequest, SignInRequest
from app.utils.auth import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


def _extract_user_name(user_metadata: dict | None, email: str) -> str:
    if user_metadata and isinstance(user_metadata.get("full_name"), str) and user_metadata["full_name"].strip():
        return user_metadata["full_name"].strip()
    return email.split("@")[0] if "@" in email else "User"


@router.post("/signin", response_model=AuthResponse)
async def sign_in(payload: SignInRequest, request: Request) -> AuthResponse:
    supabase: AsyncClient = request.app.state.supabase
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
    name = _extract_user_name(response.user.user_metadata, email)

    return AuthResponse(
        user=AuthUserResponse(id=response.user.id, name=name, email=email),
        access_token=response.session.access_token if response.session else None,
        refresh_token=response.session.refresh_token if response.session else None,
        requires_email_confirmation=False,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, request: Request) -> AuthResponse:
    supabase: AsyncClient = request.app.state.supabase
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
            name=full_name or _extract_user_name(response.user.user_metadata, email),
            email=response.user.email or email,
        ),
        access_token=response.session.access_token if response.session else None,
        refresh_token=response.session.refresh_token if response.session else None,
        requires_email_confirmation=response.session is None,
    )


@router.post("/signout", status_code=status.HTTP_204_NO_CONTENT)
async def sign_out(request: Request) -> None:
    supabase: AsyncClient = request.app.state.supabase
    try:
        await supabase.auth.sign_out()
    except Exception:
        pass


@router.get("/me", response_model=AuthUserResponse)
async def get_me(current_user: AuthenticatedUser = Depends(get_current_user)) -> AuthUserResponse:
    return AuthUserResponse(
        id=current_user.id,
        name=current_user.name,
        email=current_user.email,
    )
