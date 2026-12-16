import re
import uuid
from pathlib import Path

from fastapi import HTTPException, status
from storage3.types import CreateSignedUploadUrlOptions

from app.config.settings import settings
from app.config.supabase import create_user_supabase_client

ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls"}


def validate_spreadsheet_filename(file_name: str) -> str:
    """Validate extension and sanitize filename for Supabase Storage object keys."""
    base_name = Path(file_name).name.strip()
    ext = Path(base_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed formats: .csv, .xlsx, .xls",
        )
    safe = re.sub(r"[^a-zA-Z0-9._-]+", "_", base_name).strip("_")
    return safe or f"upload{ext}"


def build_storage_path(user_id: str, batch_id: str, role: str, file_name: str) -> str:
    """Build deterministic user-scoped path matching Supabase Storage RLS (<user_id>/...)."""
    safe_role = re.sub(r"[^a-zA-Z0-9_-]+", "_", role.strip().lower()).strip("_") or "source"
    safe_name = validate_spreadsheet_filename(file_name)
    return f"{user_id}/{batch_id}/{safe_role}_{safe_name}"


async def create_presigned_upload(
    user_id: str,
    access_token: str,
    role: str,
    file_name: str,
    batch_id: str | None = None,
) -> dict[str, str]:
    """Generate a Supabase Storage signed upload URL scoped to the authenticated user."""
    resolved_batch_id = batch_id.strip() if batch_id and batch_id.strip() else str(uuid.uuid4())
    storage_path = build_storage_path(user_id, resolved_batch_id, role, file_name)

    client = await create_user_supabase_client(access_token)
    bucket_name = settings.SUPABASE_BUCKET_NAME
    try:
        signed = await client.storage.from_(bucket_name).create_signed_upload_url(
            storage_path,
            CreateSignedUploadUrlOptions(upsert="true"),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to create Supabase Storage presigned upload URL: {exc}",
        ) from exc

    signed_url = signed.get("signed_url") or signed.get("signedUrl") or ""
    token = signed.get("token") or ""
    if not signed_url:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Supabase Storage did not return a signed upload URL.",
        )

    return {
        "bucket": bucket_name,
        "storage_path": storage_path,
        "signed_url": signed_url,
        "token": token,
        "batch_id": resolved_batch_id,
    }


async def upload_file_direct(
    user_id: str,
    access_token: str,
    role: str,
    file_name: str,
    content: bytes,
    content_type: str,
    batch_id: str | None = None,
) -> dict[str, str]:
    """Upload file bytes directly to Supabase Storage bucket under user's folder."""
    resolved_batch_id = batch_id.strip() if batch_id and batch_id.strip() else str(uuid.uuid4())
    storage_path = build_storage_path(user_id, resolved_batch_id, role, file_name)

    client = await create_user_supabase_client(access_token)
    bucket_name = settings.SUPABASE_BUCKET_NAME
    try:
        await client.storage.from_(bucket_name).upload(
            storage_path,
            content,
            {
                "content-type": content_type or "application/octet-stream",
                "upsert": "true",
            },
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to upload file to Supabase Storage: {exc}",
        ) from exc

    return {
        "bucket": bucket_name,
        "storage_path": storage_path,
        "batch_id": resolved_batch_id,
    }


async def download_file_bytes(
    bucket: str,
    storage_path: str,
    access_token: str,
) -> bytes:
    """Download file bytes from Supabase Storage bucket for background processing."""
    client = await create_user_supabase_client(access_token)
    return await client.storage.from_(bucket).download(storage_path)
