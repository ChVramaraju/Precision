# Precision — Environment Variables Reference

Verified directly against `apps/api/app/core/config.py`, `apps/api/app/db/migrations/env.py`, `apps/api/.env.example`, and `apps/web/.env.example`.

> **Security rule:** Only `NEXT_PUBLIC_*` variables are exposed to the browser bundle. Never place database URLs, `SUPABASE_SERVICE_ROLE_KEY`, provider API keys, JWT secrets, or Google OAuth client secrets in `apps/web/.env.local`, client code, or committed files.

---

## Frontend Variables (`apps/web/.env.local`)

| Variable | Required | Exposure | Default / Example | Purpose |
| :--- | :---: | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_NAME` | Optional | Public (Browser) | `Precision` | Display brand name in UI metadata and headers |
| `NEXT_PUBLIC_API_BASE_URL` | Yes | Public (Browser) | `http://localhost:8000/api/v1` | FastAPI backend v1 base URL (production: `https://precision-api-production.up.railway.app/api/v1`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes (live auth) | Public (Browser) | `https://<PROJECT_REF>.supabase.co` | Supabase project URL for browser Auth PKCE & session cookies |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes (live auth) | Public (Browser) | `<SUPABASE_PUBLISHABLE_OR_ANON_KEY>` | Public anon/publishable key (never `service_role` or `sb_secret_*`) |

> **Vercel note:** Store `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as **`Config`** (not write-only `Secret`) in Vercel so Next.js 16 inlines them reliably at build time.

---

## Backend Variables (`apps/api/.env`)

### Application & HTTP Security

| Variable | Required | Exposure | Default / Example | Purpose |
| :--- | :---: | :--- | :--- | :--- |
| `APP_ENV` | Optional | Server-only | `development` | One of `development`, `test`, `staging`, `production`; enables strict HTTPS/docs guards in prod |
| `APP_NAME` | Optional | Server-only | `Precision` | FastAPI service name in OpenAPI & health payloads |
| `APP_VERSION` | Optional | Server-only | `0.1.0` | Reported API version string |
| `API_V1_PREFIX` | Optional | Server-only | `/api/v1` | Mounted prefix for versioned API routers |
| `API_HOST` | Optional | Server-only | `127.0.0.1` | Bind host (`0.0.0.0` inside containers) |
| `API_PORT` | Optional | Server-only | `8000` | Bind port (Railway injects `PORT`) |
| `LOG_LEVEL` | Optional | Server-only | `INFO` | One of `DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL` |
| `EXPOSE_DOCS` | Optional | Server-only | `true` (dev/test), `false` (staging/prod) | Controls `/docs`, `/redoc`, and `/api/v1/openapi.json` |
| `SITE_URL` | Yes (prod) | Server-only | `http://localhost:3000` | Canonical frontend origin (must use `https://` when `APP_ENV=production`) |
| `CORS_ORIGINS` | Yes (prod) | Server-only | `http://localhost:3000` | Comma-separated or JSON list of allowed origins (no `*` with credentials; HTTPS in prod) |
| `ALLOWED_REDIRECT_ORIGINS` | Optional | Server-only | `http://localhost:3000` | Explicit allowlist of redirect origins |
| `CORS_ALLOW_CREDENTIALS` | Optional | Server-only | `true` | Enable credentialed CORS responses |
| `MAX_REQUEST_BODY_BYTES` | Optional | Server-only | `1048576` (1 MiB) | Rejects larger declared `Content-Length` with HTTP `413` |
| `MAX_UPLOAD_MB` | Optional | Server-only | `15` | Source file upload limit (1–100 MB) |
| `VISUAL_SPEC_MAX_BYTES` | Optional | Server-only | `65536` (64 KiB) | Canonical UTF-8 payload cap for `visual-spec-v1` |

### PostgreSQL Database & Migrations

| Variable | Required | Exposure | Default / Example | Purpose |
| :--- | :---: | :--- | :--- | :--- |
| `DATABASE_URL` | Yes (persistence) | Server-only secret | `postgresql+asyncpg://precision_app.<REF>:<PW>@aws-0-<REGION>.pooler.supabase.com:5432/postgres?ssl=require` | Runtime asyncpg connection using least-privilege `precision_app` (`NOBYPASSRLS`) role; use Session pooler port `5432` |
| `DB_HOST` | Alt. to `DATABASE_URL` | Server-only | `localhost` | Discrete host when `DATABASE_URL` is blank |
| `DB_PORT` | Alt. | Server-only | `5432` | Discrete port |
| `DB_NAME` | Alt. | Server-only | `precision` | Discrete database name |
| `DB_USER` | Alt. | Server-only | `postgres` | Discrete username |
| `DB_PASSWORD` | Alt. | Server-only secret | — | Discrete password |
| `DB_POOL_SIZE` | Optional | Server-only | `5` | SQLAlchemy async pool size (1–50) |
| `DB_MAX_OVERFLOW` | Optional | Server-only | `10` | SQLAlchemy overflow connections (0–50) |
| `DB_CONNECT_TIMEOUT_SECONDS` | Optional | Server-only | `5.0` | Connection timeout |
| `DB_ECHO` | Optional | Server-only | `false` | SQL statement logging (must be `false` in staging/production) |
| `MIGRATION_DATABASE_URL` | Optional | Server-only secret | — | Elevated owner/migration URL used only by Alembic (`alembic upgrade head`), never by FastAPI runtime |
| `TEST_DATABASE_URL` | Optional (CI/test) | Server-only secret | — | Isolated test DB URL for `precision_app` RLS tests |
| `TEST_ADMIN_DATABASE_URL` | Optional (CI/test) | Server-only secret | — | Isolated test admin DB URL for bootstrapping test roles/fixtures |

### Authentication (Supabase Auth)

> Google OAuth Client ID and Client Secret are configured inside the **Supabase Dashboard** (`Authentication → Providers → Google`), **not** in FastAPI or Next.js env vars.

| Variable | Required | Exposure | Default / Example | Purpose |
| :--- | :---: | :--- | :--- | :--- |
| `AUTH_LIVE_ENABLED` | Yes (live auth) | Server-only | `false` | Enables live Supabase JWT verification |
| `GOOGLE_OAUTH_ENABLED` | Optional | Server-only | `false` | Signals Google OAuth availability (requires `AUTH_LIVE_ENABLED=true`) |
| `SUPABASE_URL` | Yes (auth/storage) | Server-only | `https://<PROJECT_REF>.supabase.co` | Derives JWT issuer & JWKS URL and Supabase Storage API endpoint |
| `SUPABASE_JWT_ISSUER` | Optional | Server-only | `<SUPABASE_URL>/auth/v1` | Explicit JWT `iss` override |
| `SUPABASE_JWKS_URL` | Optional | Server-only | `<ISSUER>/.well-known/jwks.json` | Explicit JWKS endpoint override |
| `SUPABASE_JWT_AUDIENCE` | Optional | Server-only | `authenticated` | Expected JWT `aud` claim |
| `SUPABASE_JWT_ALGORITHMS` | Optional | Server-only | `RS256,ES256` | Allowed JWT algorithms (`none` rejected; `HS256` requires `SUPABASE_JWT_SECRET`) |
| `SUPABASE_JWT_SECRET` | Legacy only | Server-only secret | — | Required only if `HS256` is enabled |
| `SUPABASE_JWKS_CACHE_TTL_SECONDS` | Optional | Server-only | `300` | JWKS key cache TTL (30–3600s) |
| `SUPABASE_JWKS_TIMEOUT_SECONDS` | Optional | Server-only | `5.0` | JWKS HTTP fetch timeout |
| `SUPABASE_ANON_KEY` | Optional | Server-only | — | Optional server reference |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (Supabase Storage) | Server-only secret | — | Used server-side only for private Storage operations; **never** exposed to browser or ordinary user auth |

### AI Providers, Priya Voice & Routing

| Variable | Required | Exposure | Default / Example | Purpose |
| :--- | :---: | :--- | :--- | :--- |
| `SARVAM_ENABLED` | Optional | Server-only | `false` | Enables Sarvam AI primary LLM & voice adapters (requires `SARVAM_API_KEY`) |
| `SARVAM_API_KEY` | If `SARVAM_ENABLED=true` | Server-only secret | — | Server-side Sarvam API subscription key |
| `SARVAM_CHAT_MODEL` | Optional | Server-only | `sarvam-105b` | Primary structured reasoning model |
| `SARVAM_CONVERSATION_MODEL` | Optional | Server-only | `sarvam-105b-conversations` | Conversational Priya model |
| `SARVAM_STT_MODEL` | Optional | Server-only | `saaras:v4` | Speech-to-text model (REST) |
| `SARVAM_TTS_MODEL` | Optional | Server-only | `bulbul:v4-flash` | Text-to-speech synthesis model |
| `SARVAM_TTS_SPEAKER` | Optional | Server-only | `simran_en_customer` | Primary female speaker |
| `SARVAM_TTS_FALLBACK_SPEAKER` | Optional | Server-only | `priya` | Classic v3 fallback speaker |
| `SARVAM_VISION_ENABLED` | Optional | Server-only | `false` | Optional cloud OCR (disabled by default to keep confidential docs local) |
| `GEMINI_ENABLED` | Optional | Server-only | `false` | Enables selective Gemini fallback (requires `GEMINI_API_KEY` and `GEMINI_MODEL`) |
| `GEMINI_API_KEY` | If `GEMINI_ENABLED=true` | Server-only secret | — | Google Gemini API key |
| `GEMINI_MODEL` | If `GEMINI_ENABLED=true` | Server-only | `gemini-3.1-flash-lite` (prod) | Explicit Gemini fallback model ID |
| `AI_FALLBACK_ENABLED` | Optional | Server-only | `true` | Allows fallback from Sarvam to Gemini when permitted by capability policy |
| `AI_REQUEST_TIMEOUT_SECONDS` | Optional | Server-only | `45.0` | Provider HTTP request timeout |
| `AI_MAX_RETRIES` | Optional | Server-only | `2` | Bounded retry count |
| `AI_CIRCUIT_FAILURE_THRESHOLD` | Optional | Server-only | `3` | Consecutive failures before opening circuit breaker |
| `AI_CIRCUIT_RESET_SECONDS` | Optional | Server-only | `60.0` | Seconds before breaker transitions `OPEN` → `HALF_OPEN` |
| `AI_CACHE_TTL_SECONDS` | Optional | Server-only | `300.0` | In-memory bounded TTL cache for deterministic prompts |

### Storage, Documents, Email & Feature Gates

| Variable | Required | Exposure | Default / Example | Purpose |
| :--- | :---: | :--- | :--- | :--- |
| `OBJECT_STORAGE_PROVIDER` | Optional | Server-only | `none` | `none`, `local`, or `supabase` |
| `LOCAL_STORAGE_DIR` | Optional | Server-only | `.private_storage` | Private directory when `OBJECT_STORAGE_PROVIDER=local` |
| `SUPABASE_STORAGE_BUCKET` | Optional | Server-only | `precision-sources` | Private Supabase Storage bucket name |
| `STORAGE_SIGNING_SECRET` | If `local` storage | Server-only secret | — | HMAC signing secret for `/api/v1/storage/download` |
| `OCR_ENABLED` | Optional | Server-only | `false` | Enables local Tesseract OCR (off in production container) |
| `OCR_TESSERACT_CMD` | Optional | Server-only | — | Path to local `tesseract` executable (e.g., Windows install path) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM_EMAIL` / `SMTP_USE_TLS` | Optional | Server-only (`SMTP_PASSWORD` secret) | port `587`, TLS `true` | Optional SMTP adapter for clarification invites (currently unconfigured in production) |
| `PGVECTOR_ENABLED` | Optional (roadmap) | Server-only | `false` | Reserved feature gate; currently lexical tenant-safe retrieval is active |
| `ARQ_ENABLED` | Optional (roadmap) | Server-only | `false` | Reserved feature gate for async workers |
| `N8N_WEBHOOK_BASE_URL` / `N8N_WEBHOOK_SECRET` / `RESEND_API_KEY` | Optional (roadmap) | Server-only secret | — | Reserved placeholders for future webhook/email integrations |

---

See also: [Root README](../../README.md) · [API Reference](./API_REFERENCE.md) · [Engineering Environment Guide](../engineering/ENVIRONMENT_VARIABLES.md) · [Production Environment Config](../production/ENVIRONMENT_CONFIGURATION.md).
