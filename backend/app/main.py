from contextlib import asynccontextmanager
import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware

from app.core.config import settings
from app.api.v1.router import api_router

log = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("startup", env=settings.APP_ENV)
    # Initialize Qdrant collections on startup
    try:
        from app.api.v1.deps import get_qdrant_client, get_openai_client
        from app.services.matching_engine import ensure_collections
        qdrant = get_qdrant_client()
        await ensure_collections(qdrant)
        log.info("qdrant_ready")
    except Exception as e:
        log.warning("qdrant_init_failed", error=str(e))
    yield
    log.info("shutdown")


app = FastAPI(
    title="Career Copilot AI",
    description="AI-powered career platform API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(api_router, prefix=settings.API_V1_PREFIX)


@app.get("/health")
async def health():
    return {"status": "ok", "version": "1.0.0"}
