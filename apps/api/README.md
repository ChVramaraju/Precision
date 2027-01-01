# Precision API

Backend application workspace for **Precision** (`ramaraju/backend`), aligned with [ADR-008](../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Implementation Status (Milestone 1 — Backend Foundation)

| Subsystem | Status | Owner | Notes |
|---|---|---|---|
| FastAPI app factory & lifespan | **Active** | `ramaraju/backend` | `create_app()` in `app/main.py` |
| Environment configuration & security checks | **Active** | `ramaraju/backend` | `pydantic-settings` in `app/core/config.py`; rejects unsafe production CORS/echo |
| Structured JSON logging & correlation IDs | **Active** | `ramaraju/backend` | `X-Request-ID`, secret/DSN/token redaction in `app/observability/logging.py` |
| Global error envelope & security headers | **Active** | `ramaraju/backend` | Typed `AppError` hierarchy; zero traceback/secret leakage |
| Health, readiness & capability endpoints | **Active** | `ramaraju/backend` | `/health`, `/health/live`, `/health/ready` (`503` until DB is ready), `/api/v1/system/status` |
| Domain enums & deterministic invariants | **Active** | `ramaraju/backend` | Pure Python rules (3 states, `UNICODE_CODEPOINT` spans, proposal/edit/history/answer rules, `visual-spec-v1` two-pass validator) |
| Authoritative `visual-spec-v1` validator API | **Active** | `ramaraju/backend` | `POST /api/v1/visual-specs/validate` |
| OpenAPI & JSON Schema artifacts | **Active** | `ramaraju/backend` | Exported to `packages/contracts/{openapi,schemas,examples}/` with drift tests |
| PostgreSQL connection, models, Alembic & RLS | **Implemented locally; not applied to live DB** | `ramaraju/backend` / `nikhil/db` | SQLAlchemy models (`app/db/models/auth_identity.py`), portable Alembic migration `0001_auth_identity_and_rls` (`ENABLE`/`FORCE ROW LEVEL SECURITY` + 16 policies), transaction-local `apply_rls_user_context()`, and idempotent `SqlAlchemyAuthProfileRepository` / `SqlAlchemyAuthAuditRepository`. Validated via offline SQL generation; live DB apply & RLS tests pending `TEST_DATABASE_URL` / Supabase project. |
| Authentication & Google OAuth (JWT verifier & authz APIs) | **Verifier active; live config pending** | `ramaraju/backend` | Supabase Auth is the single identity authority. Async JWKS (`RS256`/`ES256`) + optional `HS256` verifier (`app/core/supabase_jwt.py`), `get_current_user()`, RBAC policy (`app/domain/auth_policy.py`), and `/api/v1/auth/{status,me,session,profile,permissions,logout}` fail closed until `SUPABASE_URL` & `AUTH_LIVE_ENABLED=true` (and `nikhil/db` migrations for profile/workspace persistence). |
| AI requirement extraction & OCR & voice | **Disabled / port only** | `sanjay/ai-ml` | Protocols in `app/integrations/ports.py`; `integrations/ai/` and `integrations/documents/` remain reserved for `sanjay/ai-ml` |
| Object storage | **Not configured / port only** | `ramaraju/backend` | Protocol & explicit unconfigured adapter in `app/integrations/storage/ports.py` |
| Background workers (Redis/ARQ) | **Disabled** | `ramaraju/backend` | Feature-gated off until async workload warrants them |

## Stack

- **Runtime:** Python 3.13 (`>=3.13,<3.14`)
- **Framework:** FastAPI, Uvicorn, Pydantic v2, `pydantic-settings`
- **Database boundary:** SQLAlchemy 2 (asyncio) + `asyncpg`
- **HTTP & contracts:** HTTPX, JSON Schema Draft 2020-12 (`jsonschema`)
- **Tooling:** `uv` (`uv.lock`), Ruff, Mypy (`strict = true`), Pytest + `pytest-asyncio`

## Source Layout

- `app/main.py` — `create_app()` factory, lifespan, middleware stack, and ASGI entrypoint
- `app/core/` — validated settings, error hierarchy, security helpers, middleware, and DI wiring
- `app/observability/` — structured JSON logging with redaction and `X-Request-ID` context
- `app/domain/` — framework-independent enums and deterministic Precision invariant validators
- `app/schemas/` — authoritative Pydantic v2 DTOs (`common`, `domain`, `auth`)
- `app/db/` — SQLAlchemy `Base` naming convention and lazy PostgreSQL `DatabaseManager`
- `app/repositories/` — repository `Protocol` interfaces and SQLAlchemy probe adapter
- `app/integrations/` — abstract AI/document ports and backend-owned `storage/` port
- `app/services/` — health/readiness/capability and `visual-spec-v1` services
- `app/api/v1/endpoints/` — thin HTTP transport routes (`health`, `auth`, `contracts`)
- `scripts/export_contracts.py` — deterministic exporter for `packages/contracts/`
- `tests/` — `unit/`, `integration/`, and `contract/` test suites

## Local Setup

```powershell
cd apps/api
uv sync --python 3.13
Copy-Item .env.example .env
```

Adjust `apps/api/.env` as needed. Leaving `DATABASE_URL` empty lets the API run liveness and contract validation endpoints safely; `/health/ready` honestly returns HTTP `503` (`status: "not_ready"`, `database: "not_configured"`) until PostgreSQL is configured and reachable.

## Environment Variables

See [`.env.example`](.env.example) for the complete annotated template. Key variables:

- `APP_ENV` (`development` | `test` | `staging` | `production`)
- `APP_NAME`, `APP_VERSION`, `API_V1_PREFIX` (`/api/v1`), `API_HOST`, `API_PORT`, `LOG_LEVEL`
- `EXPOSE_DOCS` (defaults to `true` in `development`/`test`, `false` in `staging`/`production`)
- `CORS_ORIGINS` (comma-separated or JSON array; wildcard `*` rejected with credentials and in `staging`/`production`)
- `MAX_REQUEST_BODY_BYTES` (default `1048576`), `MAX_UPLOAD_MB` (default `15`), `VISUAL_SPEC_MAX_BYTES` (`65536`)
- `DATABASE_URL` (or discrete `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), `DB_POOL_SIZE`, `DB_MAX_OVERFLOW`, `DB_CONNECT_TIMEOUT_SECONDS`, `DB_ECHO`
- Feature gates (default `false`): `AUTH_LIVE_ENABLED`, `GEMINI_ENABLED`, `OCR_ENABLED`, `SARVAM_ENABLED`, `PGVECTOR_ENABLED`, `ARQ_ENABLED`
- Server-only secrets (never exposed to clients or logs): `SUPABASE_*`, `GEMINI_API_KEY`, `SARVAM_API_KEY`, `N8N_WEBHOOK_SECRET`, `RESEND_API_KEY`
- `TEST_DATABASE_URL` (optional; enables the live PostgreSQL pytest check marked `postgres`)

## Commands

Run from `apps/api/`:

```powershell
# Start development server
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Formatting & linting
uv run ruff format --check .
uv run ruff check .

# Strict type checking
uv run mypy

# Automated tests (unit + integration + contract; live postgres skipped unless TEST_DATABASE_URL is set)
uv run pytest -v

# Re-export OpenAPI snapshot, Draft 2020-12 JSON Schemas, and synthetic examples
uv run python scripts/export_contracts.py
```

Run from repository root:

```powershell
python scripts/check_markdown_links.py
```

## Active Endpoints

- `GET /health` and `GET /health/live` — process liveness (`200`)
  - `GET /api/v1/health/live` — versioned process liveness (`200`)
  - `GET /health/ready` and `GET /api/v1/health/ready` — dependency readiness (`200` when DB ping succeeds, `503` when unconfigured/unavailable)
  - `GET /api/v1/system/status` — truthful runtime capability map
  - `GET /api/v1/auth/status` — truthful Supabase Auth & persistence readiness status
  - `GET /api/v1/auth/me` — verified Supabase user identity (protected, fails closed)
  - `GET /api/v1/auth/session` — validated session metadata without echoing tokens (protected)
  - `GET /api/v1/auth/profile` & `PATCH /api/v1/auth/profile` — `UserProfile` / `UserPreferences` (protected; returns `501` until `nikhil/db` migrations wired)
  - `GET /api/v1/auth/permissions` — server-side workspace RBAC evaluation (protected; denies cross-workspace access `403`)
  - `POST /api/v1/auth/logout` — backend logout audit acknowledgement (client completes `supabase.auth.signOut()`)
  - `POST /api/v1/visual-specs/validate` — authoritative two-pass `visual-spec-v1` JSON validator

See [AUTH_SETUP_AND_GOOGLE_OAUTH_GUIDE.md](../../docs/engineering/AUTH_SETUP_AND_GOOGLE_OAUTH_GUIDE.md), [AUTH_FRONTEND_HANDOFF.md](../../docs/engineering/AUTH_FRONTEND_HANDOFF.md), and [AUTH_DATABASE_HANDOFF.md](../../docs/api/AUTH_DATABASE_HANDOFF.md).

## Rules

Routes stay thin. Domain rules do not depend on FastAPI, SQLAlchemy, or provider SDKs. External provider output is untrusted until schema, evidence, and deterministic validation pass. Enforce workspace authorization server-side. Use migrations (`nikhil/db`) for schema changes and never commit secrets.
