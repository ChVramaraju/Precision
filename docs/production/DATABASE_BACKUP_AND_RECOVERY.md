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

## 3. Paired `auth.users` + `public` Strict Restore Drill (Verified — ZERO `--disable-triggers`)

### Why `public`-Only Dumps Failed Single-Pass Restore
An earlier drill on `precision_dev_0006_public.dump` (`209,485` bytes) revealed that `public`-only dumps fail single-pass `pg_restore --exit-on-error` with `ERROR: fk_auth_audit_auth_users` because `auth.users(id)` rows live outside `public`. In addition, `pg_dump` ignores `-n public` when `-t auth.users` is supplied on the same command, so a **paired two-archive backup** (`precision_auth_users_<stamp>.dump` + `precision_public_<stamp>.dump`) is required.

### Upgraded Script: `scripts/backup_postgres.ps1`
- Default `-EnvFile` now resolves relative to `$PSScriptRoot\..\apps\api\.env` (no hardcoded developer worktree path).
- New **`-IncludeAuthUsers`** switch captures a paired `pg_dump -t auth.users --data-only -Fc --no-owner --no-acl` archive alongside `precision_public_<stamp>.dump` and records both SHA-256 checksums in the manifest with a `sensitive_pii: true` encryption reminder.

### Verified Full Paired Drill (`2027-01-01`, isolated PG 17 + `PostgreSQL\18\bin\pg_{dump,restore}.exe`)
Executed between two blank scratch databases (`precision_dr_src_scratch` → `precision_dr_dst_scratch`) on local Docker `postgres:17-alpine`:

1. Migrated source scratch DB `0001` → `0006` (`SRC_ALEMBIC_EXIT=0`).
2. Seeded synthetic cross-schema rows (`SEED_EXIT=0`): `2` `auth.users`, `2` `user_profiles`, `1` `user_preferences`, `2` `workspaces`, `2` `workspace_memberships`, `1` `projects`, `1` `assistant_conversations`, `1` `assistant_messages` (Priya), `1` `authentication_audit_events`.
3. Created paired dumps (`DUMP_AUTH_EXIT=0`, `DUMP_PUB_EXIT=0`).
4. Restored into blank target DB with **NO `--disable-triggers`**:
   - `pg_restore --data-only --no-owner --no-acl --exit-on-error auth_users.dump` → **`RESTORE_AUTH_EXIT=0`**
   - `pg_restore --no-owner --no-acl --exit-on-error public.dump` → **`RESTORE_PUB_EXIT=0`**
   - Total elapsed time: **`6,441.6 ms`**
5. Verified target integrity: **`33|112|32|0006_priya_conversations|2|2|1|1|1|2|false/false`**
   - `33` base tables in `public`, `112` RLS policies, **`32/32`** app tables with `ENABLE` + `FORCE ROW LEVEL SECURITY`, head `0006_priya_conversations`.
   - Exact row counts restored: `auth.users=2`, `user_profiles=2`, `projects=1`, `assistant_messages=1`, `authentication_audit_events=1`.
   - **`2` validated foreign-key constraints** on `authentication_audit_events` (incl. `fk_auth_audit_auth_users`).
   - `precision_app`: `rolsuper=false`, `rolbypassrls=false`.
6. Verified post-restore RLS tenant isolation under `SET LOCAL ROLE precision_app`:
   - Bob (`2222...`): `projects=0, priya_messages=0, profiles=1`
   - Alice (`1111...`): `projects=1, priya_messages=1, profiles=1`
7. Both scratch DBs dropped and temporary synthetic dumps deleted (`DR_CLEANUP=OK`).

> **Role grants caveat:** Because `--no-acl` omits object `GRANT` statements for portability, after restoring onto a brand-new database re-apply `precision_app` least-privilege grants from migrations `0003`/`0004`/`0005`/`0006` (or include ACLs when restoring back onto an identical Supabase project).

> **Historical note:** The earlier `precision_dev_0006_public.dump` (`209,485 B`) diagnostic two-pass restore (`--schema-only` exit `0`, `--data-only --disable-triggers` exit `0`) is superseded by the paired strict restore procedure above.

---

## 4. Existing Local Dev Scheduled Backup Status

- **Windows Task Scheduler name:** `Precision-Daily-Local-Backup` (schedule: `03:00 AM` daily, next run `02-01-2027 03:00:30`).
- **Observed status (`2027-01-01`):** `LastRunTime = 30-11-1999 00:00:30`, `LastTaskResult = 267011` (*never executed yet since registration*).
- **Earlier verified archive:** `C:\Users\Cheku\.precision_backups\precision_public_20270101T105244Z.dump` (`245,670` bytes; SHA-256 matched; `pg_restore --list` exit `0`, `33` tables, `112` policies).
- **Important limitation:** `scripts/backup_postgres.ps1 -VerifyRestore` validates archive TOC listing (`pg_restore --list`), **not** a full isolated database restore.

---

## 5. Production Backup & Recovery Procedure

### Creating an Encrypted Off-Host Paired Backup (Including `auth.users` Reference Integrity)
```bash
# Run from a trusted backup job using dedicated read/backup credentials (never commit outputs!)
# IMPORTANT: pg_dump `-t` overrides `-n`, so ALWAYS create two paired archives:
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
pg_dump --format=custom --no-owner --no-acl --table=auth.users --data-only \
  "$BACKUP_DATABASE_URL" -f "precision_auth_users_${STAMP}.dump"
pg_dump --format=custom --no-owner --no-acl --schema=public \
  "$BACKUP_DATABASE_URL" -f "precision_public_${STAMP}.dump"

sha256sum precision_*_"${STAMP}".dump > "precision_${STAMP}.sha256"
# Encrypt BOTH archives (auth.users contains sensitive identity metadata) before off-host upload
age -r "$BACKUP_AGE_PUBLIC_KEY" -o "precision_auth_users_${STAMP}.dump.age" "precision_auth_users_${STAMP}.dump"
age -r "$BACKUP_AGE_PUBLIC_KEY" -o "precision_public_${STAMP}.dump.age" "precision_public_${STAMP}.dump"
```
On Windows dev hosts, run `pwsh/powershell -File scripts/backup_postgres.ps1 -IncludeAuthUsers -VerifyRestore`.

### Quarterly Restore Drill Steps
1. Provision an isolated scratch PostgreSQL 17 instance (never production!).
2. Decrypt backup and verify `sha256sum -c`.
3. Create Supabase `auth` schema stub (if non-Supabase scratch host) and `precision_app` role (`NOBYPASSRLS`).
4. Run `DROP SCHEMA public CASCADE;` then restore `auth.users` + `public` via `pg_restore --no-owner --no-acl --exit-on-error`.
5. Confirm row counts, `33` tables, `112` RLS policies, head `0006_priya_conversations`, and zero orphan FK rows.
6. Run `apps/api/tests/integration/test_auth_db_rls.py` against the restored scratch DB, record elapsed RTO, and destroy scratch DB.
