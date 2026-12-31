# Blueprint Feature

- **Status:** Directory anchor only — no feature code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md), [UX/UI Design System](../../../../../docs/product/UX_UI_DESIGN_SYSTEM.md), and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Unified project blueprint views and editable architecture graphs (React Flow / XYFlow planned) connecting requirements, evidence, proposals, decisions, and versions.

## Boundaries and rules
- Mark every unapproved AI architecture recommendation as `Proposed` (`AI proposal — awaiting approval`).
- Require confirmation when accept/edit/reject actions change project scope.
- Keep historical blueprint versions read-only; restoring creates a new version.
