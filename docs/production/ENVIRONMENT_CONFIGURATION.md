# Precision — Environment Configuration Reference

**Date:** 2027-01-01
**Templates:** [`.env.example`](../../.env.example), [`apps/api/.env.example`](../../apps/api/.env.example), [`apps/web/.env.example`](../../apps/web/.env.example)
**Authoritative Backend Loader:** `apps/api/app/core/config.py` (`Settings`)

> **Never** commit `.env`, `.env.local`, database passwords, OAuth secrets, or API keys. Only variables prefixed with `NEXT_PUBLIC_` are bundled into browser JavaScript.

---

## 1. Frontend Public Variables (`apps/web/.env.example`)

All four variables below are **public** (embedded in the client bundle at `next build` time). Zero secrets belong here.

| Variable | Required | Default | Description |
|---|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | No | `Precision` | Display brand name |
| `NEXT_PUBLIC_API_BASE_URL` | **Yes** | `http://localhost:8000/api/v1` | HTTPS FastAPI v1 base URL in prod |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** (live auth) | _(empty)_ | Supabase project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** (live auth) | _(empty)_ | Supabase public anon key (safe with RLS enforced) |

> **Doc drift fixed:** Some earlier delivery summaries mentioned `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The actual `apps/web/src` codebase and `.env.example` read **`NEXT_PUBLIC_SUPABASE_ANON_KEY`**.

---

## 2. Backend Application & Security (`apps/api/.env.example`)

| Variable | Visibility | Required in Prod | Default | Prod Validation (`config.py`) |
|---|---|---|---|---|
| `APP_ENV` | Public config | **Yes** | `development` | Set to `production` |
| `APP_NAME` | Public config | No | `Precision` | `1–64` chars |
| `APP_VERSION` | Public config | No | `0.1.0` | `1–32` chars |
| `API_V1_PREFIX` | Public config | No | `/api/v1` | Must start with `/` |
| `API_HOST` / `API_PORT` | Public config | No | `127.0.0.1` / `8000` | Containers bind `0.0.0.0:${PORT:-8000}` |
| `LOG_LEVEL` | Public config | No | `INFO` | `DEBUG\|INFO\|WARNING\|ERROR\|CRITICAL` |
| `EXPOSE_DOCS` | Public config | Recommended `false` | `None` (`false` in staging/prod) | Disables `/docs`, `/redoc`, `/api/v1/openapi.json` |
| `SITE_URL` | Public config | **Yes** | `http://localhost:3000` | **Must be `https://...` in `production`** |
| `CORS_ORIGINS` | Public config | **Yes** | `http://localhost:3000` | **No `*`, no paths; must be `https://...` in `production`** |
| `ALLOWED_REDIRECT_ORIGINS` | Public config | **Yes** | `http://localhost:3000` | Exact allowed OAuth/email origins |
| `CORS_ALLOW_CREDENTIALS` | Public config | No | `true` | Rejects wildcard `*` when `true` |
| `MAX_REQUEST_BODY_BYTES` | Public config | No | `1048576` (`1 MiB`) | `1024`–`52428800` |
| `MAX_UPLOAD_MB` | Public config | No | `15` | `1`–`100` |
| `VISUAL_SPEC_MAX_BYTES` | Public config | No | `65536` (`64 KiB`) | `1024`–`65536` |

---

## 3. PostgreSQL & Migrations

| Variable | Visibility | Required in Prod | Default | Notes |
|---|---|---|---|---|
| `DATABASE_URL` | **SECRET** | **Yes** | _(empty)_ | Use **`precision_app`** (`NOBYPASSRLS`) with `?ssl=require` (`sslmode=` auto-normalized to `ssl=`) |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` | Config | Optional if `DATABASE_URL` set | `localhost`, `5432`, `precision`, `postgres` | Fallback DSN composition |
| `DB_PASSWORD` | **SECRET** | Optional if `DATABASE_URL` set | _(empty)_ | Never log or print |
| `DB_POOL_SIZE` / `DB_MAX_OVERFLOW` | Config | No | `5` / `10` | Tune to Supabase pooler tier |
| `DB_CONNECT_TIMEOUT_SECONDS` | Config | No | `5` | Bounds `/health/ready` probe |
| `DB_ECHO` | Config | Must be `false` | `false` | Rejected as `true` in staging/production |
| `MIGRATION_DATABASE_URL` | **SECRET** | Deploy/CI only | _(empty)_ | Preferred over `DATABASE_URL` by `alembic/env.py`; **never** set on runtime API container |
| `TEST_DATABASE_URL` | **SECRET** | CI/local tests only | _(empty)_ | Must contain `test`; `precision_app` role |
| `TEST_ADMIN_DATABASE_URL` | **SECRET** | CI/local tests only | _(empty)_ | Used only to clean up append-only synthetic test rows |

---

## 4. Supabase Auth & JWT Verification

| Variable | Visibility | Required in Prod | Default | Notes |
|---|---|---|---|---|
| `AUTH_LIVE_ENABLED` | Flag | **Yes** (`true`) | `false` | Requires `SUPABASE_URL` |
| `GOOGLE_OAUTH_ENABLED` | Flag | **Yes** (`true`) | `false` | Requires `AUTH_LIVE_ENABLED=true`; OAuth secret stays in Supabase Dashboard |
| `SUPABASE_URL` | Public config | **Yes** | _(empty)_ | **Must be `https://` in staging/production** |
| `SUPABASE_JWT_ISSUER` | Public config | No | `<SUPABASE_URL>/auth/v1` | Optional override |
| `SUPABASE_JWKS_URL` | Public config | No | `<issuer>/.well-known/jwks.json` | Optional override |
| `SUPABASE_JWT_AUDIENCE` | Public config | No | `authenticated` | Verified on every JWT |
| `SUPABASE_JWT_ALGORITHMS` | Public config | No | `RS256,ES256` | `NONE` rejected; `HS256` requires `SUPABASE_JWT_SECRET` |
| `SUPABASE_JWT_SECRET` | **SECRET** | Legacy HS256 only | _(empty)_ | Leave blank for ES256/RS256 projects |
| `SUPABASE_JWKS_CACHE_TTL_SECONDS` | Config | No | `300` | `30`–`3600` |
| `SUPABASE_JWKS_TIMEOUT_SECONDS` | Config | No | `5` | `0`–`30` |
| `SUPABASE_ANON_KEY` | Public-ish | Optional server-side | _(empty)_ | Stored as `SecretStr` in `config.py` |
| `SUPABASE_SERVICE_ROLE_KEY` | **CRITICAL SECRET** | **Yes** (if Storage=`supabase`) | _(empty)_ | Server-side only; **never** expose to frontend |

---

## 5. AI, Voice, OCR, Storage & Optional Integrations

| Variable | Visibility | Required in Prod | Default | Notes |
|---|---|---|---|---|
| `SARVAM_ENABLED` | Flag | **Yes** (`true` for primary AI/voice) | `false` | Requires `SARVAM_API_KEY` |
| `SARVAM_API_KEY` | **SECRET** | **Yes** (if enabled) | _(empty)_ | Server-side only |
| `SARVAM_CHAT_MODEL` | Config | No | `sarvam-105b` | Primary structured analysis |
| `SARVAM_CONVERSATION_MODEL` | Config | No | `sarvam-105b-conversations` | Priya dialogue model |
| `SARVAM_STT_MODEL` | Config | No | `saaras:v4` | REST STT after pause |
| `SARVAM_TTS_MODEL` | Config | No | `bulbul:v4-flash` | TTS synthesis |
| `SARVAM_TTS_SPEAKER` / `SARVAM_TTS_FALLBACK_SPEAKER` | Config | No | `simran_en_customer` / `priya` | Female expressive Priya voice |
| `SARVAM_VISION_ENABLED` | Flag | Optional | `false` | Document vision adapter |
| `GEMINI_ENABLED` | Flag | Recommended `true` | `false` | Requires both `GEMINI_API_KEY` and `GEMINI_MODEL` |
| `GEMINI_API_KEY` | **SECRET** | If enabled | _(empty)_ | Selective fallback only |
| `GEMINI_MODEL` | Config | If enabled | _(empty)_ | Verified model identifier |
| `AI_FALLBACK_ENABLED` | Flag | No | `true` | Enables Gemini fallback on Sarvam failure |
| `AI_REQUEST_TIMEOUT_SECONDS` / `AI_MAX_RETRIES` | Config | No | `45` / `2` | Bounded provider retries |
| `AI_CIRCUIT_FAILURE_THRESHOLD` / `AI_CIRCUIT_RESET_SECONDS` | Config | No | `3` / `60` | Circuit breaker parameters |
| `AI_CACHE_TTL_SECONDS` | Config | No | `300` | Bounded TTL cache (`0` disables) |
| `OCR_ENABLED` / `OCR_TESSERACT_CMD` | Flag / Config | Optional | `false` / _(empty)_ | Open-source Tesseract 5.4.0 |
| `OBJECT_STORAGE_PROVIDER` | Config | **Yes** (`supabase`) | `none` | `none\|local\|supabase` |
| `LOCAL_STORAGE_DIR` | Config | Local only | `.private_storage` | Do not use ephemeral container disk in prod |
| `SUPABASE_STORAGE_BUCKET` | Config | **Yes** (if `supabase`) | `precision-sources` | Must remain private (`Public = OFF`) |
| `STORAGE_SIGNING_SECRET` | **SECRET** | Local storage only | _(empty)_ | Signs local download URLs |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`, `SMTP_USE_TLS` | Mixed (`SMTP_PASSWORD` **SECRET**) | Currently `BLOCKED` | _(empty)_, `587`, `true` | No SMTP credentials provisioned yet |
| `PGVECTOR_ENABLED`, `ARQ_ENABLED`, `N8N_WEBHOOK_BASE_URL`, `N8N_WEBHOOK_SECRET`, `RESEND_API_KEY` | Optional future | No | `false` / _(empty)_ | Reserved placeholders; inactive unless implemented & enabled |

> Note: Root `.env.example` also lists shared placeholder keys `APP_URL`, `API_URL`, and `REDIS_URL` for developer convenience; `apps/api` reads `SITE_URL` instead of `APP_URL`.
