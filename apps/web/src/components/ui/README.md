# UI Primitives

- **Status:** Directory anchor only — no UI components exist yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [UX/UI Design System](../../../../../docs/product/UX_UI_DESIGN_SYSTEM.md).

## Purpose
Reusable, product-agnostic UI primitives (for example, shadcn/ui, Radix UI, and Lucide React wrappers: buttons, dialogs, tabs, panels, inputs, and tooltips).

## Boundaries and rules
- Keep primitives accessible: semantic HTML, labeled controls, keyboard operation, visible focus rings, contrast-compliant semantic tokens, and reduced-motion support.
- Product-specific workflows and domain components belong in `src/features/`, not here.
- Never hard-code brand hex values where semantic CSS tokens apply.
