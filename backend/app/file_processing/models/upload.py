from pydantic import BaseModel, Field


class PresignedUploadRequest(BaseModel):
    role: str = Field(..., min_length=1)
    file_name: str = Field(..., min_length=1)
    file_size: int = Field(..., ge=1, le=52_428_800)
    file_type: str = Field(default="application/octet-stream")
    batch_id: str | None = Field(default=None)


class PresignedUploadResponse(BaseModel):
    bucket: str
    storage_path: str
    signed_url: str
    token: str
    batch_id: str
    role: str
    file_name: str


class DirectUploadResponse(BaseModel):
    bucket: str
    storage_path: str
    batch_id: str
    role: str
    file_name: str
    file_size: int
    file_type: str
