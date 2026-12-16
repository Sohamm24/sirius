from supabase import AsyncClient, AsyncClientOptions, acreate_client
from app.config.settings import settings


async def create_supabase_client() -> AsyncClient:
    """Create and return an async Supabase client using configured settings."""
    if not settings.SUPABASE_URL or not settings.SUPABASE_PUBLISHABLE_KEY:
        raise ValueError("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set.")
    return await acreate_client(settings.SUPABASE_URL, settings.SUPABASE_PUBLISHABLE_KEY)


async def create_user_supabase_client(access_token: str) -> AsyncClient:
    """Create an async Supabase client scoped to a user's JWT for RLS-enforced queries and storage."""
    if not settings.SUPABASE_URL or not settings.SUPABASE_PUBLISHABLE_KEY:
        raise ValueError("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set.")
    options = AsyncClientOptions(
        headers={"Authorization": f"Bearer {access_token}"},
        auto_refresh_token=False,
        persist_session=False,
    )
    return await acreate_client(
        settings.SUPABASE_URL,
        settings.SUPABASE_PUBLISHABLE_KEY,
        options=options,
    )

