from fastapi import FastAPI
from api.v1.health import router as health_router
from config.settings import settings

app = FastAPI(title=settings.APP_NAME)
app.include_router(health_router, prefix="/api/v1")


@app.get("/")
def read_root():
    return {"message": f"{settings.APP_NAME} is running"}
