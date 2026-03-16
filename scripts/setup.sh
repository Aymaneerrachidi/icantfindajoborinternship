#!/usr/bin/env bash
# Career Copilot AI — Local dev setup
set -e

echo "🚀 Setting up Career Copilot AI..."

# Copy env files if not present
if [ ! -f backend/.env ]; then
  cp backend/.env.example backend/.env
  echo "  ✓ Created backend/.env — add your API keys!"
fi

if [ ! -f frontend/.env.local ]; then
  cp frontend/.env.local.example frontend/.env.local
  echo "  ✓ Created frontend/.env.local"
fi

# Start infrastructure only first
echo ""
echo "Starting infrastructure services..."
docker compose up -d postgres redis qdrant

echo "Waiting for PostgreSQL to be ready..."
until docker compose exec postgres pg_isready -U postgres > /dev/null 2>&1; do
  sleep 1
done

echo ""
echo "Running database migrations..."
docker compose run --rm backend alembic upgrade head

echo ""
echo "Starting all services..."
docker compose up -d

echo ""
echo "✅ Career Copilot AI is running!"
echo ""
echo "  Frontend:  http://localhost:3000"
echo "  API:       http://localhost:8000"
echo "  API Docs:  http://localhost:8000/docs"
echo "  Qdrant:    http://localhost:6333/dashboard"
echo ""
echo "Next steps:"
echo "  1. Add ANTHROPIC_API_KEY to backend/.env"
echo "  2. Add OPENAI_API_KEY to backend/.env"
echo "  3. Register at http://localhost:3000/register"
echo "  4. Upload your resume on the dashboard"
echo "  5. Load extension/manifest.json in Chrome (chrome://extensions → Load unpacked)"
