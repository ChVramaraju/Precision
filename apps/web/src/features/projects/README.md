# Projects Feature

- **Status:** Directory anchor only — no feature code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Project list, project cards, project creation entry points, and project-level overview composition.

## Boundaries and rules
- Own feature-specific components, hooks, view schemas, and typed API adapters consuming `packages/contracts/` (via `src/lib/`).
- Keep server state in TanStack Query; never mirror server records into Zustand.
- Provide truthful loading, empty, error, permission-denied, and retry states.
