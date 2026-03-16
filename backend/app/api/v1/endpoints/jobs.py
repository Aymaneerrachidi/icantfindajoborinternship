import uuid
import structlog
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from openai import AsyncOpenAI

from app.core.database import get_db
from app.api.v1.deps import get_current_user, get_openai_client
from app.models.user import User
from app.models.job import Job, Company
from app.models.candidate import CandidateProfile, CandidateSkill
from app.models.matching import JobMatch, JobApplication, ApplicationMaterial, AlertSubscription
from app.schemas.jobs import (
    JobResponse, JobMatchResponse, SkillGapResponse,
    CoverLetterRequest, OutreachRequest, MaterialResponse,
    AlertSubscriptionRequest, ApplicationStatusUpdate,
)
from app.services.generation_service import generate_cover_letter, generate_outreach_message

log = structlog.get_logger()
router = APIRouter(prefix="/jobs", tags=["jobs"])


def _job_to_response(job: Job) -> JobResponse:
    return JobResponse(
        id=str(job.id),
        title=job.title,
        company_name=job.company.name if job.company else None,
        location=job.location,
        remote_type=job.remote_type,
        experience_level=job.experience_level,
        job_type=job.job_type,
        salary_min=job.salary_min,
        salary_max=job.salary_max,
        salary_currency=job.salary_currency,
        required_skills=job.required_skills or [],
        apply_url=job.apply_url,
        posted_at=job.posted_at,
        source=job.source,
    )


@router.get("/feed", response_model=list[JobMatchResponse])
async def get_job_feed(
    limit: int = Query(default=20, le=100),
    offset: int = Query(default=0),
    remote_only: bool = Query(default=False),
    experience_level: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return user's matched job feed, ranked by match score."""
    candidate_result = await db.execute(
        select(CandidateProfile).where(CandidateProfile.user_id == user.id)
    )
    candidate = candidate_result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(400, "Upload a resume first to get job matches")

    # Query cached matches
    query = (
        select(JobMatch)
        .where(JobMatch.candidate_id == candidate.id)
        .order_by(JobMatch.overall_score.desc())
        .offset(offset)
        .limit(limit)
    )
    matches_result = await db.execute(query)
    matches = matches_result.scalars().all()

    if not matches:
        # Return recent active jobs as fallback
        jobs_query = select(Job).where(Job.is_active == True).order_by(Job.posted_at.desc()).limit(limit)
        if remote_only:
            jobs_query = jobs_query.where(Job.remote_type == "remote")
        if experience_level:
            jobs_query = jobs_query.where(Job.experience_level == experience_level)

        jobs_result = await db.execute(jobs_query)
        jobs = jobs_result.scalars().all()

        return [
            JobMatchResponse(
                job=_job_to_response(j),
                overall_score=0,
                skill_score=0,
                semantic_score=0,
                experience_score=0,
                location_score=0,
                matched_skills=[],
                missing_skills=[],
                reasons=["Match not yet computed — check back soon"],
            )
            for j in jobs
        ]

    response = []
    for match in matches:
        job_result = await db.execute(select(Job).where(Job.id == match.job_id))
        job = job_result.scalar_one_or_none()
        if not job or not job.is_active:
            continue

        response.append(JobMatchResponse(
            job=_job_to_response(job),
            overall_score=match.overall_score or 0,
            skill_score=match.skill_score or 0,
            semantic_score=match.semantic_score or 0,
            experience_score=match.experience_score or 0,
            location_score=match.location_score or 0,
            matched_skills=match.matched_skills or [],
            missing_skills=match.missing_skills or [],
            reasons=match.reasons or [],
        ))

    return response


@router.get("/internships", response_model=list[JobResponse])
async def get_internships(
    limit: int = Query(default=20, le=50),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Job)
        .where(and_(Job.is_active == True, Job.experience_level == "intern"))
        .order_by(Job.posted_at.desc())
        .limit(limit)
    )
    jobs = result.scalars().all()
    return [_job_to_response(j) for j in jobs]


@router.get("/skill-gap", response_model=SkillGapResponse)
async def get_skill_gap(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    candidate_result = await db.execute(
        select(CandidateProfile).where(CandidateProfile.user_id == user.id)
    )
    candidate = candidate_result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(400, "No candidate profile found")

    skills_result = await db.execute(
        select(CandidateSkill).where(CandidateSkill.candidate_id == candidate.id)
    )
    candidate_skills = {s.skill_name.lower() for s in skills_result.scalars().all()}

    # Top 20 matches
    matches_result = await db.execute(
        select(JobMatch)
        .where(JobMatch.candidate_id == candidate.id)
        .order_by(JobMatch.overall_score.desc())
        .limit(20)
    )
    matches = matches_result.scalars().all()

    from collections import Counter
    all_required: Counter = Counter()
    for match in matches:
        for skill in (match.missing_skills or []):
            all_required[skill] += 1

    ranked_gaps = sorted(all_required.items(), key=lambda x: x[1], reverse=True)
    total_required = len(all_required) + len(candidate_skills)
    coverage = len(candidate_skills) / max(total_required, 1)

    # Simple learning path suggestions
    learning_paths = []
    for skill, freq in ranked_gaps[:5]:
        learning_paths.append({
            "skill": skill,
            "frequency": freq,
            "resources": [
                f"Search '{skill} tutorial' on YouTube",
                f"Official {skill} documentation",
                f"'{skill} for beginners' on Coursera or Udemy",
            ],
            "estimated_time": "2–4 weeks",
        })

    return SkillGapResponse(
        missing_skills=[{"skill": s, "frequency": f} for s, f in ranked_gaps[:15]],
        coverage_rate=round(coverage, 2),
        learning_paths=learning_paths,
    )


@router.post("/cover-letter", response_model=MaterialResponse)
async def create_cover_letter(
    payload: CoverLetterRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    client: AsyncOpenAI = Depends(get_openai_client),
):
    candidate_result = await db.execute(
        select(CandidateProfile).where(CandidateProfile.user_id == user.id)
    )
    candidate = candidate_result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(400, "No candidate profile found")

    job_result = await db.execute(select(Job).where(Job.id == uuid.UUID(payload.job_id)))
    job = job_result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")

    skills_result = await db.execute(
        select(CandidateSkill).where(CandidateSkill.candidate_id == candidate.id)
    )
    candidate_skills = [s.skill_name for s in skills_result.scalars().all()]

    candidate_dict = {
        "full_name": candidate.full_name,
        "skills": candidate_skills,
        "summary": candidate.summary,
    }
    job_dict = {
        "title": job.title,
        "company_name": job.company.name if job.company else "the company",
        "description": job.description_clean or job.description,
        "matched_skills": list(set(candidate_skills) & set(job.required_skills or [])),
    }

    content = await generate_cover_letter(candidate_dict, job_dict, client, payload.tone)

    material = ApplicationMaterial(
        user_id=user.id,
        job_id=job.id,
        material_type="cover_letter",
        content=content,
    )
    db.add(material)
    await db.flush()
    await db.refresh(material)

    return MaterialResponse(
        id=str(material.id),
        material_type="cover_letter",
        content=content,
        created_at=material.created_at,
    )


@router.post("/outreach", response_model=MaterialResponse)
async def create_outreach(
    payload: OutreachRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    client: AsyncOpenAI = Depends(get_openai_client),
):
    candidate_result = await db.execute(
        select(CandidateProfile).where(CandidateProfile.user_id == user.id)
    )
    candidate = candidate_result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(400, "No candidate profile found")

    job_result = await db.execute(select(Job).where(Job.id == uuid.UUID(payload.job_id)))
    job = job_result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")

    skills_result = await db.execute(
        select(CandidateSkill).where(CandidateSkill.candidate_id == candidate.id)
    )
    candidate_dict = {
        "full_name": candidate.full_name,
        "skills": [s.skill_name for s in skills_result.scalars().all()],
    }
    job_dict = {
        "title": job.title,
        "company_name": job.company.name if job.company else "the company",
    }

    content = await generate_outreach_message(candidate_dict, job_dict, payload.recruiter_name, client)

    material = ApplicationMaterial(
        user_id=user.id,
        job_id=job.id,
        material_type="outreach",
        content=content,
    )
    db.add(material)
    await db.flush()
    await db.refresh(material)

    return MaterialResponse(
        id=str(material.id),
        material_type="outreach",
        content=content,
        created_at=material.created_at,
    )


@router.get("/applications", response_model=list[dict])
async def list_applications(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(JobApplication)
        .where(JobApplication.user_id == user.id)
        .order_by(JobApplication.created_at.desc())
    )
    apps = result.scalars().all()
    return [
        {
            "id": str(a.id),
            "job_id": str(a.job_id) if a.job_id else None,
            "status": a.status,
            "applied_at": a.applied_at.isoformat() if a.applied_at else None,
            "notes": a.notes,
            "created_at": a.created_at.isoformat(),
        }
        for a in apps
    ]


@router.post("/{job_id}/save")
async def save_job(
    job_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    existing = await db.execute(
        select(JobApplication).where(
            JobApplication.user_id == user.id,
            JobApplication.job_id == uuid.UUID(job_id),
        )
    )
    if existing.scalar_one_or_none():
        return {"message": "Already saved"}

    app = JobApplication(user_id=user.id, job_id=uuid.UUID(job_id), status="saved")
    db.add(app)
    return {"message": "Job saved"}


@router.patch("/{job_id}/application")
async def update_application(
    job_id: str,
    payload: ApplicationStatusUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(JobApplication).where(
            JobApplication.user_id == user.id,
            JobApplication.job_id == uuid.UUID(job_id),
        )
    )
    app = result.scalar_one_or_none()
    if not app:
        raise HTTPException(404, "Application not found")

    app.status = payload.status
    if payload.notes:
        app.notes = payload.notes

    return {"message": "Updated", "status": payload.status}


@router.post("/alerts", response_model=dict)
async def create_alert(
    payload: AlertSubscriptionRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    alert = AlertSubscription(
        user_id=user.id,
        roles=payload.roles,
        skills=payload.skills,
        locations=payload.locations,
        remote_only=payload.remote_only,
        experience_level=payload.experience_level,
        frequency=payload.frequency,
        channels=payload.channels,
    )
    db.add(alert)
    await db.flush()
    await db.refresh(alert)
    return {"id": str(alert.id), "message": "Alert subscription created"}
