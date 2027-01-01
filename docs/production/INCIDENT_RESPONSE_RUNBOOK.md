# Precision — Incident Response Runbook

**Date:** 2027-01-01
**Severity Levels:**
- **SEV-1 (Critical):** Full outage, database unreachable, confirmed credential leak, or suspected cross-tenant RLS breach. Target acknowledgment: `15 min`.
- **SEV-2 (High):** Major feature outage (auth, AI analysis, voice STT/TTS, or exports failing for most users). Target acknowledgment: `1 hr`.
- **SEV-3 (Medium):** Single integration degraded with healthy fallback (e.g., Sarvam down with Gemini fallback active) or elevated 5xx warnings. Target acknowledgment: next business day.

Always preserve **original client requests** and **evidence logs** during mitigation. Never print or paste secrets, bearer tokens, or raw client audio into tickets or chat logs.

---

## 1. Incident: API Down (`PrecisionApiDown`, SEV-1)

1. Confirm from two networks: `curl -i https://<api-host>/health/live`.
2. Check host platform status (Render / container orchestrator) for OOM kills, crash loops, or bad deploy.
3. Inspect recent JSON `stdout` logs filtering by `severity: "ERROR"` or startup `ValidationError` (common cause: missing/non-HTTPS `SITE_URL`, `CORS_ORIGINS`, or `SUPABASE_URL` when `APP_ENV=production`).
4. If caused by the latest deployment, execute backend rollback per [`ROLLBACK_AND_RECOVERY.md`](./ROLLBACK_AND_RECOVERY.md).
5. Confirm `GET /health/live` → `200` and `GET /health/ready` → `200`.

---

## 2. Incident: Database Unready (`PrecisionDatabaseUnready`, SEV-1)

1. Probe `curl -i https://<api-host>/health/ready`. HTTP `503` indicates `SELECT 1` failed (`not_configured` or `unavailable`).
2. Check Supabase Dashboard status, compute health, disk space, and active connection saturation.
3. Verify `DATABASE_URL` in the runtime environment points to the transaction/session pooler as **`precision_app`** (with `ssl=require`), not a revoked password or exhausted direct connection limit.
4. Check if a recent Alembic migration held locks or left invalid state (`SELECT version_num FROM public.alembic_version;`).
5. Never run destructive `DROP`/`TRUNCATE` or disable RLS as an incident workaround.
6. If data corruption or accidental deletion occurred, follow [`DATABASE_BACKUP_AND_RECOVERY.md`](./DATABASE_BACKUP_AND_RECOVERY.md).

---

## 3. Incident: Sarvam AI or Gemini Outage (SEV-2 / SEV-3)

Precision uses a Sarvam-first router with selective Gemini fallback, bounded retries, TTL cache, and a circuit breaker (`AI_CIRCUIT_FAILURE_THRESHOLD=3`, `AI_CIRCUIT_RESET_SECONDS=60`).

1. Query `GET /api/v1/integrations/usage` (authenticated) and `GET /api/v1/integrations/status` to identify which capability failed (Chat, Saaras STT, Bulbul TTS, Vision, or Gemini fallback) and whether the circuit breaker is open.
2. Check provider dashboards and status pages for rate limits, quota exhaustion, billing caps, or regional outages.
3. **If Sarvam chat is down:** Verify `GEMINI_ENABLED=true`, `AI_FALLBACK_ENABLED=true`, and valid `GEMINI_API_KEY` + `GEMINI_MODEL` so chat analysis degrades gracefully to Gemini.
4. **If Sarvam STT/TTS is down:** Users can continue using typed Priya chat and browser-local fallback warnings honestly; communicate degraded voice status without claiming live Sarvam voice worked.
5. **If quota/cost spike detected:** Check Nginx/WAF `429` rates on `/api/v1/projects/*/assistant/voice/*` and `/api/v1/projects/*/ai/*`; tighten gateway limits if abused.

---

## 4. Incident: Suspected Leaked API Key or Credential (SEV-1)

1. **Immediately rotate/revoke the exposed credential at the provider first** — do not wait to finish searching Git history.
   - Sarvam key: revoke old key in Sarvam Dashboard → issue replacement `precision-prod` key → update server secret store → restart API.
   - Gemini key: delete key in Google AI Studio / Cloud Console → issue restricted replacement → update server secret store → restart API.
   - Supabase service-role key or JWT secret: rotate in Supabase Project Settings → update server secret store → restart API (rotating JWT secret invalidates active sessions).
   - `precision_app` DB password: `ALTER ROLE precision_app WITH PASSWORD '<new-strong-random-pw>';` → update `DATABASE_URL` → restart API.
   - Google OAuth client secret: rotate in Google Cloud Console → update Supabase Auth Google provider settings.
2. Verify the **old** credential fails immediately with HTTP `401`/`403` against the provider.
3. Audit repository, CI logs, and provider usage graphs for unauthorized calls during the exposure window.
4. Remove any exposed secret from local screenshots/recordings/artifacts without touching unrelated evidence.
5. Document root cause, blast radius, and rotation timestamp (never the secret value itself).

---

## 5. Incident: Suspected Cross-Tenant / RLS Breach (SEV-1)

1. **Containment:** Temporarily scale the API to zero or block external traffic at the gateway/WAF while preserving logs (`request_id`, `user_id`, route, timestamps).
2. Confirm the API runtime connects strictly as `precision_app` and verify `rolbypassrls = false` and `rolsuper = false`:
   ```sql
   SELECT rolname, rolsuper, rolbypassrls
   FROM pg_roles
   WHERE rolname = 'precision_app';
   ```
3. Verify every `public` application table still has **both** `relrowsecurity = true` and `relforcerowsecurity = true`:
   ```sql
   SELECT relname, relrowsecurity, relforcerowsecurity
   FROM pg_class c
   JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r'
   ORDER BY relname;
   ```
4. Check `public.authentication_audit_events` and gateway access logs for anomalous cross-workspace UUID access.
5. Verify Supabase Storage bucket `precision-sources` remains **private** (`public = false`) and signed URL TTLs remain short.
6. Reproduce on an isolated PG17 test database with `apps/api/tests/integration/test_auth_db_rls.py` and `test_precision_core_postgres.py`, patch via forward migration + PR review, verify tests pass, then restore service and notify affected tenants if required by law/contract.

---

## 6. Incident: Authentication / Google OAuth Outage (SEV-1 / SEV-2)

1. Check `GET /api/v1/auth/status` and `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`.
2. Confirm `SITE_URL`, `CORS_ORIGINS`, and `ALLOWED_REDIRECT_ORIGINS` match the live HTTPS frontend domain verbatim (no trailing path).
3. Confirm Supabase Auth **Site URL** and **Redirect URLs** include `https://<web-domain>/auth/callback` and Google Cloud OAuth authorized redirect URI points to `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Confirm `SUPABASE_JWT_ALGORITHMS` matches the active signing algorithm (`ES256`/`RS256` preferred). Note that `AsyncJwksCache` caches keys for `SUPABASE_JWKS_CACHE_TTL_SECONDS` (`300s` default) and refreshes on unknown `kid` after a `5s` cooldown.

---

## 7. Post-Incident Review Checklist

Within `48` hours of resolving any SEV-1 or SEV-2 incident:
- Timeline (UTC) from detection to mitigation and verification.
- Root cause and contributing gaps (missing alert, missing test, config drift).
- Concrete follow-up PRs, test additions, and updated runbook steps.
- Update owner action tracker if billing, vendor limits, or compliance notifications are needed.
