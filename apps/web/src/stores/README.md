# Client State Stores

- **Status:** Directory anchor only — no stores exist yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../docs/architecture/FRONTEND_ARCHITECTURE.md).

## Purpose
Zustand stores reserved strictly for transient, cross-screen client workspace state (selected requirement ID, active filters, panel layout, unsaved local view preferences).

## Boundaries and rules
- Remote/server state belongs in TanStack Query with proper invalidation after mutations.
- Form state belongs in React Hook Form.
- Do not mirror all server records in a global client store.
