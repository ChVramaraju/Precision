# Precision Database Security

## Verified Live Security Posture (`Precision-dev`, `0006_priya_conversations`)

- **Runtime role:** FastAPI connects directly via IPv4 Session Pooler as **`precision_app.naqkcmraefhpnbkubual`** with:
  - `rolsuper = false`, `rolbypassrls = false`, `rolcanlogin = true`, `rolcreatedb = false`, `rolcreaterole = false`, `rolinherit = false`, `rolreplication = false`.
- **RLS coverage:** **32/32** application tables (`33` public tables including `alembic_version`) enforce `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` with **112** active policies (`17` identity + `78` core domain + `17` Stage 3 & Priya tables from `0005`–`0006`).
- **No-context check:** Querying `public.user_profiles` directly as `precision_app` without `app.current_user_id` returns **`0` rows**.
- **Public table privilege audit:**
  - `anon`: **`0` grants** across all 28 `public` tables (including `alembic_version`).
  - `authenticated`: **`0` `TRUNCATE`, `TRIGGER`, or `REFERENCES` grants** across all 28 `public` tables, and **`0` grants** on `authentication_audit_events`.
  - `precision_app`: zero `TRUNCATE`, `TRIGGER`, or `REFERENCES` grants; `authentication_audit_events` = `INSERT` only; `source_requests`, `blueprint_versions`, `entity_versions`, `activity_events` = `INSERT, SELECT` only.
- **`SECURITY DEFINER` helpers:**
  - `public.precision_current_user_id()` (`SET search_path = public, auth`): allows RLS policies to read `auth.uid()` / `app.current_user_id` **without** granting `precision_app` direct access to Supabase's `auth` schema.
  - `public.precision_is_workspace_member(uuid)`, `public.precision_is_workspace_admin(uuid)`, `public.precision_is_workspace_writer(uuid)` (`SET search_path = public`): prevent RLS recursion while restricting `EXECUTE` away from `PUBLIC`/`anon`.
- **Transaction-local context binding:** `apply_rls_user_context()` executes `SELECT set_config('app.current_user_id', :uid, true)` (`is_local => true`), so pooled connections reset cleanly on `COMMIT` / `ROLLBACK`.
- **Password hygiene:** The `precision_app` password is randomly generated locally via `secrets.token_urlsafe(32)`, never printed or committed, and stored only in git-ignored `apps/api/.env`. The previously shared `postgres` password must remain rotated in Supabase Dashboard.
- **No Supabase service-role bypass:** FastAPI never uses `SUPABASE_SERVICE_ROLE_KEY` for user requests.
