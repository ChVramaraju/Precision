# Precision Authentication — Database Handoff (`nikhil/db`)

- **Owner:** Nikhil Yadav Daddala (`nikhil/db`, PR #4)
- **Target location:** `apps/api/app/db/models/` and `apps/api/app/db/migrations/` (per [ADR-008](../architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md))
- **Status:** Draft SQLAlchemy models, portable Alembic migration (`0001_auth_identity_and_rls`), and async repositories are implemented locally on `ramaraju/backend` for coordinated review with `nikhil/db`. **Migrations have NOT been applied to any live PostgreSQL or Supabase database yet.**
- **Authentication authority:** Supabase Auth (`auth.users`). **Never** store passwords, refresh tokens, access tokens, or OAuth secrets in Precision application tables.

---

## 1. Required Application Entities

All tables use `UUID` primary keys, `timestamptz` UTC timestamps, and `auth.users(id)` strictly as the external identity reference (cascade or restrict policy finalized during migration review).

### A. `user_profiles`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `user_id` | `uuid` | `PRIMARY KEY`, `REFERENCES auth.users(id) ON DELETE CASCADE` | Stable Supabase Auth user ID |
| `display_name` | `text` | `NOT NULL`, `CHECK (char_length(display_name) BETWEEN 1 AND 120)` | Editable via `PATCH /api/v1/auth/profile` |
| `avatar_url` | `text` | `NULL`, `CHECK (avatar_url IS NULL OR avatar_url LIKE 'https://%')` | Optional HTTPS URL only |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | UTC |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Maintained via app or trigger |

### B. `user_preferences`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `user_id` | `uuid` | `PRIMARY KEY`, `REFERENCES user_profiles(user_id) ON DELETE CASCADE` | 1:1 with profile |
| `theme` | `text` | `NOT NULL DEFAULT 'system'`, `CHECK (theme IN ('system','dark','light'))` | Matches `UserPreferencesDTO` |
| `locale` | `text` | `NOT NULL DEFAULT 'en'`, `CHECK (char_length(locale) BETWEEN 2 AND 16)` | Extensible beyond English |
| `email_notifications` | `boolean` | `NOT NULL DEFAULT true` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

### C. `workspaces`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Tenant isolation root |
| `name` | `text` | `NOT NULL`, `CHECK (char_length(name) BETWEEN 1 AND 160)` | |
| `slug` | `text` | `NOT NULL UNIQUE` | URL-safe slug |
| `created_by` | `uuid` | `NOT NULL REFERENCES auth.users(id)` | Creator attribution |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

### D. `workspace_memberships`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `workspace_id` | `uuid` | `NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE` | |
| `user_id` | `uuid` | `NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE` | |
| `role` | `text` | `NOT NULL`, `CHECK (role IN ('OWNER','ADMIN','EDITOR','VIEWER'))` | Matches `WorkspaceRole` enum |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| **Unique** | | `UNIQUE (workspace_id, user_id)` | Prevents duplicate membership |
| **Index** | | `CREATE INDEX ix_workspace_memberships_user_id ON workspace_memberships(user_id)` | Fast `/api/v1/auth/me` lookups |

### E. `authentication_audit_events`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Append-only |
| `user_id` | `uuid` | `NULL REFERENCES auth.users(id) ON DELETE SET NULL` | Preserves audit if user deleted |
| `workspace_id` | `uuid` | `NULL REFERENCES workspaces(id) ON DELETE SET NULL` | Optional scope |
| `event_type` | `text` | `NOT NULL` | e.g. `PROFILE_UPDATED`, `LOGOUT_REQUESTED`, `AUTHZ_DENIED` |
| `provider` | `text` | `NULL` | `google` / `email` only — **never tokens** |
| `outcome` | `text` | `NOT NULL`, `CHECK (outcome IN ('SUCCESS','DENIED','ERROR'))` | |
| `request_id` | `text` | `NULL` | Correlation ID from `X-Request-ID` |
| `occurred_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| **Index** | | `CREATE INDEX ix_auth_audit_user_time ON authentication_audit_events(user_id, occurred_at DESC)` | |

> **Forbidden columns:** Never store `password`, `password_hash`, `access_token`, `refresh_token`, `id_token`, `authorization_code`, `oauth_secret`, or session cookies in any table above.

---

## 2. Row Level Security (RLS) Policies

Enable RLS on every table above (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`).

```sql
-- user_profiles: users see and update only their own row
CREATE POLICY profiles_select_own ON user_profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY profiles_insert_own ON user_profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY profiles_update_own ON user_profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- user_preferences: users see and update only their own row
CREATE POLICY preferences_rw_own ON user_preferences
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- workspaces: visible only to members
CREATE POLICY workspaces_select_member ON workspaces
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM workspace_memberships m
      WHERE m.workspace_id = workspaces.id
        AND m.user_id = auth.uid()
    )
  );

-- workspace_memberships: members see their own memberships or workspaces they administer
CREATE POLICY memberships_select_self_or_admin ON workspace_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM workspace_memberships m
      WHERE m.workspace_id = workspace_memberships.workspace_id
        AND m.user_id = auth.uid()
        AND m.role IN ('OWNER', 'ADMIN')
    )
  );

-- Only OWNER / ADMIN may insert/update/delete memberships (prevent self role escalation)
CREATE POLICY memberships_manage_admin ON workspace_memberships
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM workspace_memberships m
      WHERE m.workspace_id = workspace_memberships.workspace_id
        AND m.user_id = auth.uid()
        AND m.role IN ('OWNER', 'ADMIN')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspace_memberships m
      WHERE m.workspace_id = workspace_memberships.workspace_id
        AND m.user_id = auth.uid()
        AND m.role IN ('OWNER', 'ADMIN')
    )
  );

-- authentication_audit_events: append via backend only; users cannot read or tamper
CREATE POLICY audit_deny_direct_client ON authentication_audit_events
  FOR ALL TO authenticated
  USING (false)
  WITH CHECK (false);
```

> **Privileged backend connection warning:** If FastAPI connects with a PostgreSQL role that bypasses RLS (e.g., `postgres` or `service_role`), **RLS does not automatically protect backend queries.** FastAPI enforces all authorization independently via `AuthService` + `WorkspaceRole` checks, and `apps/api` must never use `SUPABASE_SERVICE_ROLE_KEY` in the browser or for ordinary user authentication. If pooled connections set `request.jwt.claim.sub` via `SET LOCAL`, test transaction-pooler reset behavior thoroughly.

---

## 3. Auto-Provisioning Strategy (Coordinated Review Needed)

Pick one reviewed option with Ramaraju and Nikhil:
1. **Recommended:** FastAPI calls an idempotent `ensure_user_and_personal_workspace(user_id, display_name)` inside a single transaction on first authenticated `/api/v1/auth/me` (explicit, observable, testable outside Postgres triggers).
2. **Alternative:** PostgreSQL `AFTER INSERT ON auth.users` trigger creating `user_profiles`, `user_preferences`, personal `workspaces`, and `OWNER` row in `workspace_memberships`.

---

## 4. Required Cross-Tenant RLS Tests (`nikhil/db`)

1. User A (`auth.uid() = A`) reads/updates User A's `user_profiles` row → **ALLOWED**.
2. User A reads/updates User B's `user_profiles` row → **0 rows / DENIED**.
3. User A reads Workspace B (not a member) → **0 rows / DENIED**.
4. User A (`VIEWER`) attempts to update own role to `OWNER` in `workspace_memberships` → **DENIED**.
5. Anonymous (`anon` role) attempts `SELECT` on any of the 5 tables → **DENIED**.
6. Duplicate `(workspace_id, user_id)` insert → **UNIQUE VIOLATION**.
7. Invalid `role` or `http://` `avatar_url` → **CHECK VIOLATION**.
8. User attempts `INSERT/UPDATE/DELETE/SELECT` on `authentication_audit_events` directly → **DENIED**.

---

## 5. Backend Adapter Integration Points

Once migrations land, implement concrete SQLAlchemy adapters satisfying `AuthProfileRepositoryPort` and `AuthAuditPort` in [auth_ports.py](../../apps/api/app/repositories/auth_ports.py) and swap them into `get_auth_profile_repository_dep` / `get_auth_audit_repository_dep` in [dependencies.py](../../apps/api/app/core/dependencies.py).
