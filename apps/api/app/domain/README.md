# Domain Layer

- **Status:** Directory anchor only — no domain implementation exists yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`).
- **Canonical boundary:** [ADR-008](../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Framework-independent Precision domain entities, state machines, rules, and invariants (planned submodules include `projects`, `requirements`, `evidence`, `decisions`, and `versions`, created only as implementation begins).

## Boundaries and rules
- Must not depend on FastAPI, SQLAlchemy, or external provider SDKs.
- Enforce product invariants: original request preservation, exactly three requirement states (`CONFIRMED`, `UNCLEAR`, `MISSING`), evidence-or-decision backing for `CONFIRMED`, proposal separation from confirmed scope, and attributed decision records.
- Keep deterministic verification logic explicit and unit-testable.
