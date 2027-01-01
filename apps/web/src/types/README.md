# Frontend Types

- **Status:** Directory anchor only — no TypeScript definitions exist yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [Frontend Contribution Guide](../../../../docs/engineering/FRONTEND_CONTRIBUTION_GUIDE.md).

## Purpose
Frontend-specific TypeScript types (UI state, component registry metadata, view models).

## Boundaries and rules
- API DTO types must be generated from or validated against `packages/contracts/` once published — do not hand-maintain competing backend/frontend payload schemas.
- Enforce TypeScript strict mode; avoid `any` unless justified and isolated.
