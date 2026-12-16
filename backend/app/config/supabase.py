from supabase import AsyncClient, acreate_client
from app.config.settings import settings


async def create_supabase_client() -> AsyncClient:
    """Create and return an async Supabase client using configured settings."""
    if not settings.SUPABASE_URL or not settings.SUPABASE_PUBLISHABLE_KEY:
        raise ValueError("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set.")
    return await acreate_client(settings.SUPABASE_URL, settings.SUPABASE_PUBLISHABLE_KEY)
