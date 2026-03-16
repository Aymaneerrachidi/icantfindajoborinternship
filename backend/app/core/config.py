from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Literal


class Settings(BaseSettings):
    # App
    APP_NAME: str = "Career Copilot AI"
    APP_ENV: Literal["development", "staging", "production"] = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"
    SECRET_KEY: str = "change-me-in-production-use-openssl-rand-hex-32"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/careercopilot"
    DATABASE_URL_SYNC: str = "postgresql://postgres:postgres@localhost:5432/careercopilot"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # Qdrant
    QDRANT_URL: str = "http://localhost:6333"
    QDRANT_API_KEY: str = ""

    # OpenAI (used for all AI features + embeddings)
    OPENAI_API_KEY: str = ""
    OPENAI_FAST_MODEL: str = "gpt-4o-mini"      # bulk / fast tasks
    OPENAI_QUALITY_MODEL: str = "gpt-4o"         # quality tasks
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"

    # Storage (Cloudflare R2 or S3)
    STORAGE_BUCKET: str = "careercopilot-files"
    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_REGION: str = "us-east-1"
    STORAGE_ENDPOINT_URL: str = ""

    # Email
    RESEND_API_KEY: str = ""
    FROM_EMAIL: str = "noreply@careercopilot.ai"

    # Job APIs
    ADZUNA_APP_ID: str = ""
    ADZUNA_APP_KEY: str = ""
    JSEARCH_API_KEY: str = ""

    # CORS
    CORS_ORIGINS: list[str] = ["http://localhost:3000", "chrome-extension://*"]

    # Frontend URL
    FRONTEND_URL: str = "http://localhost:3000"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
