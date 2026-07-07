# Image runtime Flask IA — build multi-étapes pour limiter l'espace disque sur le runner CI
FROM python:3.12-slim-bookworm AS builder

WORKDIR /build

ENV PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PYTHONDONTWRITEBYTECODE=1

COPY requirements-docker.txt .

RUN pip install --no-cache-dir --upgrade pip \
  && (pip install --no-cache-dir "torch==2.5.1" \
        --index-url https://download.pytorch.org/whl/cpu \
      || pip install --no-cache-dir "torch==2.5.1") \
  && pip install --no-cache-dir -r requirements-docker.txt \
  && find /usr/local/lib/python3.12/site-packages -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true \
  && find /usr/local/lib/python3.12/site-packages -type d -name tests -exec rm -rf {} + 2>/dev/null || true \
  && rm -rf /root/.cache /tmp/*

FROM python:3.12-slim-bookworm

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    FLASK_PORT=5001 \
    MONGODB_URI=mongodb://taraji-mongo:27017/taraji-store \
    OLLAMA_BASE_URL=http://host.docker.internal:11434 \
    HF_HOME=/app/.cache/huggingface \
    TRANSFORMERS_CACHE=/app/.cache/huggingface

COPY --from=builder /usr/local/lib/python3.12/site-packages /usr/local/lib/python3.12/site-packages
COPY --from=builder /usr/local/bin /usr/local/bin

COPY app/ ./app/
COPY run.py .

EXPOSE 5001

CMD ["gunicorn", "--bind", "0.0.0.0:5001", "--workers", "1", "--threads", "4", "--timeout", "120", "run:app"]
