# Frontend Infrastructure Library

- **Status:** Directory anchor only — no API client or helper code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [Frontend Screen States](../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Cross-feature infrastructure: typed API client targeting `apps/api` contracts, auth context helpers, request cancellation, normalized error handling with request IDs, and pure shared utilities.

## Boundaries and rules
- Never store or read provider secrets or Supabase service-role credentials in browser code (`NEXT_PUBLIC_*` contains non-secret values only).
- Surface actionable, sanitized error messages correlated with request IDs — never expose stack traces, provider payloads, or PII.
- Client-side Zod validation improves UX only; server-side validation and authorization remain authoritative.
