from storage3.types import CreateSignedUploadUrlOptions
from supabase import AsyncClient


async def create_signed_upload_url(
    client: AsyncClient,
    bucket_name: str,
    storage_path: str,
) -> dict:
    return await client.storage.from_(bucket_name).create_signed_upload_url(
        storage_path,
        CreateSignedUploadUrlOptions(upsert="true"),
    )


async def upload_bytes(
    client: AsyncClient,
    bucket_name: str,
    storage_path: str,
    content: bytes,
    content_type: str,
) -> None:
    await client.storage.from_(bucket_name).upload(
        storage_path,
        content,
        {
            "content-type": content_type or "application/octet-stream",
            "upsert": "true",
        },
    )


async def download_bytes(
    client: AsyncClient,
    bucket_name: str,
    storage_path: str,
) -> bytes:
    return await client.storage.from_(bucket_name).download(storage_path)
