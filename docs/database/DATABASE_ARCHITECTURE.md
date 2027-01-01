# Precision Database Architecture

- **Engine:** PostgreSQL (`17.12` on Supabase `Precision-dev`, project ref `naqkcmraefhpnbkubual`, region South Asia Mumbai; compatible with PostgreSQL 18).
- **ORM & Driver:** SQLAlchemy 2.1 (async) + `asyncpg` over IPv4 Session Pooler (`aws-0-ap-south-1.pooler.supabase.com:5432`, `ssl=require`).
- **Migration Tool:** Alembic (`0001_auth_identity_and_rls` → `0002_precision_core_schema_and_rls` → `0003_precision_app_role_and_hardened_grants` → `0004_rls_fn_sec_definer` → `0005_stage3_tables_hardening` → `0006_priya_conversations`).
- **Authentication Authority:** Supabase Auth (`auth.users`) is the sole identity provider. Precision application tables never store passwords, password hashes, access/refresh tokens, auth codes, or OAuth secrets.

## Layered Separation of Duty

1. **Supabase Auth (`auth.users`):** Handles Google OAuth PKCE, email/password credentials, verification, recovery, refresh tokens, and sign-out.
2. **FastAPI Runtime (`DATABASE_URL` → `precision_app`):** Connects directly through Supabase Session Pooler as dedicated `NOBYPASSRLS` role **`precision_app`**. Every transaction invokes `apply_rls_user_context(session, user_id)` (`SELECT set_config('app.current_user_id', :uid, true)`), binding the verified JWT UUID transaction-locally (`is_local = true`).
3. **Migration Runner (`MIGRATION_DATABASE_URL` → `postgres`):** Reserved strictly for Alembic DDL and schema maintenance. `apps/api/app/db/migrations/env.py` prioritizes `MIGRATION_DATABASE_URL` over `DATABASE_URL`.
4. **PostgreSQL Row Level Security:** All **32** application tables (`33` public tables including `alembic_version`) enforce `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` with **112** live policies.

## Domain Boundaries (32 Application Tables)

- **Identity & Audit (5, `0001`):** `user_profiles`, `user_preferences`, `workspaces`, `workspace_memberships`, `authentication_audit_events`.
- **Workspace & Projects (2, `0002`):** `workspace_invitations`, `projects`.
- **Source Intake (2, `0002`):** `source_requests` (verbatim immutable), `source_files` (safe object-storage keys only).
- **Analysis & Requirements (5, `0002`):** `analysis_runs`, `requirements` (`CONFIRMED`/`UNCLEAR`/`MISSING`), `evidence_spans` (`UNICODE_CODEPOINT`), `requirement_gaps`, `requirement_dependencies`.
- **Clarification & Architecture (3, `0002`):** `clarification_questions` (anti-fabrication check constraint), `architecture_nodes` (`PROPOSED`/`ACCEPTED`/`EDITED`/`REJECTED`), `architecture_edges`.
- **Preview & Decisions (2, `0002`):** `visual_preview_specs` (`visual-spec-v1` JSON only, <= 64 KiB, depth <= 8), `decisions` (attributed multi-axis impact).
- **Blueprint, Brief, Delivery & History (8, `0002`):** `blueprint_versions`, `blueprint_links`, `briefs`, `brief_sections` (9-section baseline), `deliverables` (`APPROVED` vs `PROPOSED`), `export_artifacts`, `entity_versions`, `activity_events`.

## Immutability Guarantees

Database-level triggers enforce immutability independent of application code:
- `source_requests`: `trg_source_requests_immutable_text` blocks modifying `original_text` or `content_sha256`; `trg_source_requests_no_delete` blocks deletes.
- `blueprint_versions`, `entity_versions`, `activity_events`: `BEFORE UPDATE OR DELETE` triggers reject mutation (`ERRCODE = 'check_violation'`). Restoring a historical version always inserts a new row referencing `restored_from_version_id`.
- **Privacy, Extractions & Collaboration (3, `0005`):** `privacy_requests`, `source_file_extractions`, `project_comments`.
- **Priya Assistant Persistence (2, `0006`):** `assistant_conversations`, `assistant_messages`.
