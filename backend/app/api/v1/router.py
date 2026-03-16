from fastapi import APIRouter
from app.api.v1.endpoints import auth, resume, jobs

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(resume.router)
api_router.include_router(jobs.router)
