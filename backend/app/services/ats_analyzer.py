"""
ATS Resume Analyzer — all AI via OpenAI.
Scores resumes across 5 dimensions and rewrites weak bullets.
"""
import re
import json
import structlog
from dataclasses import dataclass, field
from openai import AsyncOpenAI

log = structlog.get_logger()

ATS_KEYWORDS = [
    "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", "Go", "Rust",
    "React", "Next.js", "Vue", "Angular", "Node.js", "FastAPI", "Django", "Flask",
    "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch",
    "Docker", "Kubernetes", "AWS", "GCP", "Azure", "CI/CD", "Git", "GitHub",
    "REST", "GraphQL", "Microservices", "Linux", "Terraform", "Jenkins",
    "Machine Learning", "TensorFlow", "PyTorch", "scikit-learn", "SQL",
    "Agile", "Scrum", "System Design", "API", "Unit Tests",
]

VAGUE_VERBS = [
    "helped", "assisted", "worked on", "participated", "involved in",
    "was responsible for", "contributed to", "supported", "did", "handled",
]

STRONG_VERBS = [
    "built", "developed", "designed", "implemented", "optimized", "reduced",
    "increased", "led", "launched", "shipped", "automated", "architected",
    "migrated", "improved", "delivered", "drove", "scaled", "created",
]

ATS_RED_FLAGS = [r"\|", r"<[^>]+>", r"\[.*?\]\(.*?\)"]


# ── Scorers ───────────────────────────────────────────────────────────────────

def _keyword_score(text: str, candidate_skills: list[str]) -> tuple[int, list[str]]:
    text_lower = text.lower()
    missing = [k for k in ATS_KEYWORDS if k.lower() not in text_lower]
    present = len(ATS_KEYWORDS) - len(missing)
    score = min(100, int((present / max(len(ATS_KEYWORDS), 1)) * 130))
    if candidate_skills:
        hits = sum(1 for s in candidate_skills if s.lower() in text_lower)
        score = min(100, score + hits)
    return score, missing[:15]


def _format_score(text: str) -> tuple[int, list[str]]:
    issues, deductions = [], 0
    for pat in ATS_RED_FLAGS:
        if re.search(pat, text):
            issues.append(f"Potential ATS formatting issue detected: '{pat}'")
            deductions += 10
    sections = ["experience", "education", "skills", "projects"]
    if sum(1 for s in sections if s in text.lower()) < 3:
        issues.append("Missing standard section headers (Experience, Education, Skills)")
        deductions += 15
    return max(0, 100 - deductions), issues


def _achievement_score(text: str) -> tuple[int, list[str]]:
    metrics = re.findall(
        r"\d+[\.,]?\d*\s*(%|percent|x|X|\$|million|thousand|k\b|hours|days|users|ms)",
        text, re.IGNORECASE
    )
    vague = sum(text.lower().count(v) for v in VAGUE_VERBS)
    strong = sum(text.lower().count(v) for v in STRONG_VERBS)
    issues, score = [], 50
    if len(metrics) >= 5:   score += 30
    elif len(metrics) >= 2: score += 15
    else: issues.append("Few quantified achievements — add metrics (%, $, time saved, users)")
    if strong > vague: score += 20
    else: issues.append(f"Weak action verbs ({vague} vague vs {strong} strong)")
    return min(100, score), issues


def _clarity_score(text: str) -> tuple[int, list[str]]:
    bullets = re.findall(r"[•·\-\*]\s+(.+)", text)
    if not bullets:
        return 40, ["No bullet points found — use bullets for experience sections"]
    issues, score = [], 80
    long_b  = [b for b in bullets if len(b.split()) > 30]
    short_b = [b for b in bullets if len(b.split()) < 5]
    if long_b:  score -= len(long_b) * 5;  issues.append(f"{len(long_b)} bullet(s) too long (>30 words)")
    if short_b: score -= len(short_b) * 3; issues.append(f"{len(short_b)} bullet(s) too short (<5 words)")
    return max(0, min(100, score)), issues


def _readability_score(text: str) -> tuple[int, list[str]]:
    issues, score = [], 100
    words = text.split()
    if len(words) < 200: issues.append("Resume too short — expand experience/projects"); score -= 20
    if len(words) > 1200: issues.append("Resume may be too long — aim for 1–2 pages"); score -= 10
    if not re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text):
        issues.append("No email address detected"); score -= 20
    return max(0, score), issues


def find_weak_bullets(text: str) -> list[str]:
    bullets = re.findall(r"[•·\-\*]\s+(.+)", text)
    return [
        b.strip() for b in bullets
        if (any(v in b.lower() for v in VAGUE_VERBS) or
            (not re.search(r"\d+", b) and not any(b.lower().startswith(v) for v in STRONG_VERBS)))
    ][:6]


# ── LLM bullet rewriter (OpenAI) ──────────────────────────────────────────────

async def rewrite_bullets(bullets: list[str], client: AsyncOpenAI) -> list[dict]:
    if not bullets:
        return []

    prompt = (
        "Rewrite these resume bullet points to be stronger, quantified, and ATS-optimized.\n"
        "For each: use a strong action verb, add plausible metrics, keep under 20 words.\n\n"
        "Bullets:\n" + "\n".join(f"- {b}" for b in bullets) +
        '\n\nReturn JSON array only: [{"original": "...", "improved": "..."}]'
    )

    response = await client.chat.completions.create(
        model="gpt-4o-mini",
        temperature=0.3,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": "You are a professional resume writer. Return only valid JSON."},
            {"role": "user",   "content": prompt},
        ],
    )
    raw = response.choices[0].message.content or "{}"
    try:
        data = json.loads(raw)
        # Handle both {"bullets": [...]} and direct [...]
        if isinstance(data, list):
            return data
        return data.get("bullets", data.get("rewrites", []))
    except json.JSONDecodeError:
        return [{"original": b, "improved": b} for b in bullets]


# ── Report dataclass ──────────────────────────────────────────────────────────

@dataclass
class ATSReport:
    overall_score: int
    keyword_score: int
    format_score: int
    achievement_score: int
    clarity_score: int
    readability_score: int
    missing_keywords: list[str] = field(default_factory=list)
    formatting_issues: list[str] = field(default_factory=list)
    achievement_issues: list[str] = field(default_factory=list)
    clarity_issues: list[str] = field(default_factory=list)
    readability_issues: list[str] = field(default_factory=list)
    weak_bullets: list[str] = field(default_factory=list)
    suggested_bullets: list[dict] = field(default_factory=list)


# ── Main ──────────────────────────────────────────────────────────────────────

async def analyze_resume(
    resume_text: str,
    candidate_skills: list[str],
    client: AsyncOpenAI,
) -> ATSReport:
    log.info("ats_analyze_start")

    kw_score,  missing_kw  = _keyword_score(resume_text, candidate_skills)
    fmt_score, fmt_issues  = _format_score(resume_text)
    ach_score, ach_issues  = _achievement_score(resume_text)
    clr_score, clr_issues  = _clarity_score(resume_text)
    rdbl_score,rdbl_issues = _readability_score(resume_text)

    overall = int(
        kw_score   * 0.30 +
        fmt_score  * 0.20 +
        ach_score  * 0.25 +
        clr_score  * 0.15 +
        rdbl_score * 0.10
    )

    weak = find_weak_bullets(resume_text)
    rewrites = await rewrite_bullets(weak, client)

    log.info("ats_analyze_done", overall=overall)
    return ATSReport(
        overall_score=overall,
        keyword_score=kw_score,
        format_score=fmt_score,
        achievement_score=ach_score,
        clarity_score=clr_score,
        readability_score=rdbl_score,
        missing_keywords=missing_kw,
        formatting_issues=fmt_issues,
        achievement_issues=ach_issues,
        clarity_issues=clr_issues,
        readability_issues=rdbl_issues,
        weak_bullets=weak,
        suggested_bullets=rewrites,
    )
