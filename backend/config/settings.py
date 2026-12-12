import os


class Settings:
    APP_NAME: str = os.getenv("APP_NAME", "Sirius API")
    APP_ENV: str = os.getenv("APP_ENV", "development")
    DEBUG: bool = os.getenv("DEBUG", "true").lower() == "true"


settings = Settings()
