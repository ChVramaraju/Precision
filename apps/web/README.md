# Precision Web Application

Frontend application workspace. Owned by the frontend workstream.

## Planned stack
Next.js App Router, React, TypeScript, Tailwind CSS v4, shadcn/ui and Radix UI, with TanStack Query for server state and Zustand only for appropriate client interaction state.

## Source layout
- `src/app`: route groups, layouts and route-level loading/error boundaries.
- `src/components/ui`: reusable primitives.
- `src/components/layout`: navigation, shell and layout composition.
- `src/components/shared`: genuinely cross-feature components.
- `src/features`: product capabilities grouped by domain.
- `src/lib`: API client, auth integration and shared utilities.
- `src/hooks`: reusable hooks not owned by a single feature.
- `src/stores`: client-side state.
- `src/styles`: global styles and tokens.
- `src/types`: app-specific types; API types should be generated or sourced from shared contracts.
- `tests`: frontend unit and component tests.

## Rules
Keep route files thin. Keep business logic inside feature modules. Build accessible loading, empty, error and success states. Do not place secrets in client code. Do not duplicate server validation.
