from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.dependencies import get_current_user
from app.file_processing.models.upload import (
    DirectUploadResponse,
    PresignedUploadRequest,
    PresignedUploadResponse,
)
from app.file_processing.services.storage_service import create_presigned_upload, upload_file_direct
from app.user_service.type import AuthenticatedUser

router = APIRouter(prefix="/uploads", tags=["uploads"])


@router.post("/presigned-url", response_model=PresignedUploadResponse)
async def generate_presigned_upload_url(
    payload: PresignedUploadRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> PresignedUploadResponse:
    """Generate a Supabase Storage signed upload URL for a reconciliation source file."""
    result = await create_presigned_upload(
        user_id=current_user.id,
        access_token=current_user.access_token,
        role=payload.role,
        file_name=payload.file_name,
        batch_id=payload.batch_id,
    )
    return PresignedUploadResponse(
        bucket=result["bucket"],
        storage_path=result["storage_path"],
        signed_url=result["signed_url"],
        token=result["token"],
        batch_id=result["batch_id"],
        role=payload.role,
        file_name=payload.file_name,
    )


@router.post("/direct", response_model=DirectUploadResponse)
async def direct_upload_to_bucket(
    role: str = Form(...),
    batch_id: str | None = Form(default=None),
    file: UploadFile = File(...),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> DirectUploadResponse:
    """Upload a CSV/Excel file directly to the user's Supabase Storage folder."""
    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > 52_428_800:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds 50 MB size limit.",
        )

    file_name = file.filename or "upload.csv"
    content_type = file.content_type or "application/octet-stream"
    result = await upload_file_direct(
        user_id=current_user.id,
        access_token=current_user.access_token,
        role=role,
        file_name=file_name,
        content=content,
        content_type=content_type,
        batch_id=batch_id,
    )
    return DirectUploadResponse(
        bucket=result["bucket"],
        storage_path=result["storage_path"],
        batch_id=result["batch_id"],
        role=role,
        file_name=file_name,
        file_size=len(content),
        file_type=content_type,
    )
