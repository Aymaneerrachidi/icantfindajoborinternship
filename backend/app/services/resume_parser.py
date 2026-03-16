"""
Resume parsing pipeline.
Steps: extract text → clean → OpenAI structured parse → return dict
"""
import io
import re
import json
import structlog
from openai import AsyncOpenAI

log = structlog.get_logger()


# ── Text Extraction ───────────────────────────────────────────────────────────

def extract_text_from_pdf(file_bytes: bytes) -> str:
    import fitz  # PyMuPDF
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    return "\n".join(page.get_text() for page in doc)


def extract_text_from_docx(file_bytes: bytes) -> str:
    from docx import Document
    doc = Document(io.BytesIO(file_bytes))
    return "\n".join(p.text for p in doc.paragraphs if p.text.strip())


def extract_text(file_bytes: bytes, file_type: str) -> str:
    ft = file_type.lower().strip(".")
    if ft == "pdf":
        return extract_text_from_pdf(file_bytes)
    elif ft in ("docx", "doc"):
        return extract_text_from_docx(file_bytes)
    elif ft == "txt":
        return file_bytes.decode("utf-8", errors="replace")
    raise ValueError(f"Unsupported file type: {file_type}")


# ── Text Cleaning ─────────────────────────────────────────────────────────────

def clean_text(raw: str) -> str:
    text = re.sub(r"\r\n", "\n", raw)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"Page \d+ of \d+", "", text, flags=re.IGNORECASE)
    return text.strip()


# ── LLM Parsing via OpenAI ────────────────────────────────────────────────────

SYSTEM_PROMPT = """You are an expert resume parser. Extract structured data from the resume text.

Return ONLY valid JSON — no markdown, no explanation:
{
  "name": "string or null",
  "email": "string or null",
  "phone": "string or null",
  "location": "string or null",
  "linkedin_url": "string or null",
  "github_url": "string or null",
  "portfolio_url": "string or null",
  "summary": "string or null",
  "experience_years": "number or null",
  "skills": ["string"],
  "experience": [
    {
      "company": "string",
      "title": "string",
      "start": "YYYY-MM or YYYY or null",
      "end": "YYYY-MM or YYYY or null",
      "is_current": false,
      "location": "string or null",
      "bullets": ["string"]
    }
  ],
  "education": [
    {
      "institution": "string",
      "degree": "string or null",
      "field": "string or null",
      "gpa": "number or null",
      "start_year": "number or null",
      "end_year": "number or null",
      "is_current": false
    }
  ],
  "projects": [
    {
      "title": "string",
      "description": "string or null",
      "url": "string or null",
      "tech": ["string"]
    }
  ],
  "certifications": [
    {
      "name": "string",
      "issuer": "string or null",
      "date": "YYYY-MM or YYYY or null"
    }
  ],
  "achievements": ["string"]
}

Rules:
- Never hallucinate data not in the resume.
- Missing fields → null or empty array.
- Normalize skill names (e.g. "JS" → "JavaScript", "k8s" → "Kubernetes").
- Dates in YYYY-MM format when possible.
- Estimate experience_years from work history if not stated."""


async def parse_resume_with_llm(text: str, client: AsyncOpenAI) -> dict:
    response = await client.chat.completions.create(
        model="gpt-4o-mini",
        temperature=0,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user",   "content": f"Parse this resume:\n\n{text[:12000]}"},
        ],
    )
    raw = response.choices[0].message.content or "{}"
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        log.error("resume_parse_json_error", error=str(e), snippet=raw[:200])
        raise ValueError(f"LLM returned invalid JSON: {e}")


# ── Main Entry Point ──────────────────────────────────────────────────────────

async def parse_resume(file_bytes: bytes, file_type: str, client: AsyncOpenAI) -> dict:
    log.info("resume_parse_start", file_type=file_type, size=len(file_bytes))
    raw_text = extract_text(file_bytes, file_type)
    clean = clean_text(raw_text)
    parsed = await parse_resume_with_llm(clean, client)
    parsed["_raw_text"] = clean
    log.info("resume_parse_done", skills=len(parsed.get("skills", [])))
    return parsed
