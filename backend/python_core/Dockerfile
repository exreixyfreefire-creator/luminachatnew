FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/python_core/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/python_core ./python_core
EXPOSE 8000
CMD ["uvicorn", "main:app", "--app-dir", "/app/python_core", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
