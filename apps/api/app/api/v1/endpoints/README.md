# API v1 Endpoints

- **Status:** Directory anchor only — no endpoint implementation exists yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`).
- **Canonical boundary:** [ADR-008](../../../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
HTTP transport layer for versioned REST endpoints (`/api/v1`).

## Boundaries and rules
- Keep endpoints thin: parse input, enforce server-side authentication and workspace authorization, invoke application services, and return typed Pydantic responses.
- Do not place domain rules, direct SQL queries, or raw provider SDK calls in endpoint modules.
- Do not call one route handler from another.
- Treat uploaded content and AI outputs as untrusted input.
