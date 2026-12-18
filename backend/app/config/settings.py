from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Sirius API"

    DATABASE_URL: str = ""

    SUPABASE_URL: str = ""
    SUPABASE_PUBLISHABLE_KEY: str = ""
    SUPABASE_BUCKET_NAME: str = "reconciliation-files"

    GROQ_API_KEY: str = ""
    CORS_ORIGIN: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://sirius-xi-six.vercel.app",
    ]

    # Industry reconciliation & AI gating thresholds
    AI_CONFIDENCE_THRESHOLD: float = 0.90
    MATERIALITY_CAP_INR: float = 25000.0
    FEE_TOLERANCE_PCT: float = 0.025
    ROUNDING_TOLERANCE_INR: float = 2.0
    DATE_WINDOW_DAYS: int = 3

    # Distributed LLM load-balancing parameters
    LLM_WORKER_CONCURRENCY: int = 4
    LLM_BATCH_TOKEN_BUDGET: int = 2800
    LLM_MAX_CLUSTERS_PER_BATCH: int = 10

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )


settings = Settings()


