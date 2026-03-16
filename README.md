# Career Copilot AI

AI-powered career platform — resume optimization, job matching, and intelligent opportunity discovery.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15, React 19, Tailwind CSS |
| Backend | Python, FastAPI, SQLAlchemy (async) |
| Database | PostgreSQL |
| Vector DB | Qdrant |
| Queue | Celery + Redis |
| AI | Claude API (Anthropic) + OpenAI Embeddings |
| Extension | Chrome Manifest V3 |

## Quick Start

```bash
# Clone and enter
cd career-copilot

# Run setup script
chmod +x scripts/setup.sh
./scripts/setup.sh
```

Then open:
- **Frontend**: http://localhost:3000
- **API Docs**: http://localhost:8000/docs
- **Qdrant**: http://localhost:6333/dashboard

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in:

```env
ANTHROPIC_API_KEY=sk-ant-...   # Required for AI features
OPENAI_API_KEY=sk-...          # Required for embeddings + matching
ADZUNA_APP_ID=...              # Optional: job ingestion
ADZUNA_APP_KEY=...
```

## Browser Extension

1. Open `chrome://extensions` in Chrome
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `extension/` folder

## Project Structure

```
career-copilot/
├── backend/           # FastAPI API
│   ├── app/
│   │   ├── api/       # Routes
│   │   ├── core/      # Config, auth, DB
│   │   ├── models/    # SQLAlchemy models
│   │   ├── schemas/   # Pydantic schemas
│   │   ├── services/  # AI pipelines
│   │   └── tasks/     # Celery workers
│   └── alembic/       # DB migrations
├── frontend/          # Next.js app
│   └── src/app/
│       ├── dashboard/ # Core UI pages
│       └── (auth)/    # Login/register
├── extension/         # Chrome extension
│   ├── background/    # Service worker
│   ├── content/       # LinkedIn + Indeed scripts
│   └── popup/         # Extension UI
└── docker-compose.yml
```

## API Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/api/v1/auth/register` | Create account |
| POST | `/api/v1/auth/login` | Sign in |
| POST | `/api/v1/resume/upload` | Upload resume |
| GET  | `/api/v1/resume/{id}/ats` | ATS analysis |
| POST | `/api/v1/resume/generate` | Generate LaTeX resume |
| POST | `/api/v1/resume/analyze/linkedin` | LinkedIn analyzer |
| POST | `/api/v1/resume/analyze/job-description` | JD analyzer |
| GET  | `/api/v1/jobs/feed` | Matched job feed |
| GET  | `/api/v1/jobs/internships` | Internship listings |
| GET  | `/api/v1/jobs/skill-gap` | Skill gap report |
| POST | `/api/v1/jobs/cover-letter` | Generate cover letter |
| POST | `/api/v1/jobs/outreach` | Generate outreach message |
| POST | `/api/v1/jobs/alerts` | Create job alert |
