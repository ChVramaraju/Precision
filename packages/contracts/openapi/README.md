# OpenAPI Snapshots

- **Status:** Directory anchor only — no OpenAPI document has been published yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`), reviewed with `sanjeeth/frontend` and `nikhil/db`.
- **Canonical boundary:** [ADR-008](../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Versioned, language-neutral OpenAPI specifications exported from the authoritative backend Pydantic schemas (`apps/api/app/schemas/`).

## Boundaries and rules
- Do not hand-edit generated snapshots without updating the authoritative backend contract.
- Breaking changes require coordinated review across frontend, backend, and database owners.
