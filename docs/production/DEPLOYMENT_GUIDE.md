# Precision — Deployment Guide

**Date:** 2027-01-01
**Branch:** `develop`
**Status:** Deployment artifacts are **implemented and locally verified**; **no cloud production deployment has been started**.

> Replace placeholder domains (`<api-host>`, `<web-domain>`, `<project-ref>`) with real values only when you provision dedicated production accounts and projects. Never commit real `.env` files, keys, or passwords.

---

## 1. Recommended Production Topology

Precision uses a clean, externally managed data/identity/AI architecture:

```text
Browser ──HTTPS──► Vercel (apps/web, Next.js 16)
                      │
                      ├──HTTPS (Auth / OAuth PKCE)──► Supabase Auth (precision-prod)
                      └──HTTPS (REST / Bearer JWT)──► Render / Docker host (apps/api, FastAPI)
                                                        ├── PostgreSQL (precision_app, NOBYPASSRLS, ssl=require)
                                                        ├── Supabase Storage (private bucket: precision-sources)
                                                        ├── Sarvam AI (primary chat, Saaras STT, Bulbul TTS)
                                                        └── Google Gemini (selective fallback)
```

An optional single-host reverse-proxy stack (`web` + `api` + `nginx:1.27-alpine` gateway with edge rate limits) is provided at [`infra/docker/docker-compose.prod.yml`](../../infra/docker/docker-compose.prod.yml).

---

## 2. Step 1 — Provision Production Supabase Project (`precision-prod`)

Do **not** reuse `precision-dev` (`naqkcmraefhpnbkubual`) for paying customers.

1. Create a dedicated `precision-prod` Supabase project in your target region.
2. Save the generated admin database password directly in your secret manager.
3. Configure **Authentication → URL Configuration**:
   - **Site URL:** `https://<web-domain>`
   - **Redirect URLs:** `https://<web-domain>/auth/callback`
4. Configure **Authentication → Providers → Google**:
   - Use a dedicated Google Cloud project (`precision-prod`) with OAuth consent screen, scopes `openid`, `email`, `profile`.
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
   - Store the Google OAuth Client ID and Client Secret **only** inside Supabase Dashboard (never in Next.js or FastAPI env vars).
5. Confirm JWT signing uses asymmetric **`ES256`** or **`RS256`** (`https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`).
6. Create private Storage bucket **`precision-sources`** (`Public = OFF`).
7. Apply Alembic migrations (`0001` → `0006`) using the dedicated migration DSN (never use the superuser DSN at API runtime):
   ```bash
   cd apps/api
   # Export MIGRATION_DATABASE_URL in your secure shell (never commit!)
   uv sync --frozen
   uv run alembic upgrade head
   uv run alembic current   # expect: 0006_priya_conversations (head)
   ```
8. Assign a strong random password to the `precision_app` `NOBYPASSRLS` runtime role (migration `0003` creates the role with **no** password in SQL):
   ```sql
   ALTER ROLE precision_app WITH LOGIN PASSWORD '<generated-strong-random-password>';
   ```
9. Verify role safety:
   ```sql
   SELECT rolname, rolsuper, rolbypassrls
   FROM pg_roles
   WHERE rolname = 'precision_app';
   -- Must return: precision_app | false | false
   ```
10. Build `DATABASE_URL` for the API runtime using the Supabase **pooler** endpoint, `precision_app`, and `?ssl=require` (note: `Settings.effective_database_url()` also normalizes libpq `sslmode=` to asyncpg `ssl=`).

---

## 3. Step 2 — Deploy Backend (`apps/api` on Render or Docker Host)

### Option A: Render Blueprint (Recommended Managed Docker)
Blueprint: [`infra/deployment/render.yaml`](../../infra/deployment/render.yaml) (`autoDeploy: false`, health check `/health/ready`, unprivileged container uid `10001`).

1. Connect the GitHub repository in Render and create the service from `infra/deployment/render.yaml`.
2. Populate every `sync: false` secret in Render Environment settings:
   - `SITE_URL=https://<web-domain>`
   - `CORS_ORIGINS=https://<web-domain>`
   - `ALLOWED_REDIRECT_ORIGINS=https://<web-domain>`
   - `DATABASE_URL=postgresql+asyncpg://precision_app:<pw>@<pooler-host>:<port>/postgres?ssl=require`
   - `SUPABASE_URL=https://<project-ref>.supabase.co`
   - `SUPABASE_ANON_KEY=<anon-key>`
   - `SUPABASE_SERVICE_ROLE_KEY=<service-role-key>`
   - `SARVAM_API_KEY=<dedicated-precision-prod-key>`
   - `GEMINI_API_KEY=<restricted-gemini-key>`
   - `GEMINI_MODEL=<verified-gemini-model>`
3. Note: When `APP_ENV=production`, startup validation in `apps/api/app/core/config.py` **refuses** to boot if:
   - `SITE_URL` is not `https://`
   - any `CORS_ORIGINS` entry is not `https://` or contains `*`
   - `SUPABASE_URL` is not `https://`
   - `DB_ECHO=true`
4. Trigger a manual deploy, then verify:
   ```bash
   curl -fsS https://<api-host>/health/live
   curl -fsS https://<api-host>/health/ready
   curl -fsS https://<api-host>/api/v1/system/status
   ```
   *(Swagger `/docs` and `/api/v1/openapi.json` are disabled when `EXPOSE_DOCS=false`.)*

### Option B: Self-Hosted Docker Compose + Nginx Gateway
Config: [`infra/docker/docker-compose.prod.yml`](../../infra/docker/docker-compose.prod.yml) and [`infra/deployment/nginx/precision-gateway.conf`](../../infra/deployment/nginx/precision-gateway.conf).

```bash
# Ensure apps/api/.env contains production values and TLS termination sits in front of port 8080
docker compose -f infra/docker/docker-compose.prod.yml --env-file apps/api/.env up -d --build
docker compose -f infra/docker/docker-compose.prod.yml ps
```

> **Multi-replica note:** `precision-gateway.conf` enforces per-IP rate limiting (`general` 120r/m, `ai` 15r/m, `voice` 20r/m, returning HTTP `429`) in local Nginx memory. For multi-replica production deployments, enforce rate limiting at a managed WAF/API gateway (Cloudflare, Render/Kong, or Redis-backed limiter).

---

## 4. Step 3 — Deploy Frontend (`apps/web` on Vercel)

Config: [`infra/deployment/vercel.json`](../../infra/deployment/vercel.json) and [`apps/web/next.config.ts`](../../apps/web/next.config.ts) (`output: "standalone"` + security headers).

1. Import `ChVramaraju/Precision` in Vercel with **Root Directory = `apps/web`**.
2. Confirm `installCommand` uses `pnpm@12.31.0 --frozen-lockfile` (`vercel.json` pins it).
3. Configure **public** environment variables only:
   - `NEXT_PUBLIC_APP_NAME=Precision`
   - `NEXT_PUBLIC_API_BASE_URL=https://<api-host>/api/v1`
   - `NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>`
4. **Never** add `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `SARVAM_API_KEY`, or `GEMINI_API_KEY` to Vercel environment variables.
5. Deploy and verify `https://<web-domain>/`, `/login`, Google OAuth PKCE redirect into `/workspace`, and HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`).

---

## 5. Step 4 — Post-Deployment Smoke Checklist

- [ ] `GET https://<api-host>/health/live` returns `200`.
- [ ] `GET https://<api-host>/health/ready` returns `200` (`database.status == "ready"`).
- [ ] `GET https://<api-host>/api/v1/system/status` reports `database: active`, `authentication: active`, `ai_analysis: active`, `voice_assistant: active`, `object_storage: active`.
- [ ] `/docs` and `/api/v1/openapi.json` return `404` (`EXPOSE_DOCS=false`).
- [ ] Unauthenticated `GET https://<api-host>/api/v1/auth/me` returns `401`.
- [ ] Google OAuth login completes via `/auth/callback` into `/workspace`.
- [ ] Create test project, verify source request immutability, run AI analysis, test Priya text + consent-gated voice turn, verify reload persistence, then delete synthetic test project.
- [ ] Confirm uptime monitors, spend budget caps (Sarvam & Gemini), and encrypted off-host DB backups are active.
- [ ] Complete 2-minute physical mic/speaker barge-in smoke test on target hardware.
