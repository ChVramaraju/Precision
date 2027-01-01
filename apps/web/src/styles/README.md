# Styles and Semantic Design Tokens

- **Status:** Directory anchor only — no stylesheets or token files exist yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [UX/UI Design System](../../../../docs/product/UX_UI_DESIGN_SYSTEM.md).

## Purpose
Global Tailwind CSS v4 styles and semantic design tokens for light and dark themes (keeping tokens co-located inside `apps/web/src/styles/` rather than creating a separate `packages/design-tokens/` root).

## Boundaries and rules
- Define semantic tokens for `background`, `surface`, `elevated surface`, `text`, `muted text`, `border`, `primary` (Royal Plum), `accent` (Champagne Gold, sparing magenta emphasis), `danger`, `warning`, `success`, and `focus`.
- Maintain consistent typography, spacing, border/radius, elevation, and breakpoint scales with contrast verification and reduced-motion support.
