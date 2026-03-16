"""
Job ingestion Celery tasks.
Pulls from Greenhouse (public), Lever (public), and Adzuna (API key).
"""
import httpx
import structlog
from celery import Celery
from app.core.config import settings

log = structlog.get_logger()
celery_app = Celery("careercopilot", broker=settings.REDIS_URL, backend=settings.REDIS_URL)

# ── Source adapters ───────────────────────────────────────────────────────────

GREENHOUSE_COMPANIES = [
    "airbnb", "stripe", "notion", "figma", "linear", "vercel",
    "openai", "anthropic", "databricks", "snowflake", "hashicorp",
]

LEVER_COMPANIES = [
    "netflix", "coinbase", "shopify", "atlassian", "gitlab",
]


async def fetch_greenhouse_jobs(company_slug: str, client: httpx.AsyncClient) -> list[dict]:
    url = f"https://boards-api.greenhouse.io/v1/boards/{company_slug}/jobs?content=true"
    try:
        r = await client.get(url, timeout=10)
        r.raise_for_status()
        data = r.json()
        jobs = data.get("jobs", [])
        return [
            {
                "external_id": str(j["id"]),
                "source": "greenhouse",
                "company_name": company_slug.replace("-", " ").title(),
                "title": j.get("title", ""),
                "description": j.get("content", ""),
                "location": j.get("location", {}).get("name", ""),
                "apply_url": j.get("absolute_url", ""),
                "posted_at": j.get("updated_at"),
            }
            for j in jobs
        ]
    except Exception as e:
        log.warning("greenhouse_fetch_error", company=company_slug, error=str(e))
        return []


async def fetch_lever_jobs(company_slug: str, client: httpx.AsyncClient) -> list[dict]:
    url = f"https://api.lever.co/v0/postings/{company_slug}?mode=json"
    try:
        r = await client.get(url, timeout=10)
        r.raise_for_status()
        jobs = r.json()
        return [
            {
                "external_id": j.get("id", ""),
                "source": "lever",
                "company_name": company_slug.replace("-", " ").title(),
                "title": j.get("text", ""),
                "description": j.get("descriptionPlain", ""),
                "location": j.get("categories", {}).get("location", ""),
                "apply_url": j.get("applyUrl", j.get("hostedUrl", "")),
                "posted_at": None,
            }
            for j in jobs
        ]
    except Exception as e:
        log.warning("lever_fetch_error", company=company_slug, error=str(e))
        return []


async def fetch_adzuna_jobs(query: str, country: str = "us") -> list[dict]:
    if not settings.ADZUNA_APP_ID or not settings.ADZUNA_APP_KEY:
        return []

    url = f"https://api.adzuna.com/v1/api/jobs/{country}/search/1"
    params = {
        "app_id": settings.ADZUNA_APP_ID,
        "app_key": settings.ADZUNA_APP_KEY,
        "results_per_page": 50,
        "what": query,
        "content-type": "application/json",
    }
    async with httpx.AsyncClient() as client:
        try:
            r = await client.get(url, params=params, timeout=15)
            r.raise_for_status()
            data = r.json()
            return [
                {
                    "external_id": str(j.get("id", "")),
                    "source": "adzuna",
                    "company_name": j.get("company", {}).get("display_name", ""),
                    "title": j.get("title", ""),
                    "description": j.get("description", ""),
                    "location": j.get("location", {}).get("display_name", ""),
                    "apply_url": j.get("redirect_url", ""),
                    "salary_min": j.get("salary_min"),
                    "salary_max": j.get("salary_max"),
                    "posted_at": j.get("created"),
                }
                for j in data.get("results", [])
            ]
        except Exception as e:
            log.warning("adzuna_fetch_error", error=str(e))
            return []


# ── Normalize helper ──────────────────────────────────────────────────────────

SKILL_KEYWORDS = [
    "Python", "JavaScript", "TypeScript", "Java", "Go", "Rust", "C++", "C#",
    "React", "Next.js", "Vue", "Angular", "Node.js", "FastAPI", "Django",
    "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch",
    "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform",
    "Machine Learning", "TensorFlow", "PyTorch", "SQL", "GraphQL",
    "REST", "CI/CD", "Git", "Linux", "Agile", "Scrum",
]

SENIORITY_MAP = {
    "intern": ["intern", "internship", "co-op", "coop", "student"],
    "junior": ["junior", "jr.", "entry", "graduate", "new grad", "associate"],
    "mid": ["mid", "intermediate", "engineer ii", "software engineer"],
    "senior": ["senior", "sr.", "staff", "principal", "lead"],
    "lead": ["lead", "manager", "director", "head of", "vp", "chief"],
}


def extract_skills_from_text(text: str) -> list[str]:
    text_lower = text.lower()
    return [s for s in SKILL_KEYWORDS if s.lower() in text_lower]


def detect_seniority(title: str, description: str = "") -> str:
    combined = (title + " " + description[:500]).lower()
    for level, keywords in SENIORITY_MAP.items():
        if any(kw in combined for kw in keywords):
            return level
    return "mid"


def detect_remote(description: str) -> str:
    desc_lower = description.lower()
    if any(k in desc_lower for k in ["fully remote", "100% remote", "work from anywhere", "remote-first"]):
        return "remote"
    elif any(k in desc_lower for k in ["hybrid", "flexible work", "partial remote"]):
        return "hybrid"
    return "onsite"


def normalize_job(raw: dict) -> dict:
    description = raw.get("description", "")
    title = raw.get("title", "")

    return {
        **raw,
        "required_skills": extract_skills_from_text(description + " " + title),
        "preferred_skills": [],
        "experience_level": detect_seniority(title, description),
        "remote_type": detect_remote(description),
        "job_type": "intern" if "intern" in title.lower() else "fulltime",
        "description_clean": description[:5000],
    }


# ── Celery tasks ──────────────────────────────────────────────────────────────

@celery_app.task(name="ingest_greenhouse")
def ingest_greenhouse():
    import asyncio

    async def _run():
        async with httpx.AsyncClient() as client:
            all_jobs = []
            for slug in GREENHOUSE_COMPANIES:
                jobs = await fetch_greenhouse_jobs(slug, client)
                all_jobs.extend(jobs)
            return all_jobs

    jobs = asyncio.get_event_loop().run_until_complete(_run())
    normalized = [normalize_job(j) for j in jobs]
    log.info("greenhouse_ingested", count=len(normalized))
    # TODO: upsert to DB via sync session
    return len(normalized)


@celery_app.task(name="ingest_lever")
def ingest_lever():
    import asyncio

    async def _run():
        async with httpx.AsyncClient() as client:
            all_jobs = []
            for slug in LEVER_COMPANIES:
                jobs = await fetch_lever_jobs(slug, client)
                all_jobs.extend(jobs)
            return all_jobs

    jobs = asyncio.get_event_loop().run_until_complete(_run())
    normalized = [normalize_job(j) for j in jobs]
    log.info("lever_ingested", count=len(normalized))
    return len(normalized)


@celery_app.task(name="ingest_adzuna")
def ingest_adzuna(query: str = "software engineer"):
    import asyncio
    jobs = asyncio.get_event_loop().run_until_complete(fetch_adzuna_jobs(query))
    normalized = [normalize_job(j) for j in jobs]
    log.info("adzuna_ingested", count=len(normalized))
    return len(normalized)
