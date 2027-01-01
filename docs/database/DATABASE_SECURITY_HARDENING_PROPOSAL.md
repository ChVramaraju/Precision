# Database Security Hardening Proposal — `NOBYPASSRLS` Application Role & Least-Privilege Grants

> **HISTORICAL DRAFT NOTICE (Updated 2027-01-01 — Phase 3 Audit):** The original proposal below targeted an earlier 5-table baseline (`0002_hardened_grants_and_app_role`). Subsequent approved migrations **`0002_precision_core_rls`** (22 core tables + 78 RLS policies + 8 immutability triggers), **`0003_app_role_hardening`** (`precision_app` `NOBYPASSRLS` role + least-privilege grants across all 27 application tables), and **`0004_rls_fn_sec_definer`** (`precision_current_user_id()` `SECURITY DEFINER` + `alembic_version` revoke) have since been **applied live on `Precision-dev`**. Preserved below for audit history; see [DATABASE_SECURITY.md](DATABASE_SECURITY.md) and [DATABASE_MIGRATION_GUIDE.md](DATABASE_MIGRATION_GUIDE.md) for current live state.

- **Status (historical):** Superseded by applied migrations `0003_app_role_hardening` and `0004_rls_fn_sec_definer`.
- **Target migration (future, after approval):** `0002_hardened_grants_and_app_role` (intentionally kept out of `apps/api/app/db/migrations/versions/` so `alembic upgrade head` cannot apply it prematurely).
- **Existing baseline preserved:** Migration `0001_auth_identity_and_rls` and all **17** existing RLS policies remain unchanged.

---

## 1. Live Findings on `Precision-dev` (Read-Only Verified)

Read-only SQL inspection against `Precision-dev` (`naqkcmraefhpnbkubual`) confirmed:

### A. Role `BYPASSRLS` attributes (`pg_roles`)

| Role | `rolsuper` | `rolbypassrls` | Implication |
|---|---|---|---|
| `anon` | `false` | `false` | Subject to RLS; currently has **0** grants on all 5 identity tables. |
| `authenticated` | `false` | `false` | Subject to RLS, **except** non-row-level privileges like `TRUNCATE`. |
| `authenticator` | `false` | `false` | PostgREST gateway role; switches into `anon`/`authenticated`. |
| **`postgres`** | `false` | **`true`** | **Overrides `FORCE ROW LEVEL SECURITY`.** |
| **`service_role`** | `false` | **`true`** | **Overrides `FORCE ROW LEVEL SECURITY`.** |

Because PostgreSQL evaluates `BYPASSRLS` **before** `ENABLE`/`FORCE ROW LEVEL SECURITY`:
- If FastAPI connects through Supabase's default pooler user (`postgres.naqkcmraefhpnbkubual`), **RLS policies do not filter or block FastAPI queries.**
- Application-layer enforcement (`AuthService` + `WorkspaceRole` checks + `WHERE user_id = ...`) remains mandatory regardless, and connection-layer RLS enforcement requires a **`NOBYPASSRLS`** role.

### B. Excessive default `authenticated` table privileges (`information_schema.role_table_grants`)

| Table | `anon` grants | `authenticated` grants (current default) | Risk |
|---|---|---|---|
| `user_profiles` | *(none)* | `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE` | `TRUNCATE` bypasses RLS completely; `TRIGGER`/`REFERENCES`/`DELETE` are unnecessary for clients. |
| `user_preferences` | *(none)* | `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE` | Same as above. |
| `workspaces` | *(none)* | `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE` | Same as above. |
| `workspace_memberships` | *(none)* | `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE` | `TRUNCATE`/`TRIGGER`/`REFERENCES` are unnecessary (`DELETE` is needed only if admins remove members via PostgREST). |
| `authentication_audit_events` | *(none)* | `DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE` | Audit events must be append-only and never readable, updatable, deletable, or truncatable by clients. |

### C. `SECURITY DEFINER` helper functions

`public.precision_is_workspace_member(uuid)` and `public.precision_is_workspace_admin(uuid)` are owned by the migration runner (`postgres`, `rolbypassrls = true`) and pin `SET search_path = public` (good against search-path hijacking). However, PostgreSQL grants `EXECUTE` to `PUBLIC` by default, so `anon` should have `EXECUTE` explicitly revoked.

---

## 2. Dedicated `NOBYPASSRLS` Application Role Design

Use two distinct database identities with strict separation of duty:

| Connection | Role | Purpose | Privileges |
|---|---|---|---|
| **Migrations / admin maintenance only** | `postgres` (or dedicated migration role) | `alembic upgrade head`, schema DDL, test harness teardown | Schema owner (`BYPASSRLS`), never used in runtime API serving. |
| **FastAPI runtime (`DATABASE_URL`)** | **`precision_app`** | Normal authenticated API requests | `LOGIN`, `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOINHERIT`, `NOREPLICATION`, **`NOBYPASSRLS`**, least-privilege table grants only. |

### Compatibility checks for `precision_app`
1. **RLS context binding:** Every transaction in `SqlAlchemyAuthProfileRepository` and `SqlAlchemyAuthAuditRepository` calls `apply_rls_user_context(session, user_id)` → `SELECT set_config('app.current_user_id', :uid, true)` (`is_local = true`).
   - Because `precision_app` has `NOBYPASSRLS = true` (and is not table owner), all 17 existing RLS policies actively enforce tenant isolation on `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
   - `is_local = true` automatically resets `app.current_user_id` on `COMMIT` / `ROLLBACK`, preventing identity leakage across pooled connections.
2. **Existing provisioning path (`ensure_provisioned()`):**
   - `INSERT user_profiles` → allowed by `profiles_insert_own`.
   - `INSERT user_preferences` → allowed by `preferences_insert_own`.
   - `INSERT workspaces` → allowed by `workspaces_insert_own`.
   - `SELECT workspaces.id` → allowed by `workspaces_select_member`.
   - `INSERT workspace_memberships` → allowed by `memberships_insert_personal_owner_or_admin`.
   - `INSERT authentication_audit_events` → allowed by `audit_insert_self_only` (non-null `user_id = precision_current_user_id()`).
3. **Helper recursion safety:** `precision_is_workspace_member` and `precision_is_workspace_admin` remain owned by `postgres` (`SECURITY DEFINER`, `SET search_path = public`), so RLS policies calling them do not recurse even when invoked by `precision_app`.
4. **Supabase Pooler (`Supavisor`) routing:** Verify in Supabase docs/dashboard before cutting over whether custom Postgres roles connect cleanly via `precision_app.naqkcmraefhpnbkubual@aws-0-ap-south-1.pooler.supabase.com:5432` (Session Pooler) or require direct IPv6/Supavisor allowlisting.
   - **Important:** For `Transaction Pooler` (port `6543`), `asyncpg` prepared statements must be disabled (`statement_cache_size=0`); `Session Pooler` (port `5432`) supports normal `asyncpg` prepared statements and `SET LOCAL` per transaction.
5. **Test suite implication (`apps/api/tests/integration/test_auth_db_rls.py`):**
   - Running `test_idempotent_concurrent_provisioning_and_rls_isolation` against a **`postgres` (`BYPASSRLS`)** role fails the isolation assertion (Bob sees Alice's row).
   - Running against Supabase `Precision-dev` fails `fk_user_profiles_auth_users` for random UUIDs not in `auth.users`.
   - Therefore, run `pytest -m postgres -v` against a **dedicated plain PostgreSQL 18 test database** using a `NOBYPASSRLS` test role for queries (plus a separate admin/owner cleanup connection for `DELETE` teardown in `finally:`, since `user_profiles` intentionally has no client `DELETE` policy).

---

## 3. Proposed Migration SQL (`0002_hardened_grants_and_app_role` — DRAFT, DO NOT RUN UNAPPROVED)

> **Never place passwords in SQL migrations or Git.** Set the password for `precision_app` out-of-band in a secure SQL session (or secret manager) only after explicit owner approval.

### Upgrade (reviewed draft)

```sql
BEGIN;

-- 1. Create dedicated non-privileged runtime role (idempotent, no password in migration).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'precision_app') THEN
        CREATE ROLE precision_app
            LOGIN
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            NOINHERIT
            NOREPLICATION
            NOBYPASSRLS;
    END IF;
END $$;

-- 2. Schema usage only (no CREATE on public).
GRANT USAGE ON SCHEMA public TO precision_app;

-- 3. Explicit least-privilege table grants for FastAPI runtime role.
REVOKE ALL ON
    public.user_profiles,
    public.user_preferences,
    public.workspaces,
    public.workspace_memberships,
    public.authentication_audit_events
FROM precision_app;

GRANT SELECT, INSERT, UPDATE ON
    public.user_profiles,
    public.user_preferences,
    public.workspaces
TO precision_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.workspace_memberships
TO precision_app;

-- Audit log is strictly append-only (no SELECT/UPDATE/DELETE/TRUNCATE).
GRANT INSERT ON public.authentication_audit_events TO precision_app;

-- 4. Harden default Supabase `authenticated` role grants (RLS remains unchanged!).
REVOKE TRUNCATE, TRIGGER, REFERENCES, DELETE ON
    public.user_profiles,
    public.user_preferences,
    public.workspaces
FROM authenticated;

REVOKE TRUNCATE, TRIGGER, REFERENCES ON
    public.workspace_memberships
FROM authenticated;

-- Audit events should be written via FastAPI (`precision_app`), never mutated/read by clients.
REVOKE ALL ON public.authentication_audit_events FROM authenticated;

-- 5. Defense-in-depth: ensure `anon` has zero grants on identity tables.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON
            public.user_profiles,
            public.user_preferences,
            public.workspaces,
            public.workspace_memberships,
            public.authentication_audit_events
        FROM anon;
    END IF;
END $$;

-- 6. Restrict SECURITY DEFINER helper execution to trusted caller roles.
REVOKE ALL ON FUNCTION public.precision_current_user_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.precision_is_workspace_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.precision_is_workspace_admin(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.precision_current_user_id() TO authenticated, precision_app;
GRANT EXECUTE ON FUNCTION public.precision_is_workspace_member(uuid) TO authenticated, precision_app;
GRANT EXECUTE ON FUNCTION public.precision_is_workspace_admin(uuid) TO authenticated, precision_app;

COMMIT;
```

### Downgrade (reviewed draft)

```sql
BEGIN;

-- Restore function execute defaults only if rolling back.
GRANT EXECUTE ON FUNCTION public.precision_current_user_id() TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.precision_is_workspace_member(uuid) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.precision_is_workspace_admin(uuid) TO PUBLIC;

-- Restore Supabase default authenticated grants (only if required by rollback plan).
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON
    public.user_profiles,
    public.user_preferences,
    public.workspaces,
    public.workspace_memberships,
    public.authentication_audit_events
TO authenticated;

REVOKE ALL ON
    public.user_profiles,
    public.user_preferences,
    public.workspaces,
    public.workspace_memberships,
    public.authentication_audit_events
FROM precision_app;

-- Keep precision_app role removal manual so active connections/secrets are never disrupted unexpectedly.
COMMIT;
```

### Verification queries after approved rollout

```sql
SELECT rolname, rolsuper, rolbypassrls, rolcanlogin, rolcreatedb, rolcreaterole
FROM pg_roles
WHERE rolname IN ('postgres', 'authenticated', 'anon', 'precision_app')
ORDER BY rolname;

SELECT table_name, grantee, string_agg(privilege_type, ',' ORDER BY privilege_type) AS privs
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated', 'precision_app')
  AND table_name IN (
      'user_profiles','user_preferences','workspaces',
      'workspace_memberships','authentication_audit_events'
  )
GROUP BY table_name, grantee
ORDER BY table_name, grantee;

-- Confirm all 17 RLS policies remain intact.
SELECT tablename, count(*) AS policy_count
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;
```

---

## 4. Explicit Approval Checklist Before Executing

- [ ] Confirm whether FastAPI will connect via a custom `precision_app` role on Supabase Session Pooler (verify role support on `aws-0-ap-south-1.pooler.supabase.com:5432`) or remain on `postgres` with explicit backend-only authorization until dedicated hosting.
- [ ] Approve revoking `TRUNCATE`, `TRIGGER`, `REFERENCES`, and unnecessary `DELETE`/`audit` grants from `authenticated`.
- [ ] Approve confirming no client code writes directly to `authentication_audit_events` via PostgREST (`REVOKE ALL ... FROM authenticated`).
- [ ] Generate and store `precision_app`'s password privately outside Git (never inside migrations or chat).
- [ ] Re-verify `ensure_provisioned()`, `GET/PATCH /api/v1/auth/profile`, `GET /api/v1/auth/permissions`, and `POST /api/v1/auth/logout` under `precision_app` (`NOBYPASSRLS`) end-to-end.
