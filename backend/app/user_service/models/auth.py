from pydantic import BaseModel, Field


class SignInRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=6)


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=1)
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=6)


class AuthUserResponse(BaseModel):
    id: str
    name: str
    email: str


class AuthResponse(BaseModel):
    user: AuthUserResponse
    access_token: str | None = None
    refresh_token: str | None = None
    requires_email_confirmation: bool = False
