# Shared Hooks

- **Status:** Directory anchor only — no hooks exist yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [Frontend Contribution Guide](../../../../docs/engineering/FRONTEND_CONTRIBUTION_GUIDE.md).

## Purpose
Reusable React hooks shared across multiple features (accessibility helpers, responsive viewport/media queries, keyboard shortcuts, reduced-motion helpers).

## Boundaries and rules
- Feature-exclusive hooks belong inside `src/features/<feature>/`.
- Do not duplicate server-fetching logic outside the TanStack Query layer.
