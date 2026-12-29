# ==============================================================================
# Single-container corpus workbench (FastAPI + NLTK + spaCy + mmap GloVe)
# All language data is baked in at build time; nothing is downloaded at runtime.
# ==============================================================================
FROM python:3.12-slim-bookworm AS vectors
WORKDIR /build
RUN pip install --no-cache-dir "numpy>=1.26,<3"
COPY scripts ./scripts
RUN python scripts/fetch_models.py vectors

FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    NLTK_DATA=/usr/local/share/nltk_data \
    OPENBLAS_NUM_THREADS=1 \
    OMP_NUM_THREADS=1

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY scripts ./scripts
RUN mkdir -p "$NLTK_DATA" && python scripts/fetch_models.py nltk

COPY --from=vectors /build/assets/vectors ./assets/vectors
COPY assets/pos_tags.json ./assets/pos_tags.json
COPY src ./src
COPY webapp ./webapp

RUN useradd --create-home --shell /usr/sbin/nologin appuser
USER appuser

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/api/health')" || exit 1

CMD ["uvicorn", "webapp.app:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "1"]
