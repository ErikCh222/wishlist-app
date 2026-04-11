FROM python:3.12-slim

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Set work directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Install python dependencies
COPY requirements.txt /app/
RUN pip install --upgrade pip && pip install -r requirements.txt

# Copy project
COPY . /app/

# Expose port (gunicorn usually runs on 8000)
EXPOSE 8000

# Collect static files
# Note: In production you might want an entrypoint script to run migrations and collectstatic.
# RUN python manage.py collectstatic --noinput

# Start gunicorn with memory-optimized settings for OCI free tier
CMD ["gunicorn", "wishlist_project.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "1", "--threads", "2", "--max-requests", "1000", "--max-requests-jitter", "50"]
