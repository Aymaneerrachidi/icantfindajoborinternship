"""
Job Matching Engine.
Combines semantic similarity (Qdrant ANN) + skill overlap + experience/location signals.
"""
import uuid
import asyncio
import structlog
from dataclasses import dataclass, field
from datetime import datetime, timezone

from qdrant_client import AsyncQdrantClient
from qdrant_client.models import Filter, FieldCondition, MatchValue, MatchAny
from openai import AsyncOpenAI

log = structlog.get_logger()

JOBS_COLLECTION = "jobs"
CANDIDATES_COLLECTION = "candidates"
EMBEDDING_MODEL = "text-embedding-3-small"
EMBEDDING_DIM = 1536


# ── Embedding helpers ─────────────────────────────────────────────────────────

async def embed_text(text: str, openai_client: AsyncOpenAI) -> list[float]:
    response = await openai_client.embeddings.create(
        model=EMBEDDING_MODEL,
        input=text[:8000],
    )
    return response.data[0].embedding


def build_candidate_embedding_text(profile: dict) -> str:
    skills = ", ".join(profile.get("skills", [])[:30])
    titles = ", ".join(
        e.get("title", "") for e in profile.get("experience", [])[:3]
    )
    education = " ".join(
        f"{e.get('degree','')} in {e.get('field','')}"
        for e in profile.get("education", [])[:2]
    )
    targets = ", ".join(profile.get("target_roles", []))
    summary = profile.get("summary", "")[:300]

    return f"""Skills: {skills}
Experience: {profile.get('experience_years', 0)} years as {titles}
Education: {education}
Target roles: {targets}
Summary: {summary}"""


def build_job_embedding_text(job: dict) -> str:
    req = ", ".join(job.get("required_skills", [])[:20])
    pref = ", ".join(job.get("preferred_skills", [])[:10])
    desc = job.get("description_clean", job.get("description", ""))[:600]

    return f"""{job.get('title', '')} at {job.get('company_name', '')}
Required: {req}
Preferred: {pref}
{desc}"""


# ── Qdrant collection setup ───────────────────────────────────────────────────

async def ensure_collections(qdrant: AsyncQdrantClient):
    from qdrant_client.models import VectorParams, Distance

    existing = {c.name for c in (await qdrant.get_collections()).collections}

    if JOBS_COLLECTION not in existing:
        await qdrant.create_collection(
            collection_name=JOBS_COLLECTION,
            vectors_config=VectorParams(size=EMBEDDING_DIM, distance=Distance.COSINE),
        )
        log.info("qdrant_collection_created", name=JOBS_COLLECTION)

    if CANDIDATES_COLLECTION not in existing:
        await qdrant.create_collection(
            collection_name=CANDIDATES_COLLECTION,
            vectors_config=VectorParams(size=EMBEDDING_DIM, distance=Distance.COSINE),
        )
        log.info("qdrant_collection_created", name=CANDIDATES_COLLECTION)


async def upsert_candidate_embedding(
    candidate_id: str,
    profile: dict,
    qdrant: AsyncQdrantClient,
    openai_client: AsyncOpenAI,
) -> str:
    text = build_candidate_embedding_text(profile)
    vector = await embed_text(text, openai_client)

    await qdrant.upsert(
        collection_name=CANDIDATES_COLLECTION,
        points=[{"id": candidate_id, "vector": vector, "payload": {"candidate_id": candidate_id}}],
    )
    return candidate_id


async def upsert_job_embedding(
    job_id: str,
    job: dict,
    qdrant: AsyncQdrantClient,
    openai_client: AsyncOpenAI,
) -> str:
    text = build_job_embedding_text(job)
    vector = await embed_text(text, openai_client)

    await qdrant.upsert(
        collection_name=JOBS_COLLECTION,
        points=[{
            "id": job_id,
            "vector": vector,
            "payload": {
                "job_id": job_id,
                "experience_level": job.get("experience_level"),
                "remote_type": job.get("remote_type"),
                "country": job.get("country"),
                "job_type": job.get("job_type"),
                "is_active": job.get("is_active", True),
            },
        }],
    )
    return job_id


# ── Scoring functions ─────────────────────────────────────────────────────────

def _skill_score(candidate_skills: set[str], job_skills: set[str]) -> tuple[float, list[str], list[str]]:
    if not job_skills:
        return 0.5, [], []

    candidate_lower = {s.lower() for s in candidate_skills}
    job_lower = {s.lower() for s in job_skills}

    matched = candidate_lower & job_lower
    missing = job_lower - candidate_lower

    score = len(matched) / max(len(job_lower), 1)

    matched_display = [s for s in candidate_skills if s.lower() in matched]
    missing_display = [s for s in job_skills if s.lower() in missing]

    return min(1.0, score), matched_display[:10], missing_display[:10]


def _experience_score(candidate_yrs: float | None, job_level: str | None) -> float:
    if candidate_yrs is None or job_level is None:
        return 0.5

    level_ranges = {
        "intern":  (0, 1),
        "junior":  (0, 3),
        "mid":     (2, 6),
        "senior":  (5, 15),
        "lead":    (7, 20),
    }
    lo, hi = level_ranges.get(job_level, (0, 20))

    if lo <= candidate_yrs <= hi:
        return 1.0
    elif candidate_yrs < lo:
        return max(0.2, 1.0 - (lo - candidate_yrs) * 0.2)
    else:
        return max(0.5, 1.0 - (candidate_yrs - hi) * 0.05)  # overqualified: small penalty


def _location_score(candidate_location: str | None, job_location: str | None, remote_type: str | None) -> float:
    if remote_type == "remote":
        return 1.0
    if not candidate_location or not job_location:
        return 0.5

    cand_lower = candidate_location.lower()
    job_lower = job_location.lower()

    # Simple keyword overlap
    cand_words = set(cand_lower.split())
    job_words = set(job_lower.split())
    overlap = cand_words & job_words

    if overlap:
        return 1.0
    if remote_type == "hybrid":
        return 0.7
    return 0.3


def _freshness_score(posted_at: datetime | None) -> float:
    if not posted_at:
        return 0.5
    age_days = (datetime.now(timezone.utc) - posted_at).days
    if age_days <= 3:
        return 1.0
    elif age_days <= 7:
        return 0.8
    elif age_days <= 14:
        return 0.6
    elif age_days <= 30:
        return 0.4
    else:
        return 0.2


# ── Match result ─────────────────────────────────────────────────────────────

@dataclass
class MatchResult:
    job_id: str
    overall_score: float
    skill_score: float
    semantic_score: float
    experience_score: float
    location_score: float
    matched_skills: list[str] = field(default_factory=list)
    missing_skills: list[str] = field(default_factory=list)
    reasons: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {**self.__dict__, "overall_score": round(self.overall_score * 100, 1)}


# ── Main matching function ────────────────────────────────────────────────────

async def find_matches(
    candidate_id: str,
    candidate_data: dict,
    qdrant: AsyncQdrantClient,
    db_jobs_fn,  # async fn(job_ids) -> list[dict]
    limit: int = 50,
) -> list[MatchResult]:
    log.info("matching_start", candidate_id=candidate_id)

    # Get candidate embedding from Qdrant
    results = await qdrant.retrieve(
        collection_name=CANDIDATES_COLLECTION,
        ids=[candidate_id],
        with_vectors=True,
    )
    if not results:
        log.warning("candidate_no_embedding", candidate_id=candidate_id)
        return []

    candidate_vec = results[0].vector

    # Build filters from preferences
    must_filters = [FieldCondition(key="is_active", match=MatchValue(value=True))]

    remote_pref = candidate_data.get("remote_pref", "any")
    if remote_pref == "remote":
        must_filters.append(FieldCondition(key="remote_type", match=MatchValue(value="remote")))

    # ANN search: top 200 semantically similar jobs
    hits = await qdrant.search(
        collection_name=JOBS_COLLECTION,
        query_vector=candidate_vec,
        query_filter=Filter(must=must_filters),
        limit=200,
        with_payload=True,
    )

    if not hits:
        return []

    # Fetch full job data from DB
    job_ids = [h.id for h in hits]
    semantic_scores = {h.id: h.score for h in hits}
    jobs = await db_jobs_fn(job_ids)

    candidate_skills = set(s.lower() for s in candidate_data.get("skills", []))
    candidate_yrs = candidate_data.get("experience_years")
    candidate_loc = candidate_data.get("location")

    results = []
    for job in jobs:
        job_id = str(job["id"])
        job_skills = set(s.lower() for s in (job.get("required_skills") or []))

        skill_sc, matched, missing = _skill_score(candidate_skills, job_skills)
        exp_sc = _experience_score(candidate_yrs, job.get("experience_level"))
        loc_sc = _location_score(candidate_loc, job.get("location"), job.get("remote_type"))
        sem_sc = semantic_scores.get(job_id, 0.5)
        fresh_sc = _freshness_score(job.get("posted_at"))

        overall = (
            skill_sc * 0.40 +
            sem_sc   * 0.30 +
            exp_sc   * 0.15 +
            loc_sc   * 0.10 +
            fresh_sc * 0.05
        )

        reasons = []
        if skill_sc >= 0.7:
            reasons.append(f"Strong skill alignment ({len(matched)} of {len(job_skills)} required skills matched)")
        if exp_sc >= 0.8:
            reasons.append("Experience level matches role requirements")
        if loc_sc == 1.0:
            reasons.append("Location or remote preference matches")
        if fresh_sc >= 0.8:
            reasons.append("Recently posted opportunity")

        results.append(MatchResult(
            job_id=job_id,
            overall_score=overall,
            skill_score=skill_sc,
            semantic_score=sem_sc,
            experience_score=exp_sc,
            location_score=loc_sc,
            matched_skills=matched,
            missing_skills=missing,
            reasons=reasons,
        ))

    results.sort(key=lambda r: r.overall_score, reverse=True)
    log.info("matching_done", total=len(results), top_score=results[0].overall_score if results else 0)

    return results[:limit]
