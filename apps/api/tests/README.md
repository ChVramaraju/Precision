# Backend Tests

- **Status:** Directory anchor only — no test suite exists yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`).
- **Canonical boundary:** [ADR-008](../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Backend unit and integration tests (Pytest) covering domain invariants, API validation, authorization, evidence-span verification, decision transitions, and adapter failure handling.

## Boundaries and rules
- Use synthetic or explicitly permissioned fixtures only; never commit secrets or real customer requests.
- Cross-application contract, E2E, and AI evaluation suites belong under [tests/](../../../tests/README.md).
- See [Test Strategy](../../../docs/testing/TEST_STRATEGY.md).
