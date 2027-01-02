FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Create dedicated non-root user and group
RUN groupadd --system --gid 1001 appgroup \
    && useradd --system --uid 1001 --gid appgroup --create-home appuser

# Install Python dependencies without caching wheels
COPY requirements.txt /app/
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# Copy application source and ensure /app + /app/staticfiles are owned by appuser
COPY --chown=appuser:appgroup . /app/
RUN mkdir -p /app/staticfiles && chown -R appuser:appgroup /app

USER appuser

# Collect static assets at build time using transient placeholder env vars (never baked into image ENV)
RUN DJANGO_SECRET_KEY="build-placeholder-not-for-runtime" \
    MCP_INTERNAL_SECRET="build-placeholder-not-for-runtime" \
    DB_HOST="localhost" \
    DB_PORT="5432" \
    DB_NAME="build_placeholder" \
    DB_USER="build_placeholder" \
    DB_PASSWORD="build_placeholder" \
    ALLOWED_HOSTS="localhost,127.0.0.1" \
    python manage.py collectstatic --noinput

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; req = urllib.request.Request('http://127.0.0.1:8000/api/health/', headers={'X-Forwarded-Proto': 'https', 'Host': 'localhost'}); urllib.request.urlopen(req, timeout=4)" || exit 1

CMD ["gunicorn", "wishlist_project.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "1", "--threads", "2", "--timeout", "60", "--max-requests", "1000", "--max-requests-jitter", "50"]
