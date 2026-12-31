# Auth Route Group

- **Status:** Directory anchor only — no Next.js routes or auth flows exist yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Sign-in, sign-up, and authentication callback routes in the Next.js App Router `(auth)` group.

## Boundaries and rules
- Keep route files thin; delegate form handling and validation to React Hook Form + Zod.
- Server-side authorization remains authoritative; never expose provider secrets or Supabase service-role credentials to the browser.
- Define accessible loading, validation error, network error, permission denial, and retry states without leaking stack traces or PII.
