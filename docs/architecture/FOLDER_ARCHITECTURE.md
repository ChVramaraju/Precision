# Precision Repository and Folder Architecture

## Decision status
Proposed monorepo layout for cross-workstream review. The tracked directory anchors establish the structure; they do not imply application code is implemented.

## Architecture decision
Use a modular monorepo. Deployable applications live in `apps/`; shared language-neutral contracts in `packages/`; infrastructure in `infra/`; cross-application quality assets in `tests/`. Start with a modular monolith, not speculative microservices.

## Target tree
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
│   │   │   ├── components/{ui,layout,shared}/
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
│   │   │   ├── hooks/  ├── lib/  ├── stores/
│   │   │   ├── styles/ └── types/
│   │   └── tests/
│   └── api/
│       ├── app/
│       │   ├── api/v1/endpoints/
│       │   ├── core/  ├── domain/
│       │   │   ├── projects/  ├── requirements/
│       │   │   ├── evidence/  ├── decisions/  └── versions/
│       │   ├── schemas/  ├── services/  ├── repositories/
│       │   ├── db/{models,migrations}/
│       │   ├── integrations/{ai,documents,storage}/
│       │   ├── workers/  └── observability/
│       └── tests/
├── packages/contracts/{openapi,schemas,examples}/
├── infra/{docker,deployment,monitoring}/
├── tests/{e2e,contract,fixtures,evaluation}/
├── docs/
├── scripts/
└── root governance and configuration files
```

## Frontend boundaries — apps/web
- Next.js App Router owns route composition, layouts and route-level loading/error boundaries.
- Feature folders own feature-specific components, hooks, schemas and API adapters.
- `components/ui` contains reusable primitives; product-specific UI stays in feature folders.
- `lib` contains cross-feature infrastructure such as API client and auth helpers.
- `stores` is for client interaction state; server data belongs in the query/cache layer.
- Keep route files thin and compose features rather than placing business logic in pages.
- API types should be generated or validated from shared contracts.

Route groups: `(marketing)` for public pages, `(auth)` for identity flows, and `(workspace)` for authenticated project workflows.

## Backend boundaries — apps/api
- `api/v1/endpoints`: HTTP transport only.
- `domain`: product rules and invariants, independent of FastAPI and provider SDKs.
- `schemas`: Pydantic request/response DTOs and validated payloads.
- `services`: application use cases and orchestration.
- `repositories`: persistence access.
- `db/models` and `db/migrations`: ORM models and versioned migrations.
- `integrations`: AI, document and storage adapters.
- `workers`: asynchronous extraction, analysis and export jobs.
- `core`: settings, security primitives and dependency wiring.
- `observability`: structured logging, metrics and tracing.

Avoid circular imports and route-to-route calls. Domain code must not depend on FastAPI or concrete providers.

## Shared contracts
The backend owns authoritative runtime validation. Publish OpenAPI and language-neutral examples in `packages/contracts`, then generate or validate frontend types from the API contract. Do not hand-maintain competing schemas.

## AI and document processing
AI orchestration belongs behind backend integration interfaces. Keep prompts, model adapters, validators and evaluation assets versioned. Isolate document parsing from API request handlers. Model output is untrusted until schema, evidence and deterministic checks pass.

## Database ownership
Migrations and persistence models live under `apps/api/app/db`; design documentation lives under `docs/database`. Nikhil owns schema and persistence changes on `nikhil/db`, coordinated with backend contracts.

## Testing
- Unit tests near the module or in app-local test folders.
- Cross-service contract tests in `tests/contract`.
- Browser journeys in `tests/e2e`.
- AI datasets and evaluators in `tests/evaluation`.
- Synthetic, sanitized fixtures only in `tests/fixtures`.

## Configuration
Frontend package manifest and lockfile belong to `apps/web` unless a root workspace is adopted and documented. Backend Python project configuration belongs to `apps/api`. Pin dependencies and commit lockfiles. Keep real environment files untracked.

## Ownership
| Area | Owner | Branch |
|---|---|---|
| Web application | Sanjeeth Malve | `sanjeeth/frontend` |
| API and integration | Venkata Rama Raju Chekuri | `ramaraju/backend` |
| AI/ML and document intelligence | Boda Sanjay Kumar | `sanjay/ai-ml` |
| Database and migrations | Nikhil Yadav Daddala | `nikhil/db` |
| Integration | All owners, coordinated by team lead | `develop` |

## Implementation sequence
1. Review and freeze this architecture.
2. Create app/package skeletons and minimal configuration.
3. Agree API and database contracts.
4. Implement frontend foundation first.
5. Build backend, database and AI workstreams against agreed contracts.
6. Integrate and verify in `develop`.

## Non-goals
Do not create empty microservices, separate deployables for every domain, speculative event buses or premature plugin systems. Split services only when measured scaling, isolation or team needs justify it.
