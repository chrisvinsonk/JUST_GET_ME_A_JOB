FROM python:3.12-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Node.js for running subsystems
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY app/ ./app/
COPY ../subsystems/ ./subsystems/

# Install Playwright Chromium (for PDF generation)
RUN python -m playwright install chromium --with-deps || true

# Create data and artifact directories
RUN mkdir -p /app/data /app/data/artifacts

# Port is configurable via PORT environment variable (default 8000)
ARG PORT=8000
ENV PORT=${PORT}
EXPOSE ${PORT}

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "${PORT}"]
