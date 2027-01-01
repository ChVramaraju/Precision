# Frontend Tests

- **Status:** Directory anchor only — no frontend tests exist yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [Frontend Contribution Guide](../../../docs/engineering/FRONTEND_CONTRIBUTION_GUIDE.md).

## Purpose
Frontend unit and component tests (Vitest, React Testing Library, accessibility assertions) covering state transitions, evidence-span rendering, keyboard navigation, focus states, and responsive behavior.

## Boundaries and rules
- Cross-application browser E2E journeys and contract compatibility suites live under top-level `tests/` (`tests/e2e/`, `tests/contract/`).
- Use synthetic test fixtures only; never commit secrets or real customer requests.
