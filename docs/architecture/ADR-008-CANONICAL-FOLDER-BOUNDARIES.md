# ADR-008 — Canonical modular-monorepo folder boundaries

- **Status:** Accepted by project lead; final freeze pending workstream sign-offs and repository governance.
- **Date:** 2026-12-31
- **Decision owner:** Project lead

## Context

The repository's initial README and AI coding instructions described conflicting locations for AI services, database migrations and shared packages. The team needs one consistent structure before implementation begins.

## Decision

1. Keep deployable applications under `apps/`: `apps/web` for the Next.js frontend and `apps/api` for the FastAPI modular monolith.
2. Keep AI orchestration, model adapters and document-processing interfaces behind `apps/api/app/integrations/` initially. Create separate worker deployables only when measured workload, scaling or isolation requirements justify them.
3. Keep backend domain rules, application use cases, repositories, Pydantic schemas and transport endpoints in their respective `apps/api/app/` boundaries.
4. Keep database models and migrations under `apps/api/app/db/{models,migrations}/`. Database design documentation remains under `docs/database/`.
5. Keep language-neutral OpenAPI contracts, schemas and examples under `packages/contracts/`. Backend Pydantic schemas are authoritative at runtime; frontend types should be generated or validated from the published API contract.
6. Keep infrastructure assets under `infra/`, cross-application tests under `tests/`, deterministic repository utilities under `scripts/`, and product/engineering documentation under `docs/`.
7. Do not create speculative top-level `services/`, `database/`, `packages/shared-schemas/` or `packages/design-tokens/` roots without a separately reviewed requirement.

## Consequences

- One canonical folder map and clear workstream ownership.
- No premature microservices or duplicated contract sources.
- Database migrations stay close to the backend persistence boundary.
- AI/document provider changes remain behind adapters.
- The tracked README anchors are documentation only; they do not imply runtime code or deployable services exist.

## Review and freeze gates

- [x] Project lead approved the architecture direction.
- [ ] Frontend owner sign-off recorded in PR #2.
- [ ] AI/ML owner sign-off recorded in PR #3.
- [ ] Database owner sign-off recorded in PR #4.
- [ ] Branch protection/rulesets enabled and verified for `main` and `develop`.
- [x] Branch history reconciliation: existing `main` history merged into `develop` via [PR #5](https://github.com/ChVramaraju/Precision/pull/5) (`7d11f8f`).
- [x] Corrected backend documentation commit passed Quality Gates workflow run #13 (`80d10aa`; ADR commit `fe2046f` also passed run `52915193825`).

The folder boundaries are the accepted project-lead baseline. Do not describe the architecture as fully frozen until all remaining gates are complete.
