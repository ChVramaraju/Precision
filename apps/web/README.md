# Precision Web Application

Frontend workspace, owned by the frontend workstream.

## Planned stack
Next.js App Router, React, TypeScript, Tailwind CSS v4, shadcn/ui and Radix UI. Use TanStack Query for server state and Zustand only for appropriate client interaction state.

## Source layout
- `src/app`: route groups, layouts and route-level loading/error boundaries.
- `src/components/ui`: reusable primitives.
- `src/components/layout`: navigation, shell and layout composition.
- `src/components/shared`: genuinely cross-feature components.
- `src/features`: product capabilities grouped by domain.
- `src/lib`: API client, auth integration and utilities.
- `src/hooks`: reusable hooks not owned by one feature.
- `src/stores`: client-side state.
- `src/styles`: global styles and tokens.
- `src/types`: app-specific types; API types should derive from shared contracts.
- `tests`: frontend unit and component tests.

Keep route files thin, feature modules cohesive and all states accessible. Never place secrets in client code or duplicate server validation.
