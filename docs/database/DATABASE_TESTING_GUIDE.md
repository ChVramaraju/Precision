# Precision Database Testing Guide

## Test Tiers

1. **Unit & Handler Tests (`uv run pytest -v`):**
   - `tests/unit/test_config.py`: URL normalization (including `sslmode` → `ssl` for `asyncpg`), CORS/production guards.
   - `tests/unit/test_precision_domain_service.py`: verifies all 27 ORM tables registered, fail-closed `501`, invalid UUID/unsafe storage key rejection (`422`), `APPROVED` deliverable decision provenance, `visual-spec-v1` check, and safe `IntegrityError`/`DataError`/`SQLAlchemyError` mapping (`409`/`422`/`503` without SQL/DSN leaks).
   - `tests/integration/test_auth_flows.py`: mocked JWKS + in-memory repo RBAC isolation, mass-assignment rejection, whitespace-only `display_name`/`locale` rejection (`422`), audit recording.
   - `tests/contract/test_contracts.py`: verifies `packages/contracts/openapi/precision-api-v1.openapi.json` matches live FastAPI routes (`41` paths).
2. **Isolated PostgreSQL Integration Tests (`uv run pytest -m postgres -v`):**
   - `tests/integration/test_api_foundation.py::test_live_postgresql_ping_when_configured`
   - `tests/integration/test_auth_db_rls.py::test_idempotent_concurrent_provisioning_and_rls_isolation`
   - `tests/integration/test_precision_core_postgres.py::test_core_domain_crud_immutability_and_cross_tenant_rls`

## Dedicated Test Database Safety Rules

- **NEVER** point `TEST_DATABASE_URL` at `Precision-dev` or production!
- Database name must contain `test` (or `precision_test`); tests abort otherwise.
- On Supabase, `user_profiles.user_id` references `auth.users(id)`, so random UUID tests must run against a **dedicated plain PostgreSQL 18 test database** using a `NOBYPASSRLS` role (plus admin/owner teardown for `DELETE` cleanup).
- `TEST_DATABASE_URL` is currently **BLANK** in `apps/api/.env`, so all 3 `-m postgres` tests skip honestly until an isolated test DB is provisioned.
