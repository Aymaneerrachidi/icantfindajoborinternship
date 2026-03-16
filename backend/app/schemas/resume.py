from pydantic import BaseModel
from datetime import datetime
import uuid


class ATSAnalysisResponse(BaseModel):
    overall_score: int
    keyword_score: int
    format_score: int
    achievement_score: int
    clarity_score: int
    readability_score: int
    missing_keywords: list[str]
    formatting_issues: list[str]
    achievement_issues: list[str]
    clarity_issues: list[str]
    readability_issues: list[str]
    weak_bullets: list[str]
    suggested_bullets: list[dict]


class ResumeUploadResponse(BaseModel):
    resume_id: str
    status: str
    message: str


class ResumeStatusResponse(BaseModel):
    resume_id: str
    parse_status: str
    ats_score: int | None
    candidate_id: str | None
    created_at: datetime


class GenerateResumeRequest(BaseModel):
    template: str = "jake"
    job_id: str | None = None


class GenerateResumeResponse(BaseModel):
    generated_resume_id: str
    latex_source: str
    template: str


class LinkedInAnalysisRequest(BaseModel):
    profile_text: str


class JobDescriptionAnalysisRequest(BaseModel):
    job_text: str
