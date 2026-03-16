"""
AI Generation Service — all via OpenAI.
Cover letters, outreach, LinkedIn analysis, JD analysis, LaTeX resume.
"""
import re
import json
from openai import AsyncOpenAI
import structlog
from jinja2 import Environment

log = structlog.get_logger()


# ── Shared helper ─────────────────────────────────────────────────────────────

async def _chat(
    client: AsyncOpenAI,
    system: str,
    user: str,
    model: str = "gpt-4o-mini",
    json_mode: bool = False,
    temperature: float = 0.7,
) -> str:
    kwargs = dict(
        model=model,
        temperature=temperature,
        messages=[
            {"role": "system", "content": system},
            {"role": "user",   "content": user},
        ],
    )
    if json_mode:
        kwargs["response_format"] = {"type": "json_object"}

    response = await client.chat.completions.create(**kwargs)
    return response.choices[0].message.content or ""


def _parse_json(raw: str) -> dict | list:
    raw = re.sub(r"^```(?:json)?\s*", "", raw.strip())
    raw = re.sub(r"\s*```$", "", raw)
    return json.loads(raw)


# ── Cover Letter ──────────────────────────────────────────────────────────────

async def generate_cover_letter(
    candidate: dict,
    job: dict,
    client: AsyncOpenAI,
    tone: str = "professional",
) -> str:
    name     = candidate.get("full_name", "Candidate")
    skills   = ", ".join(candidate.get("skills", [])[:10])
    summary  = candidate.get("summary", "")
    matched  = ", ".join(job.get("matched_skills", [])[:8])
    jd       = job.get("description", "")[:2000]
    title    = job.get("title", "")
    company  = job.get("company_name", "the company")

    system = "You are an expert career coach who writes compelling, personalized cover letters."
    user = f"""Write a cover letter for {name} applying to {title} at {company}.

Candidate:
- Skills: {skills}
- Summary: {summary}
- Skills matching this role: {matched}

Job description:
{jd}

Tone: {tone}

Rules:
- Max 3 paragraphs, max 300 words
- Strong hook in opening (no "I am writing to express my interest")
- 2–3 specific, relevant achievements in the middle paragraph
- Clear call-to-action closing
- Feel genuinely tailored, not templated

Return only the cover letter text."""

    return await _chat(client, system, user, model="gpt-4o", temperature=0.6)


# ── Recruiter Outreach ────────────────────────────────────────────────────────

async def generate_outreach_message(
    candidate: dict,
    job: dict,
    recruiter_name: str | None,
    client: AsyncOpenAI,
) -> str:
    name     = candidate.get("full_name", "")
    skills   = ", ".join(candidate.get("skills", [])[:6])
    title    = job.get("title", "")
    company  = job.get("company_name", "the company")
    greeting = f"Hi {recruiter_name}," if recruiter_name else "Hi,"

    system = "You write short, genuine LinkedIn outreach messages for job seekers."
    user = f"""Write a LinkedIn cold outreach message from {name} to a recruiter at {company} about the {title} role.

Skills: {skills}
Opening: {greeting}

Rules:
- Under 100 words
- Mention one specific reason they want to work at {company}
- Name one relevant skill or achievement
- End with a soft ask (a quick call or chat)
- Conversational, not salesy
- No bullet points

Return only the message."""

    return await _chat(client, system, user, model="gpt-4o-mini", temperature=0.7)


# ── LinkedIn Profile Analyzer ─────────────────────────────────────────────────

async def analyze_linkedin_profile(linkedin_text: str, client: AsyncOpenAI) -> dict:
    system = "You are a LinkedIn optimization expert. Return only valid JSON."
    user = f"""Analyze this LinkedIn profile and return a JSON report.

Profile:
{linkedin_text[:4000]}

Return this exact JSON schema:
{{
  "overall_score": 0-100,
  "headline_score": 0-100,
  "completeness_score": 0-100,
  "keyword_score": 0-100,
  "credibility_score": 0-100,
  "issues": [
    {{"category": "string", "severity": "high|medium|low", "description": "string", "suggestion": "string"}}
  ],
  "rewritten_headline": "string",
  "summary_improvements": ["string"],
  "missing_sections": ["string"],
  "top_keywords_to_add": ["string"]
}}

Evaluate:
- headline_score: specific, keyword-rich, value-driven?
- completeness_score: about, experience, education, skills, featured all filled?
- keyword_score: recruiter-searched terms for apparent target role?
- credibility_score: recommendations, featured projects, quantified achievements?"""

    raw = await _chat(client, system, user, model="gpt-4o", json_mode=True, temperature=0.2)
    try:
        return _parse_json(raw)
    except Exception:
        return {"error": "Failed to parse", "raw": raw[:300]}


# ── Job Description Analyzer ──────────────────────────────────────────────────

async def analyze_job_description(
    job_text: str,
    candidate_skills: list[str],
    client: AsyncOpenAI,
) -> dict:
    skills_str = ", ".join(candidate_skills[:30])
    system = "You are a career coach who analyzes job postings. Return only valid JSON."
    user = f"""Analyze this job description and compare it to the candidate's skills.

Job Description:
{job_text[:3000]}

Candidate Skills: {skills_str}

Return this exact JSON:
{{
  "match_score": 0-100,
  "seniority_level": "intern|junior|mid|senior|lead",
  "job_type": "fulltime|parttime|contract|intern",
  "remote_type": "remote|hybrid|onsite",
  "required_skills": ["string"],
  "preferred_skills": ["string"],
  "ats_keywords": ["string"],
  "matched_skills": ["string"],
  "missing_skills": ["string"],
  "strengths": ["string"],
  "weaknesses": ["string"],
  "salary_range": "string or null",
  "key_responsibilities": ["string"],
  "culture_signals": ["string"]
}}"""

    raw = await _chat(client, system, user, model="gpt-4o", json_mode=True, temperature=0.2)
    try:
        return _parse_json(raw)
    except Exception:
        return {"error": "Failed to parse", "raw": raw[:300]}


# ── Skill Gap Learning Paths ──────────────────────────────────────────────────

async def generate_learning_paths(skills: list[str], client: AsyncOpenAI) -> list[dict]:
    if not skills:
        return []

    system = "You are a career development expert. Return only valid JSON."
    user = f"""For each of these skills, suggest a concise learning path.

Skills: {', '.join(skills)}

Return JSON array:
[{{
  "skill": "string",
  "estimated_time": "string",
  "resources": ["string"],
  "why_important": "string"
}}]"""

    raw = await _chat(client, system, user, model="gpt-4o-mini", json_mode=True, temperature=0.3)
    try:
        data = _parse_json(raw)
        return data if isinstance(data, list) else data.get("skills", data.get("paths", []))
    except Exception:
        return []


# ── LaTeX Resume Generator ────────────────────────────────────────────────────

JAKE_TEMPLATE = r"""
\documentclass[letterpaper,11pt]{article}
\usepackage{latexsym}
\usepackage[empty]{fullpage}
\usepackage{titlesec}
\usepackage{marvosym}
\usepackage[usenames,dvipsnames]{color}
\usepackage{verbatim}
\usepackage{enumitem}
\usepackage[hidelinks]{hyperref}
\usepackage{fancyhdr}
\usepackage[english]{babel}
\usepackage{tabularx}
\input{glyphtounicode}

\pagestyle{fancy}\fancyhf{}\fancyfoot{}
\renewcommand{\headrulewidth}{0pt}
\renewcommand{\footrulewidth}{0pt}
\addtolength{\oddsidemargin}{-0.5in}
\addtolength{\evensidemargin}{-0.5in}
\addtolength{\textwidth}{1in}
\addtolength{\topmargin}{-.5in}
\addtolength{\textheight}{1.0in}
\urlstyle{same}\raggedbottom\raggedright\setlength{\tabcolsep}{0in}
\titleformat{\section}{\vspace{-4pt}\scshape\raggedright\large}{}{0em}{}[\color{black}\titlerule\vspace{-5pt}]
\pdfgentounicode=1

\newcommand{\resumeItem}[1]{\item\small{#1\vspace{-2pt}}}
\newcommand{\resumeSubheading}[4]{
  \vspace{-2pt}\item
    \begin{tabular*}{0.97\textwidth}[t]{l@{\extracolsep{\fill}}r}
      \textbf{#1} & #2 \\
      \textit{\small#3} & \textit{\small #4} \\
    \end{tabular*}\vspace{-7pt}}
\newcommand{\resumeProjectHeading}[2]{
    \item\begin{tabular*}{0.97\textwidth}{l@{\extracolsep{\fill}}r}
      \small#1 & #2 \\\end{tabular*}\vspace{-7pt}}
\newcommand{\resumeSubHeadingListStart}{\begin{itemize}[leftmargin=0.15in, label={}]}
\newcommand{\resumeSubHeadingListEnd}{\end{itemize}}
\newcommand{\resumeItemListStart}{\begin{itemize}}
\newcommand{\resumeItemListEnd}{\end{itemize}\vspace{-5pt}}

\begin{document}

\begin{center}
    \textbf{\Huge \scshape {{ name }}} \\ \vspace{1pt}
    \small {{ phone }} $|$
    \href{mailto:{{ email }}}{\underline{{ '{' }}{{ email }}{{ '}' }}}
    {% if linkedin %} $|$ \href{{ '{' }}{{ linkedin }}{{ '}' }}{\underline{LinkedIn}}{% endif %}
    {% if github %} $|$ \href{{ '{' }}{{ github }}{{ '}' }}{\underline{GitHub}}{% endif %}
    {% if location %} $|$ {{ location }}{% endif %}
\end{center}

{% if education %}
\section{Education}
  \resumeSubHeadingListStart
  {% for edu in education %}
    \resumeSubheading
      {{ '{' }}{{ edu.institution }}{{ '}' }}{{ '{' }}{{ edu.location or '' }}{{ '}' }}
      {{ '{' }}{{ edu.degree }}{% if edu.field %} in {{ edu.field }}{% endif %}{{ '}' }}
      {{ '{' }}{{ edu.start_year or '' }} -- {{ edu.end_year or 'Present' }}{{ '}' }}
    {% if edu.gpa %}\resumeItemListStart\resumeItem{GPA: {{ edu.gpa }}}\resumeItemListEnd{% endif %}
  {% endfor %}
  \resumeSubHeadingListEnd
{% endif %}

{% if experience %}
\section{Experience}
  \resumeSubHeadingListStart
  {% for exp in experience %}
    \resumeSubheading
      {{ '{' }}{{ exp.title }}{{ '}' }}{{ '{' }}{{ exp.start }} -- {{ exp.end or 'Present' }}{{ '}' }}
      {{ '{' }}{{ exp.company }}{{ '}' }}{{ '{' }}{{ exp.location or '' }}{{ '}' }}
      {% if exp.bullets %}
      \resumeItemListStart
        {% for b in exp.bullets %}\resumeItem{{ '{' }}{{ b }}{{ '}' }}{% endfor %}
      \resumeItemListEnd
      {% endif %}
  {% endfor %}
  \resumeSubHeadingListEnd
{% endif %}

{% if projects %}
\section{Projects}
  \resumeSubHeadingListStart
  {% for proj in projects %}
    \resumeProjectHeading
      {\textbf{{ '{' }}{{ proj.title }}{{ '}' }} $|$ \emph{{ '{' }}{{ proj.tech | join(', ') }}{{ '}' }}}{}
      {% if proj.description %}
      \resumeItemListStart\resumeItem{{ '{' }}{{ proj.description }}{{ '}' }}\resumeItemListEnd
      {% endif %}
  {% endfor %}
  \resumeSubHeadingListEnd
{% endif %}

\section{Technical Skills}
 \begin{itemize}[leftmargin=0.15in, label={}]
    \small{\item{\textbf{Skills}: {{ skills | join(', ') }}}}
 \end{itemize}

\end{document}
"""


def _escape_latex(text: str) -> str:
    for char, repl in [
        ("\\", r"\textbackslash{}"), ("&", r"\&"), ("%", r"\%"),
        ("$", r"\$"), ("#", r"\#"), ("_", r"\_"),
        ("{", r"\{"), ("}", r"\}"), ("~", r"\textasciitilde{}"),
        ("^", r"\textasciicircum{}"),
    ]:
        text = text.replace(char, repl)
    return text


def _escape_obj(obj):
    if isinstance(obj, str):  return _escape_latex(obj)
    if isinstance(obj, list): return [_escape_obj(i) for i in obj]
    if isinstance(obj, dict): return {k: _escape_obj(v) for k, v in obj.items()}
    return obj


def generate_latex_resume(profile: dict, template: str = "jake") -> str:
    env = Environment(autoescape=False)
    tmpl = env.from_string(JAKE_TEMPLATE)
    p = _escape_obj(profile)
    return tmpl.render(
        name=p.get("name", ""),
        email=p.get("email", ""),
        phone=p.get("phone", ""),
        location=p.get("location", ""),
        linkedin=p.get("linkedin_url", ""),
        github=p.get("github_url", ""),
        skills=p.get("skills", [])[:20],
        experience=p.get("experience", []),
        education=p.get("education", []),
        projects=p.get("projects", []),
    )
