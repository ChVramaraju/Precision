# Shared JSON Schemas

- **Status:** Directory anchor only — no shared schema artifacts exist yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`), reviewed with affected workstream owners.
- **Canonical boundary:** [ADR-008](../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Language-neutral JSON Schema artifacts (for example, versioned wireframe specs and cross-boundary envelopes) shared without introducing a separate `packages/shared-schemas/` root.

## Boundaries and rules
- Backend Pydantic validation remains authoritative at runtime.
- Version schemas explicitly and validate compatibility before breaking changes.
