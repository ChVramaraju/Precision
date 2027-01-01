# Precision Repository and Folder Architecture

## Decision status
Accepted canonical folder-boundary baseline per [ADR-008](ADR-008-CANONICAL-FOLDER-BOUNDARIES.md) (accepted by the project lead on 2026-12-31). Final freeze remains pending workstream owner sign-offs in PR #2, PR #3 and PR #4, plus branch protection setup. Tracked directory anchors are documentation only and do not claim application modules are implemented.

## Architecture decision
Use a modular monorepo with independently owned frontend, backend, database, AI and shared-contract areas. Keep deployable applications under `apps/`, reusable cross-app contracts under `packages/`, infrastructure under `infra/`, and quality assets under `tests/`.

## Target repository tree

```text
Precision/
├── apps/
│   ├── web/
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── (marketing)/
│   │   │   │   ├── (auth)/
│   │   │   │   └── (workspace)/
│   │   │   ├── components/
│   │   │   │   ├── ui/
│   │   │   │   ├── layout/
│   │   │   │   └── shared/
│   │   │   ├── features/
│   │   │   │   ├── projects/
│   │   │   │   ├── source-intake/
│   │   │   │   ├── requirements/
│   │   │   │   ├── evidence/
│   │   │   │   ├── clarification/
│   │   │   │   ├── brief-builder/
│   │   │   │   ├── blueprint/
│   │   │   │   ├── preview-studio/
│   │   │   │   ├── decisions/
│   │   │   │   └── exports/
│   │   │   ├── hooks/
│   │   │   ├── lib/
│   │   │   ├── stores/
│   │   │   ├── styles/
│   │   │   └── types/
│   │   └── tests/
│   └── api/
│       ├── app/
│       │   ├── api/v1/
│       │   │   └── endpoints/
│       │   ├── core/
│       │   ├── domain/
│       │   │   ├── projects/
│       │   │   ├── requirements/
│       │   │   ├── evidence/
│       │   │   ├── decisions/
│       │   │   └── versions/
│       │   ├── schemas/
│       │   ├── services/
│       │   ├── repositories/
│       │   ├── db/
│       │   │   ├── models/
│       │   │   └── migrations/
│       │   ├── integrations/
│       │   │   ├── ai/
│       │   │   ├── documents/
│       │   │   └── storage/
│       │   ├── workers/
│       │   └── observability/
│       └── tests/
├── packages/
│   └── contracts/
│       ├── openapi/
│       ├── schemas/
│       └── examples/
├── infra/
│   ├── docker/
│   ├── deployment/
│   └── monitoring/
├── tests/
│   ├── e2e/
│   ├── contract/
│   ├── fixtures/
│   └── evaluation/
├── docs/
├── scripts/
├── .github/
└── root configuration and governance files
```

## Frontend boundaries — `apps/web`
- Next.js App Router owns route composition, layouts, loading and error boundaries.
- Feature folders own feature-specific components, hooks, schemas and API adapters.
- `components/ui` contains reusable primitives; product-specific components belong in feature folders.
- `lib` contains cross-feature infrastructure such as API client, auth helpers and utilities.
- `stores` is for client-side interaction state only; server data belongs in the query/cache layer.
- Keep route files thin. Compose features rather than placing business logic in pages.
- Do not duplicate backend validation rules; consume shared/generated contracts.

Suggested route groups:
- `(marketing)`: public landing and product information.
- `(auth)`: sign-in, sign-up and callback flows.
- `(workspace)`: authenticated dashboard, projects and project workbench.

## Backend boundaries — `apps/api`
- `api/v1/endpoints`: HTTP transport only; parse, authorize and call application services.
- `domain`: product rules and invariants, independent of FastAPI and provider SDKs.
- `schemas`: Pydantic request/response DTOs and validated internal payloads.
- `services`: application use cases and orchestration.
- `repositories`: persistence interfaces and query implementations.
- `db/models` and `db/migrations`: SQLAlchemy models and versioned migrations.
- `integrations`: external AI, document and storage adapters.
- `workers`: asynchronous document processing, analysis and export jobs.
- `core`: settings, security primitives and dependency wiring.
- `observability`: safe structured logging, metrics and tracing setup.

Avoid circular imports and route-to-route calls. Domain code must not depend on FastAPI or a concrete provider.

## Shared contracts — `packages/contracts`
The API owns authoritative runtime validation. Publish OpenAPI and language-neutral examples here, then generate or validate TypeScript client types from the API contract. Do not maintain two manually drifting definitions of the same payload.

## AI and document processing
AI orchestration, model adapters and document-processing interfaces initially live behind `apps/api/app/integrations/` (`ai/` and `documents/`) inside the API modular monolith, while object storage adapters live under `apps/api/app/integrations/storage/`. Create separate worker deployables only when measured workload, scaling or isolation requirements justify them. Keep prompts, model adapters, validators and evaluation assets in the AI workstream (`sanjay/ai-ml`) with explicit versioning. Document parsing must be isolated from request handlers. Model output is untrusted until schema, evidence and deterministic checks pass.

## Database ownership
Database migrations and persistence models live under `apps/api/app/db`; database design documentation remains under `docs/database`. Nikhil owns schema and persistence changes on `nikhil/db`, coordinated with backend contracts.

## Testing placement
- Unit tests near the module they exercise or in app-local test folders.
- Cross-service contract tests in `tests/contract`.
- Browser journeys in `tests/e2e`.
- AI quality datasets and evaluators in `tests/evaluation`.
- Sanitized fixtures only in `tests/fixtures`; never commit customer documents or secrets.

## Configuration and dependency boundaries
- Frontend package manifest and lockfile belong to `apps/web` unless a root workspace is adopted and documented.
- Backend Python project configuration belongs to `apps/api`.
- Pin dependencies and commit lockfiles.
- Keep local environment files untracked; update `.env.example` when configuration changes.
- No production secrets, customer data, generated uploads, build output or local caches in Git.

## Ownership
| Area | Owner | Branch |
|---|---|---|
| Web application | Sanjeeth Malve | `sanjeeth/frontend` |
| API and integration | Venkata Rama Raju Chekuri | `ramaraju/backend` |
| AI/ML and document intelligence | Boda Sanjay Kumar | `sanjay/ai-ml` |
| Database and migrations | Nikhil Yadav Daddala | `nikhil/db` |
| Cross-workstream integration | Team lead with all owners | `develop` |

## Implementation sequence
1. Complete workstream sign-offs and branch governance to freeze ADR-008.
2. Materialize owner-scoped README anchors across `apps/web/`, `apps/api/`, `apps/api/app/db/`, `apps/api/app/integrations/`, `packages/contracts/`, `infra/` and `tests/`.
3. Agree shared API and database contracts under `packages/contracts/` and `docs/database/`.
4. Implement frontend foundation first, using mocked or generated contracts only where clearly labelled.
5. Build backend and database workstreams in parallel against frozen contracts.
6. Integrate into `develop`, run all quality gates, and only then plan release.

## Non-goals
Do not create empty microservices, separate deployables for every domain, speculative event buses, or premature plugin systems. Start as a modular monolith with clear boundaries. Split services only when measured scaling, isolation or team needs justify it.
