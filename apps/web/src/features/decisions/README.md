# Decisions Feature

- **Status:** Directory anchor only — no feature code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md), [UX/UI Design System](../../../../../docs/product/UX_UI_DESIGN_SYSTEM.md), and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Client feedback threads, proposal review controls (accept/edit/reject), decision timeline, and version diff views.

## Boundaries and rules
- Display actor, role, timestamp, rationale (when supplied), and affected blueprint entities for every decision.
- Never use wording implying the AI has spoken to or obtained approval from a client.
- Keep historical versions read-only and require explicit confirmation for scope-changing actions.
