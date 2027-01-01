# API Core

- **Status:** Directory anchor only — no runtime code exists yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`).
- **Canonical boundary:** [ADR-008](../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Application configuration, security primitives, authentication/authorization helpers, and FastAPI dependency wiring.

## Boundaries and rules
- Read configuration from environment variables with explicit validation; never hardcode or log secrets.
- Keep server-side credentials isolated from client bundles and error responses.
- Provide explicit dependencies for settings, database sessions, auth context, and integration adapters.
