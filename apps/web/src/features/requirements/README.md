# Requirements Feature

- **Status:** Directory anchor only — no feature code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md), [UX/UI Design System](../../../../../docs/product/UX_UI_DESIGN_SYSTEM.md), and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Requirement workspace displaying extracted requirement rows/cards, state filters, provenance metadata, and reviewer adjustments.

## Boundaries and rules
- Use only the three requirement states (`Confirmed`, `Unclear`, `Missing`) with explicit labels and non-color cues.
- Treat confidence scores as advisory metadata only — never as proof of entailment or confirmation.
- Keep original source text visible or one interaction away, and separate unapproved AI proposals from confirmed scope.
