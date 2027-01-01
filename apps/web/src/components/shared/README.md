# Shared Cross-Feature Components

- **Status:** Directory anchor only — no shared components exist yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md), [UX/UI Design System](../../../../../docs/product/UX_UI_DESIGN_SYSTEM.md), and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Genuinely cross-feature components such as semantic status badges, empty/loading/error states, notifications/toasts, request-ID error banners, and reusable evidence display helpers.

## Boundaries and rules
- Semantic statuses (`Confirmed`, `Unclear`, `Missing`, `Proposed`, `Accepted`, `Edited`, `Rejected`, `Pending`, `Processing`, `Failed`, `Needs review`) must use distinct labels and non-color cues — never color alone.
- Separate source facts from AI proposals visually and semantically using explicit copy (`Confirmed by request`, `Unclear in request`, `Not specified`, `AI proposal — awaiting approval`).
- Keep feature-exclusive components inside `src/features/<feature>/`.
