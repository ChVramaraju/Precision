# Frontend Architecture

## Target stack
Next.js 16 App Router, React 19, TypeScript 5 strict mode, Tailwind CSS v4, shadcn/ui and Radix UI. Lucide React provides icons. Zustand is reserved for local cross-screen workspace state; TanStack Query owns remote/server state. React Hook Form and Zod handle forms. React Flow/XYFlow renders architecture graphs. TipTap supports rich-text brief editing. Motion supports purposeful transitions. GSAP, Three.js, React Three Fiber and Drei are optional visual layers, not default dependencies.

## Application boundaries
- Route/layout layer: navigation, authenticated shell and page composition.
- Feature layer: intake, intelligence, gaps, brief, architect, preview, decisions and history.
- Shared UI: buttons, dialogs, tabs, panels, status labels, evidence viewer and empty/error states.
- API client: typed request/response handling, auth context, cancellation and normalized errors.
- Schemas: Zod contracts aligned with backend OpenAPI.
- Design tokens: semantic colors, typography, spacing, radius, elevation, motion and breakpoints.

## State ownership
Server state belongs in TanStack Query with invalidation after mutations. Zustand holds transient workspace state such as selected requirement, filters, panel layout and unsaved local view preferences. Form state stays in React Hook Form. Do not mirror all server records in a global store.

## Data safety
The browser never receives provider secrets or Supabase service-role credentials. Client-side validation improves UX but server authorization and validation are authoritative. Treat model-generated content as untrusted and display provenance/status clearly.

## Accessibility and responsive design
Use semantic HTML, labelled controls, keyboard-operable menus/dialogs, visible focus, contrast-compliant tokens and reduced-motion support. Evidence panels must remain usable on narrow screens.

## Wireframe renderer
Render only versioned JSON specs through an explicit component registry. Validate schema, component names, properties and nesting depth. Never execute generated code or arbitrary HTML.

## Quality
ESLint, TypeScript strict checks, Vitest, React Testing Library, Playwright and axe-core. Add tests for state transitions, evidence rendering, keyboard use and responsive layouts.
