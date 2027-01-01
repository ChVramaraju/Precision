# Precision — Rollback and Recovery Guide

**Date:** 2027-01-01
**Policy:** Prefer **fast stateless application rollbacks** (Vercel instant rollback / container image pin) and **forward-fix database migrations** over destructive `alembic downgrade` operations on live data.

---

## 1. Frontend Rollback (`apps/web` — Vercel)

Vercel keeps immutable deployment snapshots for every build.

1. Open **Vercel Dashboard → Precision Web → Deployments**.
2. Locate the last verified `Production` deployment SHA prior to the regression.
3. Click **`...` → Promote to Production** (instant edge rollback, typically `< 30s`, zero rebuild required).
4. Verify:
   - `GET https://<web-domain>/` → `200`
   - `GET https://<web-domain>/login` → `200`
   - Security headers (`X-Frame-Options: DENY`, `Strict-Transport-Security`, `Permissions-Policy`) present.
   - Sign in flow redirects cleanly to `/workspace`.
5. If self-hosting Docker (`precision-web`), re-pin the image digest/tag in orchestrator config and restart the container:
   ```bash
   docker pull <registry>/precision-web:<previous-git-sha>
   # Update deployment manifest to that immutable tag/digest, then redeploy
   ```

---

## 2. Backend Rollback (`apps/api` — Render / Docker)

1. Open **Render Dashboard → `precision-api` → Events / Deploys** (note `autoDeploy: false` is set in [`infra/deployment/render.yaml`](../../infra/deployment/render.yaml)).
2. Select the last known-good deploy and trigger **Rollback to this deploy** (or redeploy the pinned Docker image SHA on self-hosted/ECS/Cloud Run).
3. Verify:
   - `GET https://<api-host>/health/live` → `200`
   - `GET https://<api-host>/health/ready` → `200` (`SELECT 1` succeeded)
   - `GET https://<api-host>/api/v1/system/status` → `200`
   - Check JSON `stdout` logs for `request_id` correlation and zero startup errors.
4. Confirm frontend compatibility (if a rolled-back API removed a newly added field, roll back `apps/web` as well).

---

## 3. Database Migration Rollback Policy (Alembic)

Current head: **`0006_priya_conversations`** (`0001` → `0002` → `0003` → `0004` → `0005` → `0006`).

### Preferred Strategy: Expand-and-Contract + Forward Fix
1. Always deploy **additive** migrations first (new nullable columns, new tables with RLS enabled in the same migration).
2. Deploy application code that uses the new schema.
3. If an application release fails, roll back the **application containers only** — the additive schema remains safe for the prior release.
4. Fix schema defects with a **new forward migration** (never edit historical migrations `0001`–`0006` once applied).

### When `alembic downgrade` Is Allowed vs Forbidden
- **Allowed:** Only on **disposable test/staging databases** or immediately after a migration failed cleanly *before* production traffic wrote new rows into dropped tables/columns.
- **Forbidden without explicit backup + owner sign-off:** Running `alembic downgrade` in production against populated tables such as `assistant_conversations`, `assistant_messages` (`0006`), or core domain tables (`0002`), because `drop_table` permanently deletes customer data.

### Emergency Pre-Downgrade Safety Checklist
1. Confirm an up-to-date verified backup exists (see [`DATABASE_BACKUP_AND_RECOVERY.md`](./DATABASE_BACKUP_AND_RECOVERY.md)).
2. Put API in maintenance mode (or stop traffic) so no in-flight writes occur.
3. Inspect the SQL that would run using offline mode before executing:
   ```bash
   cd apps/api
   uv run alembic downgrade 0006_priya_conversations:0005_stage3_tables_hardening --sql
   ```
4. Apply the downgrade only via `MIGRATION_DATABASE_URL` (never `precision_app`), verify table/policy counts, then restart the matching API version.

---

## 4. Configuration / Secret Rollback

- Keep previous non-compromised configuration values recorded inside your secret manager's version history (never in Git).
- If a **compromised** secret caused an incident, **never roll back to the leaked secret** — always issue a fresh secret and rotate forward.
- Rolling back feature flags (`SARVAM_ENABLED=false`, `GEMINI_ENABLED=false`, `AI_FALLBACK_ENABLED=false`, `OCR_ENABLED=false`) allows safe partial degradation without taking the entire workspace offline.

---

## 5. Verification After Any Rollback

1. `GET /health/live` → `200`, `GET /health/ready` → `200`.
2. Verify Alembic head matches expected revision (`SELECT version_num FROM public.alembic_version;`).
3. Confirm authenticated login, project load, and existing data preservation (`source_requests` untouched).
4. Record the rollback timestamp, SHA, reason, and corrective PR link in your release log.
