# Precision — Database Backup and Recovery Guide

**Date:** 2027-01-01
**Schema Head:** `0006_priya_conversations` (`32` application tables + `alembic_version` = `33` base tables in `public`; `112` RLS policies; `8` immutability triggers; `precision_app` `NOBYPASSRLS`)

---

## 1. Recovery Objectives & Backup Strategy

| Environment | Target RPO | Target RTO | Current Status |
|---|---|---|---|
| **Local dev (`precision-dev`)** | `24h` (daily logical dump) | `1–2h` | **Local-only scheduled task `Ready` (never executed yet)** |
| **Production (`precision-prod`, target)** | `≤ 5 min` (PITR) + `24h` off-host dump | `≤ 30 min` | **Owner action required before paid launch** |

### Production Backup Requirements (Complete Scope)
A logical `pg_dump -n public` alone is **not** a complete disaster-recovery backup! Production MUST back up all four components:
1. **PostgreSQL database (`public` + `auth.users`):** Enable **Supabase Pro Point-in-Time Recovery (PITR)** *and* run a nightly encrypted logical dump uploaded to off-host object storage (separate cloud account/bucket with lifecycle retention).
2. **Supabase Storage (`precision-sources`):** Sync/replicate private uploaded documents to a separate encrypted backup bucket (`rclone`/S3 replication).
3. **Supabase Auth / OAuth configuration:** Export Redirect URLs, Site URL, Google OAuth provider metadata (excluding secrets kept in password manager/vault), and JWT signing configuration.
4. **Application secrets:** Stored versioned in a secret manager (1Password/Bitwarden/Vault/cloud KMS), never inside DB dumps or Git.

### Retention Policy (Target)
- Daily encrypted logical backups: `30` days.
- Weekly snapshots: `12` weeks.
- Monthly archival snapshots: `12` months.
- Local dev backup script (`scripts/backup_postgres.ps1`): `-KeepDays 7`.

---

## 2. Fresh Alembic Migration Drill (Verified on Isolated PG 17)

Executed against a brand-new empty scratch database on local Docker `postgres:17-alpine` (`127.0.0.1:54398`):

| Step | Command | Result |
|---|---|---|
| Fresh migrate `0001` → `0006` | `uv run alembic upgrade head` | **Exit `0` (`10,143.6 ms`)** |
| Idempotency re-run | `uv run alembic upgrade head` | **Exit `0` (clean no-op)** |
| Schema & policy audit | `SELECT ...` | **`33` base tables, `112` RLS policies, head `0006_priya_conversations`** |
| Scratch cleanup | `DROP DATABASE ...` | **Dropped cleanly (`True`)** |

---

## 3. Isolated `pg_restore` Drill (Actual Result & Critical Caveat!)

Executed on `2027-01-01` using **`C:\Program Files\PostgreSQL\18\bin\pg_restore.exe`** against a fresh scratch database on `postgres:17-alpine` (`precision_pg17_test`), using scratch backup [`precision_dev_0006_public.dump`](file:///C:/Users/Cheku/.gemini/antigravity/brain/7760c9c2-c042-4e3d-8fb9-83fda0238f67/scratch/precision_dev_0006_public.dump) (`209,485` bytes, `435` TOC lines, `33` `TABLE DATA` entries).

### Findings
1. **Default `public` schema collision:** Because the dump was created with `-n public`, it includes `CREATE SCHEMA public;`. Restoring into a freshly created PostgreSQL database requires `DROP SCHEMA public CASCADE;` first (after creating `auth` stubs on non-Supabase PostgreSQL).
2. **Cross-schema FK discovery (`RESTORE_EXIT=1` on single-pass strict restore):**
   - Full single-pass `pg_restore --no-owner --no-acl --exit-on-error` failed in `8,821.7 ms` with:
     ```text
     ERROR: insert or update on table "authentication_audit_events" violates foreign key constraint "fk_auth_audit_auth_users"
     DETAIL: Key (user_id)=(46eaa5dd-e415-421f-99d3-def0b2fc1cc5) is not present in table "users".
     ```
   - **Why this matters:** A `public`-only dump **cannot** satisfy foreign-key constraints against `auth.users(id)` when restored onto a blank PostgreSQL server without restoring `auth.users` rows first!
3. **Diagnostic two-pass restore (verified intact archive data & schema):**
   - Pass 1: `pg_restore --no-owner --no-acl --schema-only --exit-on-error` → **Exit `0`**
   - Pass 2: `pg_restore --no-owner --no-acl --data-only --disable-triggers --exit-on-error` → **Exit `0`**
   - Restored state verified: **`33` base tables, `112` RLS policies, head `0006_priya_conversations`, `1` `user_profiles`, `1` `projects`** (`0` requirements, `0` assistant_messages in that pre-demo dump snapshot).
   - Scratch database dropped cleanly (`SCRATCH_DROP_EXIT=0`).

> **Warning:** `--disable-triggers` is **diagnostic-only** for verifying a `public`-only archive on non-Supabase PG. Never use `--disable-triggers` to declare production recovery complete unless `auth.users` has been restored first and all foreign keys are validated (`ALTER TABLE ... VALIDATE CONSTRAINT ...` or `SELECT` orphan checks).

---

## 4. Existing Local Dev Scheduled Backup Status

- **Windows Task Scheduler name:** `Precision-Daily-Local-Backup` (schedule: `03:00 AM` daily, next run `02-01-2027 03:00:30`).
- **Observed status (`2027-01-01`):** `LastRunTime = 30-11-1999 00:00:30`, `LastTaskResult = 267011` (*never executed yet since registration*).
- **Earlier verified archive:** `C:\Users\Cheku\.precision_backups\precision_public_20270101T105244Z.dump` (`245,670` bytes; SHA-256 matched; `pg_restore --list` exit `0`, `33` tables, `112` policies).
- **Important limitation:** `scripts/backup_postgres.ps1 -VerifyRestore` validates archive TOC listing (`pg_restore --list`), **not** a full isolated database restore.

---

## 5. Production Backup & Recovery Procedure

### Creating an Encrypted Off-Host Backup (Including `auth.users` Reference Integrity)
```bash
# Run from a trusted backup job using dedicated read/backup credentials (never commit outputs!)
pg_dump --format=custom --no-owner --no-acl \
  --schema=public --table=auth.users \
  "$BACKUP_DATABASE_URL" > "precision_$(date -u +%Y%m%dT%H%M%SZ).dump"

sha256sum precision_*.dump > precision_*.dump.sha256
# Encrypt with age or GPG using offline recovery key, then upload to off-host private bucket
age -r "$BACKUP_AGE_PUBLIC_KEY" -o precision_backup.dump.age precision_*.dump
```

### Quarterly Restore Drill Steps
1. Provision an isolated scratch PostgreSQL 17 instance (never production!).
2. Decrypt backup and verify `sha256sum -c`.
3. Create Supabase `auth` schema stub (if non-Supabase scratch host) and `precision_app` role (`NOBYPASSRLS`).
4. Run `DROP SCHEMA public CASCADE;` then restore `auth.users` + `public` via `pg_restore --no-owner --no-acl --exit-on-error`.
5. Confirm row counts, `33` tables, `112` RLS policies, head `0006_priya_conversations`, and zero orphan FK rows.
6. Run `apps/api/tests/integration/test_auth_db_rls.py` against the restored scratch DB, record elapsed RTO, and destroy scratch DB.
