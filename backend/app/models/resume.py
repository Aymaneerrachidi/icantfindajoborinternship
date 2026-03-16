import uuid
from datetime import datetime, timezone
from sqlalchemy import String, Text, Integer, ForeignKey, DateTime, ARRAY
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Resume(Base):
    __tablename__ = "resumes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"))
    candidate_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("candidate_profiles.id"))
    file_name: Mapped[str | None] = mapped_column(String(255))
    file_type: Mapped[str | None] = mapped_column(String(10))   # pdf | docx | txt
    storage_key: Mapped[str | None] = mapped_column(String(500))
    parse_status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | processing | done | failed
    parse_error: Mapped[str | None] = mapped_column(Text)
    ats_score: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    user: Mapped["User"] = relationship("User", back_populates="resumes")
    ats_analysis: Mapped["ATSAnalysis"] = relationship("ATSAnalysis", back_populates="resume", uselist=False)
    generated_resumes: Mapped[list["GeneratedResume"]] = relationship("GeneratedResume", back_populates="source_resume")


class ATSAnalysis(Base):
    __tablename__ = "ats_analyses"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    resume_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("resumes.id", ondelete="CASCADE"), unique=True)
    overall_score: Mapped[int | None] = mapped_column(Integer)
    keyword_score: Mapped[int | None] = mapped_column(Integer)
    format_score: Mapped[int | None] = mapped_column(Integer)
    achievement_score: Mapped[int | None] = mapped_column(Integer)
    clarity_score: Mapped[int | None] = mapped_column(Integer)
    readability_score: Mapped[int | None] = mapped_column(Integer)
    missing_keywords: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    formatting_issues: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    weak_bullets: Mapped[list[str] | None] = mapped_column(ARRAY(Text))
    suggested_bullets: Mapped[dict | None] = mapped_column(JSONB)   # {original: str, improved: str}[]
    full_report: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    resume: Mapped["Resume"] = relationship("Resume", back_populates="ats_analysis")


class GeneratedResume(Base):
    __tablename__ = "generated_resumes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"))
    source_resume_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("resumes.id"))
    job_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("jobs.id"))
    template: Mapped[str] = mapped_column(String(50), default="jake")   # jake | modern | academic | minimal
    latex_source: Mapped[str | None] = mapped_column(Text)
    pdf_storage_key: Mapped[str | None] = mapped_column(String(500))
    version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    source_resume: Mapped["Resume"] = relationship("Resume", back_populates="generated_resumes")
