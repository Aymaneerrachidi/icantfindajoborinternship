FROM python:3.12-slim

WORKDIR /app

# System deps for PyMuPDF, psycopg2, pdfplumber
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ libpq-dev libmupdf-dev curl libxml2-dev libxslt-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --timeout 300 -r requirements.txt

COPY . .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
