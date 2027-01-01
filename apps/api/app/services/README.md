# Application Services

- **Status:** Directory anchor only — no service implementation exists yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`).
- **Canonical boundary:** [ADR-008](../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Application use cases, workflow orchestration, transaction boundaries, and coordination across domain rules, repositories, and integration adapters.

## Boundaries and rules
- Enforce workspace and project authorization before mutating or returning records.
- Keep HTTP transport concerns in `app/api/v1/endpoints/` and persistence SQL in `app/repositories/`.
- Treat outputs from `app/integrations/` as untrusted until schema, evidence-span, and deterministic domain validation pass.
- Record actor/role, timestamp, rationale, and affected blueprint version for client decisions.
