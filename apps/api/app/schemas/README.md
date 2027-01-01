# API Schemas

- **Status:** Directory anchor only — no Pydantic models exist yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`).
- **Canonical boundary:** [ADR-008](../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Authoritative Pydantic v2 request/response DTOs, bounded enumerations, and validated internal payload contracts.

## Boundaries and rules
- Runtime validation in this layer is authoritative; publish language-neutral snapshots and examples to [packages/contracts](../../../../packages/contracts/README.md).
- Do not maintain conflicting manual schema definitions across backend and frontend.
- Bound string lengths, list sizes, nesting depth, and enum values for untrusted inputs and AI outputs.
