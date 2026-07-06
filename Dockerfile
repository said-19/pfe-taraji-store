FROM python:3.12-slim-bookworm

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
  && (pip install --no-cache-dir "torch==2.5.1" \
        --index-url https://download.pytorch.org/whl/cpu \
      || pip install --no-cache-dir "torch==2.5.1") \
  && pip install --no-cache-dir -r requirements.txt

COPY . .

ENV FLASK_PORT=5001
ENV PYTHONUNBUFFERED=1
ENV MONGODB_URI=mongodb://taraji-mongo:27017/taraji-store
ENV OLLAMA_BASE_URL=http://host.docker.internal:11434

EXPOSE 5001

CMD ["gunicorn", "--bind", "0.0.0.0:5001", "--workers", "1", "--threads", "4", "--timeout", "120", "run:app"]
