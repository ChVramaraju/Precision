# Preview Studio Feature

- **Status:** Directory anchor only — no feature code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md), [UX/UI Design System](../../../../../docs/product/UX_UI_DESIGN_SYSTEM.md), and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Structured, editable JSON wireframe canvas and direction comparison UI.

## Boundaries and rules
- Render only versioned JSON specs through an explicit allowlisted component registry.
- Validate schema version, component names, props, and nesting depth before rendering.
- Never execute generated code or arbitrary HTML/JS.
- Clearly label unapproved previews as `Proposed` and report unsupported schema/component versions explicitly.
