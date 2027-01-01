# Precision Database Migration Guide

## Applied Revision Chain (`Precision-dev`)

1. `0001_auth_identity_and_rls` — 5 identity/workspace/audit tables, initial `precision_current_user_id()`, recursion-safe helpers, `ENABLE`/`FORCE` RLS, 17 policies. *(Historical — never modify.)*
2. `0002_precision_core_rls` — 22 core Precision domain tables, cyclic FKs (`projects.current_blueprint_version_id`, `requirements.approved_by_decision_id`), `precision_is_workspace_writer()`, 8 immutability triggers, `ENABLE`/`FORCE` RLS, 78 policies.
3. `0003_app_role_hardening` — Creates `precision_app` (`NOBYPASSRLS`, no password in SQL), least-privilege table grants across all 27 app tables, removes `TRUNCATE`/`TRIGGER`/`REFERENCES` and audit grants from `authenticated`, restricts `EXECUTE` on helper functions.
4. `0004_rls_fn_sec_definer` — Makes `precision_current_user_id()` `SECURITY DEFINER` (`SET search_path = public, auth`) so `precision_app` never needs `USAGE` on `auth`, revokes `alembic_version` from `anon`/`authenticated`, and grants `precision_app` to `postgres`.
5. `0005_stage3_tables_hardening` — Adds `privacy_requests`, `source_file_extractions`, and `project_comments` with `ENABLE`/`FORCE` RLS, least-privilege `precision_app` grants, revokes default `PUBLIC` `EXECUTE` on the 2 immutability trigger functions, and widens `ck_source_files_valid_storage_provider` reversibly to include `'LOCAL_PRIVATE'`.
6. `0006_priya_conversations` — Adds `assistant_conversations` and `assistant_messages` with strict owner-user + workspace-member `ENABLE`/`FORCE` RLS and `precision_app` grants (`32` app tables, `112` RLS policies total).

> **Historical note on `0001_auth_identity_and_rls`:** Multi-statement `op.execute()` strings were split into single-statement calls for fresh-database `asyncpg` compatibility while preserving identical SQL/DDL semantics and revision ID. Existing environments already stamped at `0004+` are unaffected; do not rewrite already-applied revisions for schema changes.

## Verified Matrix

- **`Precision-dev` (Supabase PostgreSQL 17.12, `ap-south-1`):** Local JSON row backup captured prior to migration (`28` rows across `28` tables). Upgraded `0004 -> 0005 -> 0006` (`exit 0`). Post-audit: `TABLES=32`, `POLICIES=112`, `RLS_BAD=0`, `PUBLIC_FN=0`, `ANON_NEW_GRANTS=0`, existing user/workspace/project rows intact.
- **Isolated `precision_test_17` (Docker `postgres:17-alpine`, PostgreSQL 17.12):** Verified fresh `base -> 0004` + seed row → `0004 -> 0005 -> 0006` → `downgrade 0004` → `upgrade head` (`exit 0` on every step, seed row survived).
- **Isolated `precision_test` (PostgreSQL 18.3):** Verified `0001 -> 0005` round-trip cleanly.

## Running Migrations

- `apps/api/app/db/migrations/env.py` checks **`MIGRATION_DATABASE_URL`** first (privileged `postgres` role for DDL), falling back to `DATABASE_URL` when running against an isolated test DB.
- Keep `DATABASE_URL` pointed at **`precision_app`** (`NOBYPASSRLS`) for FastAPI runtime.
- Never place passwords inside migration files; set `precision_app`'s password out-of-band.
- Each `op.execute()` call must contain **one** SQL statement for `asyncpg` compatibility.
- Keep Alembic revision IDs `<= 32` characters to fit default `alembic_version.version_num VARCHAR(32)`.

```powershell
cd apps/api
uv run alembic current
uv run alembic upgrade head
uv run alembic upgrade head --sql
```
