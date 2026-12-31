# Persistence Repositories

- **Status:** Directory anchor only — no repository implementation exists yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`), coordinated with Nikhil Yadav Daddala (`nikhil/db`).
- **Canonical boundary:** [ADR-008](../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Persistence interfaces and query implementations mediating between application services and database models.

## Boundaries and rules
- Database models and versioned migrations belong under `apps/api/app/db/{models,migrations}/` and are owned by `nikhil/db` (PR #4); do not create competing top-level `database/` roots.
- Scope all queries explicitly to authorized workspace/project boundaries.
- Do not leak ORM objects directly as API responses; map to schemas in `app/schemas/`.
