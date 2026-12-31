# Evidence Feature

- **Status:** Directory anchor only — no feature code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md), [UX/UI Design System](../../../../../docs/product/UX_UI_DESIGN_SYSTEM.md), and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Evidence-highlight viewer linking requirements, gaps, and decisions to immutable exact source spans in the original request.

## Boundaries and rules
- Selecting a requirement or gap highlights its exact supporting span in the preserved source text.
- Remain keyboard-accessible and usable on narrow screens.
- Never allow user edits to silently alter original source evidence.
