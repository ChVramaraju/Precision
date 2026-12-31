# Precision API

Backend application workspace, owned by the backend workstream with database and AI subareas maintained by their respective owners.

## Planned stack
Python 3.13, FastAPI, Pydantic v2, SQLAlchemy and PostgreSQL. Confirm exact dependency versions and sync/async strategy before implementation.

## Source layout
- `app/api/v1/endpoints`: HTTP routes.
- `app/core`: settings, security and dependency wiring.
- `app/domain`: domain entities, rules and invariants.
- `app/schemas`: validated request/response DTOs.
- `app/services`: application use cases.
- `app/repositories`: persistence access.
- `app/db/models` and `app/db/migrations`: models and migrations.
- `app/integrations`: AI, document and storage adapters.
- `app/workers`: asynchronous jobs.
- `app/observability`: safe telemetry setup.
- `tests`: backend tests.

Routes stay thin. Domain rules do not depend on FastAPI. Enforce workspace authorization server-side. Use migrations for schema changes and never commit secrets.
