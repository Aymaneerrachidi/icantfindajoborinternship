import uuid
import structlog
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from openai import AsyncOpenAI

from app.core.database import get_db
from app.api.v1.deps import get_current_user, get_openai_client
from app.models.user import User
from app.models.resume import Resume, ATSAnalysis, GeneratedResume
from app.models.candidate import CandidateProfile, CandidateSkill, ExperienceEntry, EducationEntry, Project, Certification
from app.schemas.resume import (
    ResumeUploadResponse, ResumeStatusResponse, ATSAnalysisResponse,
    GenerateResumeRequest, GenerateResumeResponse,
    LinkedInAnalysisRequest, JobDescriptionAnalysisRequest,
)
from app.services.resume_parser import parse_resume
from app.services.ats_analyzer import analyze_resume
from app.services.generation_service import (
    generate_latex_resume, analyze_linkedin_profile, analyze_job_description
)

log = structlog.get_logger()
router = APIRouter(prefix="/resume", tags=["resume"])

ALLOWED_TYPES = {"pdf", "docx", "doc", "txt"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


# ── Background task: parse + store candidate profile ─────────────────────────

async def _parse_and_store(
    resume_id: str,
    file_bytes: bytes,
    file_type: str,
    user_id: str,
    db_url: str,
):
    """Runs in background: parse resume → build candidate profile → ATS analyze."""
    from app.core.database import AsyncSessionLocal
    from app.services.ats_analyzer import analyze_resume as ats_analyze

    client = AsyncOpenAI()

    async with AsyncSessionLocal() as db:
        # Mark as processing
        result = await db.execute(select(Resume).where(Resume.id == uuid.UUID(resume_id)))
        resume = result.scalar_one_or_none()
        if not resume:
            return

        resume.parse_status = "processing"
        await db.commit()

        try:
            parsed = await parse_resume(file_bytes, file_type, client)

            # Find or create candidate profile
            result = await db.execute(
                select(CandidateProfile).where(CandidateProfile.user_id == uuid.UUID(user_id))
            )
            candidate = result.scalar_one_or_none()

            if not candidate:
                candidate = CandidateProfile(user_id=uuid.UUID(user_id))
                db.add(candidate)
                await db.flush()

            # Update candidate fields
            candidate.full_name = parsed.get("name") or candidate.full_name
            candidate.email = parsed.get("email") or candidate.email
            candidate.phone = parsed.get("phone") or candidate.phone
            candidate.location = parsed.get("location") or candidate.location
            candidate.summary = parsed.get("summary") or candidate.summary
            candidate.experience_yrs = parsed.get("experience_years") or candidate.experience_yrs
            candidate.linkedin_url = parsed.get("linkedin_url") or candidate.linkedin_url
            candidate.github_url = parsed.get("github_url") or candidate.github_url
            candidate.raw_text = parsed.get("_raw_text", "")

            # Skills
            for skill_name in parsed.get("skills", []):
                existing = await db.execute(
                    select(CandidateSkill).where(
                        CandidateSkill.candidate_id == candidate.id,
                        CandidateSkill.skill_name == skill_name,
                    )
                )
                if not existing.scalar_one_or_none():
                    db.add(CandidateSkill(candidate_id=candidate.id, skill_name=skill_name))

            # Experience
            for exp in parsed.get("experience", []):
                db.add(ExperienceEntry(
                    candidate_id=candidate.id,
                    company=exp.get("company"),
                    title=exp.get("title"),
                    location=exp.get("location"),
                    bullets=exp.get("bullets", []),
                    description="\n".join(exp.get("bullets", [])),
                ))

            # Education
            for edu in parsed.get("education", []):
                db.add(EducationEntry(
                    candidate_id=candidate.id,
                    institution=edu.get("institution"),
                    degree=edu.get("degree"),
                    field=edu.get("field"),
                    gpa=edu.get("gpa"),
                    start_year=edu.get("start_year"),
                    end_year=edu.get("end_year"),
                    is_current=edu.get("is_current", False),
                ))

            # Projects
            for proj in parsed.get("projects", []):
                db.add(Project(
                    candidate_id=candidate.id,
                    title=proj.get("title"),
                    description=proj.get("description"),
                    url=proj.get("url"),
                    tech_stack=proj.get("tech", []),
                ))

            await db.flush()

            # ATS Analysis
            candidate_skills = parsed.get("skills", [])
            raw_text = parsed.get("_raw_text", "")
            ats_report = await ats_analyze(raw_text, candidate_skills, client)

            ats = ATSAnalysis(
                resume_id=resume.id,
                overall_score=ats_report.overall_score,
                keyword_score=ats_report.keyword_score,
                format_score=ats_report.format_score,
                achievement_score=ats_report.achievement_score,
                clarity_score=ats_report.clarity_score,
                readability_score=ats_report.readability_score,
                missing_keywords=ats_report.missing_keywords,
                formatting_issues=ats_report.formatting_issues,
                weak_bullets=ats_report.weak_bullets,
                suggested_bullets=ats_report.suggested_bullets,
                full_report={
                    "achievement_issues": ats_report.achievement_issues,
                    "clarity_issues": ats_report.clarity_issues,
                    "readability_issues": ats_report.readability_issues,
                },
            )
            db.add(ats)

            resume.parse_status = "done"
            resume.candidate_id = candidate.id
            resume.ats_score = ats_report.overall_score

            await db.commit()
            log.info("resume_pipeline_complete", resume_id=resume_id, ats=ats_report.overall_score)

        except Exception as e:
            log.error("resume_pipeline_error", resume_id=resume_id, error=str(e))
            resume.parse_status = "failed"
            resume.parse_error = str(e)
            await db.commit()


# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("/upload", response_model=ResumeUploadResponse)
async def upload_resume(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ext = file.filename.split(".")[-1].lower() if file.filename else ""
    if ext not in ALLOWED_TYPES:
        raise HTTPException(400, f"File type '{ext}' not supported. Use PDF, DOCX, or TXT.")

    file_bytes = await file.read()
    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(400, "File too large (max 10MB)")

    resume = Resume(
        user_id=user.id,
        file_name=file.filename,
        file_type=ext,
        parse_status="pending",
    )
    db.add(resume)
    await db.flush()
    await db.refresh(resume)

    # Queue background parsing
    background_tasks.add_task(
        _parse_and_store,
        str(resume.id),
        file_bytes,
        ext,
        str(user.id),
        "",
    )

    return ResumeUploadResponse(
        resume_id=str(resume.id),
        status="pending",
        message="Resume uploaded. Parsing in progress...",
    )


@router.get("/{resume_id}/status", response_model=ResumeStatusResponse)
async def get_resume_status(
    resume_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Resume).where(Resume.id == uuid.UUID(resume_id), Resume.user_id == user.id)
    )
    resume = result.scalar_one_or_none()
    if not resume:
        raise HTTPException(404, "Resume not found")

    return ResumeStatusResponse(
        resume_id=str(resume.id),
        parse_status=resume.parse_status,
        ats_score=resume.ats_score,
        candidate_id=str(resume.candidate_id) if resume.candidate_id else None,
        created_at=resume.created_at,
    )


@router.get("/{resume_id}/ats", response_model=ATSAnalysisResponse)
async def get_ats_analysis(
    resume_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Resume).where(Resume.id == uuid.UUID(resume_id), Resume.user_id == user.id)
    )
    resume = result.scalar_one_or_none()
    if not resume:
        raise HTTPException(404, "Resume not found")
    if resume.parse_status != "done":
        raise HTTPException(400, f"Resume is still {resume.parse_status}")

    result = await db.execute(
        select(ATSAnalysis).where(ATSAnalysis.resume_id == resume.id)
    )
    ats = result.scalar_one_or_none()
    if not ats:
        raise HTTPException(404, "ATS analysis not found")

    return ATSAnalysisResponse(
        overall_score=ats.overall_score or 0,
        keyword_score=ats.keyword_score or 0,
        format_score=ats.format_score or 0,
        achievement_score=ats.achievement_score or 0,
        clarity_score=ats.clarity_score or 0,
        readability_score=ats.readability_score or 0,
        missing_keywords=ats.missing_keywords or [],
        formatting_issues=ats.formatting_issues or [],
        achievement_issues=(ats.full_report or {}).get("achievement_issues", []),
        clarity_issues=(ats.full_report or {}).get("clarity_issues", []),
        readability_issues=(ats.full_report or {}).get("readability_issues", []),
        weak_bullets=ats.weak_bullets or [],
        suggested_bullets=ats.suggested_bullets or [],
    )


@router.post("/generate", response_model=GenerateResumeResponse)
async def generate_resume(
    payload: GenerateResumeRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(CandidateProfile).where(CandidateProfile.user_id == user.id)
    )
    candidate = result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(400, "No candidate profile found. Upload a resume first.")

    # Build profile dict for template
    skills_result = await db.execute(
        select(CandidateSkill).where(CandidateSkill.candidate_id == candidate.id)
    )
    skills = [s.skill_name for s in skills_result.scalars().all()]

    exp_result = await db.execute(
        select(ExperienceEntry).where(ExperienceEntry.candidate_id == candidate.id)
    )
    experience = [
        {
            "company": e.company,
            "title": e.title,
            "start": str(e.start_date) if e.start_date else "",
            "end": str(e.end_date) if e.end_date else None,
            "location": e.location,
            "bullets": e.bullets or [],
        }
        for e in exp_result.scalars().all()
    ]

    edu_result = await db.execute(
        select(EducationEntry).where(EducationEntry.candidate_id == candidate.id)
    )
    education = [
        {
            "institution": e.institution,
            "degree": e.degree,
            "field": e.field,
            "gpa": e.gpa,
            "start_year": e.start_year,
            "end_year": e.end_year,
            "location": "",
        }
        for e in edu_result.scalars().all()
    ]

    proj_result = await db.execute(
        select(Project).where(Project.candidate_id == candidate.id)
    )
    projects = [
        {
            "title": p.title,
            "description": p.description,
            "url": p.url,
            "tech": p.tech_stack or [],
        }
        for p in proj_result.scalars().all()
    ]

    profile_dict = {
        "name": candidate.full_name,
        "email": candidate.email,
        "phone": candidate.phone,
        "location": candidate.location,
        "linkedin_url": candidate.linkedin_url,
        "github_url": candidate.github_url,
        "summary": candidate.summary,
        "skills": skills,
        "experience": experience,
        "education": education,
        "projects": projects,
    }

    latex_source = generate_latex_resume(profile_dict, payload.template)

    generated = GeneratedResume(
        user_id=user.id,
        template=payload.template,
        latex_source=latex_source,
        version=1,
    )
    db.add(generated)
    await db.flush()
    await db.refresh(generated)

    return GenerateResumeResponse(
        generated_resume_id=str(generated.id),
        latex_source=latex_source,
        template=payload.template,
    )


@router.post("/analyze/linkedin")
async def analyze_linkedin(
    payload: LinkedInAnalysisRequest,
    user: User = Depends(get_current_user),
    client: AsyncOpenAI = Depends(get_openai_client),
):
    result = await analyze_linkedin_profile(payload.profile_text, client)
    return result


@router.post("/analyze/job-description")
async def analyze_job(
    payload: JobDescriptionAnalysisRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    client: AsyncOpenAI = Depends(get_openai_client),
):
    # Get candidate skills for comparison
    candidate_result = await db.execute(
        select(CandidateProfile).where(CandidateProfile.user_id == user.id)
    )
    candidate = candidate_result.scalar_one_or_none()

    skills = []
    if candidate:
        skills_result = await db.execute(
            select(CandidateSkill).where(CandidateSkill.candidate_id == candidate.id)
        )
        skills = [s.skill_name for s in skills_result.scalars().all()]

    result = await analyze_job_description(payload.job_text, skills, client)
    return result
