from dataclasses import dataclass
from fastapi import Depends, HTTPException, Query, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase import AsyncClient

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str
    email: str
    name: str
    access_token: str


def _extract_name(user_metadata: dict | None, email: str) -> str:
    if user_metadata and isinstance(user_metadata.get("full_name"), str):
        stripped = user_metadata["full_name"].strip()
        if stripped:
            return stripped
    return email.split("@")[0] if "@" in email else "User"


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    token: str | None = Query(default=None, description="Optional access token for SSE/downloads"),
) -> AuthenticatedUser:
    """Validate Supabase JWT from Authorization header or query token and return user info."""
    raw_token = credentials.credentials if credentials and credentials.credentials else token
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token.",
        )

    supabase: AsyncClient = request.app.state.supabase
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
        name=_extract_name(user.user_metadata, email),
        access_token=raw_token,
    )
