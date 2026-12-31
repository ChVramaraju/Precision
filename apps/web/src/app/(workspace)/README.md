# Workspace Route Group

- **Status:** Directory anchor only — no Next.js routes or workspace views exist yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md), [UX/UI Design System](../../../../../docs/product/UX_UI_DESIGN_SYSTEM.md), and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Authenticated dashboard, project list, and project discovery workbench routes in the Next.js App Router `(workspace)` group.

## Boundaries and rules
- Keep route files thin; compose modules from `src/features/` with route-level loading and error boundaries.
- Enforce server-side authorization via `apps/api`; handle permission denial gracefully in the UI.
- Cover required screen states: initial loading, no data, populated, partial data, validation error, network error, provider failure, permission denial, and retry.
