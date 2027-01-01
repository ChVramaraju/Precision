# Precision FastAPI production container image (Python 3.13 + frozen uv lockfile).
# Build context: apps/api
FROM python:3.13-slim AS builder

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY --from=ghcr.io/astral-sh/uv:0.6.14 /uv /usr/local/bin/uv

COPY pyproject.toml uv.lock README.md ./
RUN uv sync --frozen --no-dev --no-install-project

COPY app ./app
COPY alembic.ini ./
RUN uv sync --frozen --no-dev

FROM python:3.13-slim AS runtime

ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    API_HOST=0.0.0.0 \
    API_PORT=8000 \
    APP_ENV=production

# Security updates + create unprivileged runtime user
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 precision \
    && useradd --system --uid 10001 --gid precision --home /app --shell /usr/sbin/nologin precision

WORKDIR /app

COPY --from=builder --chown=precision:precision /app/.venv /app/.venv
COPY --from=builder --chown=precision:precision /app/app /app/app
COPY --from=builder --chown=precision:precision /app/alembic.ini /app/alembic.ini

USER precision

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -fsS "http://127.0.0.1:${PORT:-${API_PORT:-8000}}/health/live" || exit 1

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-${API_PORT:-8000}} --proxy-headers --forwarded-allow-ips='*'"]
