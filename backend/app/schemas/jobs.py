from pydantic import BaseModel
from datetime import datetime
import uuid


class JobResponse(BaseModel):
    id: str
    title: str
    company_name: str | None
    location: str | None
    remote_type: str | None
    experience_level: str | None
    job_type: str | None
    salary_min: int | None
    salary_max: int | None
    salary_currency: str | None
    required_skills: list[str]
    apply_url: str | None
    posted_at: datetime | None
    source: str | None

    class Config:
        from_attributes = True


class JobMatchResponse(BaseModel):
    job: JobResponse
    overall_score: float
    skill_score: float
    semantic_score: float
    experience_score: float
    location_score: float
    matched_skills: list[str]
    missing_skills: list[str]
    reasons: list[str]


class SkillGapResponse(BaseModel):
    missing_skills: list[dict]   # [{skill: str, frequency: int}]
    coverage_rate: float
    learning_paths: list[dict]


class CoverLetterRequest(BaseModel):
    job_id: str
    tone: str = "professional"


class OutreachRequest(BaseModel):
    job_id: str
    recruiter_name: str | None = None


class MaterialResponse(BaseModel):
    id: str
    material_type: str
    content: str
    created_at: datetime


class AlertSubscriptionRequest(BaseModel):
    roles: list[str] = []
    skills: list[str] = []
    locations: list[str] = []
    remote_only: bool = False
    experience_level: str | None = None
    frequency: str = "daily"
    channels: list[str] = ["email", "dashboard"]


class ApplicationStatusUpdate(BaseModel):
    status: str   # saved | applied | interviewing | offer | rejected
    notes: str | None = None
