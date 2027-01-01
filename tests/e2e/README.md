# End-to-End Tests

- **Status:** Directory anchor only — no E2E tests exist yet.
- **Owner:** Cross-workstream quality asset; coordinated by `ramaraju/backend` and `sanjeeth/frontend`.
- **Canonical boundary:** [ADR-008](../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Browser-level end-to-end user journey tests (Playwright, accessibility checks) verifying integrated behavior across `apps/web` and `apps/api`.

## Boundaries and rules
- App-local component tests belong in `apps/web/tests/` and backend unit/integration tests in `apps/api/tests/`.
- Use synthetic test accounts and fixtures only.
- See [Test Strategy](../../docs/testing/TEST_STRATEGY.md).
