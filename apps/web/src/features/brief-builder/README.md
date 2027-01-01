# Brief Builder Feature

- **Status:** Directory anchor only — no feature code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md), [UX/UI Design System](../../../../../docs/product/UX_UI_DESIGN_SYSTEM.md), and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Editable project brief (TipTap planned) and deliverables checklist grounded in confirmed facts and approved decisions.

## Boundaries and rules
- Keep autosave status truthful and provide unsaved-change protection.
- Display unresolved fields explicitly as `To be confirmed` — never silently fill unknowns with AI guesses.
- Provide accessible rich-text editing controls and preserve user edits against silent overwrites.
