# Precision

> **From vague requests to precise products.**

Precision is an AI-powered project discovery and requirement-intelligence platform. It helps freelancers, software teams, project managers and clients turn an unstructured project request into an evidence-backed, reviewable and editable project brief before development begins.

The system preserves the original request, extracts explicit deliverables and constraints, classifies information as **Confirmed**, **Unclear** or **Missing**, links extracted items to source evidence, proposes a product architecture, supports editable visual previews, captures human decisions and maintains a unified project blueprint.

> **Integrity rule:** No evidence, no confirmed requirement. AI recommendations remain proposals until an authorized human approves them.

---

## Project status

- Competition: BuildWithBold India 2026 — Round 2 (shortlisted from Round 1, as reported by the team).
- Repository stage: Engineering foundation and team workflow setup.
- Product status: Proposed architecture and planned implementation; do not describe planned features as already implemented.
- Build policy: All judged implementation work must comply with the event's official build window and submission rules.

## Product outcomes

For one pasted project request, the core MVP is expected to produce:

1. The original request, preserved verbatim.
2. Extracted deliverables, features, constraints, dates and responsibilities when stated.
3. Evidence-linked requirement candidates.
4. Three distinct states:
   - **Confirmed** — explicitly supported by request text or an approved client decision.
   - **Unclear** — mentioned, but insufficiently defined.
   - **Missing** — not specified in the request or approved decisions.
5. Vague wording and unresolved decisions, with prioritized client questions.
6. An editable project brief and deliverables checklist that never silently fills unknown fields with assumptions.
7. A copyable/exportable output for client review and development handoff.

## Product modules

| Module | Purpose |
|---|---|
| Project Intake | Create a project from one pasted request; preserve original wording |
| Requirement Intelligence | Extract requirements, classify them and map source evidence |
| Gap & Decision Intelligence | Detect ambiguous language, missing decisions and potential conflicts |
| AI Product Architect | Recommend roles, portals, pages, modules, features and journeys with rationale |
| Visual Preview Studio | Render structured, editable wireframes and compare design directions |
| Client Feedback & Approval | Capture comments, accept/edit/reject recommendations and record decisions |
| Unified Project Blueprint | Connect requirements, evidence, architecture, previews, decisions and versions |
| Brief & Handoff | Generate an editable brief, checklist and prioritized clarification questions |
| Document / Voice extensions | Optional PDF/OCR and voice intake capabilities, gated by feasibility and validation |

## Non-negotiable product integrity

- Original user wording must remain inspectable.
- A confirmed requirement must have supporting source evidence or an approved decision.
- A semantic match, embedding similarity or LLM confidence score alone does not prove entailment or contradiction.
- Potential conflicts are flagged for review; the system must show the statements involved and why they may conflict.
- Missing information stays missing; generated guesses must never be presented as client commitments.
- AI-generated architecture, features and wireframes are recommendations until explicitly approved.
- Approval records must identify what changed, who/which role approved it, when, and the blueprint version affected.
- Corrections and user edits must remain possible; the AI must not overwrite user decisions silently.

## Team and ownership

| Member | Workstream | Responsibility |
|---|---|---|
| Venkata Rama Raju Chekuri | Backend & system architecture | Team lead; API, application services, orchestration integration and system integration |
| Boda Sanjay Kumar | AI/ML & document intelligence | LLM/model integration, extraction, NLP, OCR and AI workflow components |
| Sanjeeth Malve | Frontend | Next.js/React experience, design system, product workspaces and wireframe UI |
| Nikhil Yadav Daddala | Database | Data model, PostgreSQL/Supabase, migrations, persistence and database integration |

Names describe agreed workstream ownership, not evidence that work has already been completed. Team members should record actual contributions in commits and pull requests.

## Repository and branch strategy

Six branches are planned:

- `main` — protected final release branch.
- `develop` — shared integration and verification branch.
- `ramaraju/backend` — backend and system architecture.
- `sanjeeth/frontend` — frontend.
- `sanjay/ai-ml` — AI/ML and OCR.
- `nikhil/db` — database.

**Workflow:** work only on the assigned workstream branch; open a PR into `develop`; review, test and integrate there. After the full application is verified in `develop`, create one final PR from `develop` to `main`. Merge that final PR only with the team lead's explicit approval. Never push or merge implementation directly into `main`.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/engineering/GIT_WORKFLOW.md](docs/engineering/GIT_WORKFLOW.md).

## Proposed technology architecture

The technology list is a design baseline, not a claim of deployment. The core MVP should remain lean; extensions are adopted only when a real use case, evaluation and build time justify them.

### Frontend
- Next.js 16, React 19, TypeScript 5
- Tailwind CSS v4, shadcn/ui, Radix UI, Lucide React
- Zustand, TanStack Query, React Hook Form, Zod
- React Flow / XYFlow for editable architecture graphs
- TipTap for editable project briefs
- Motion for interface transitions; GSAP / Three.js / React Three Fiber / Drei only where visual complexity warrants them
- Recharts and next-intl only where product needs justify them

### Backend and orchestration
- Python 3.13, FastAPI, Uvicorn, Pydantic v2, HTTPX, Asyncpg
- LangGraph for stateful multi-step workflows and human approval checkpoints, if orchestration complexity warrants it
- Deterministic validators for schema, evidence-span, state and consistency checks

### AI / ML and document intelligence
- Google Gemini API as the primary LLM candidate for extraction and structured reasoning
- Hugging Face model candidates:
  - sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2 — embeddings and semantic similarity
  - BAAI/bge-reranker-base — rerank retrieved candidate passages
  - facebook/bart-large-mnli — experimental entailment/contradiction signals; not a sole verifier
  - ai4bharat/IndicBERTv2-MLM-only — Indian-language understanding if in-scope and benchmarked
  - google/flan-t5-base — optional text transformation/summarization
  - impira/layoutlm-document-qa — document question answering where suitable
- PyMuPDF, RapidOCR and ONNX Runtime for optional PDF/OCR workflows
- Model selection must be benchmarked on representative, permissioned examples before being treated as core.

### Data and platform
- PostgreSQL 18 / Supabase, SQL migrations, Supabase Auth/GoTrue, JWT, Row Level Security and Supabase Storage
- pgvector stores/indexes embedding vectors and supports similarity retrieval; it does not itself understand meaning or prove contradiction
- Redis + ARQ for asynchronous work only where workload and latency justify background jobs

### Voice and automation extensions
- Sarvam Saaras v3 STT and Bulbul v3 TTS, subject to availability, access, language evaluation and build scope
- n8n / n8n Cloud for optional automations; Resend for transactional email if needed
- HMAC-SHA256 for verifying signed webhook payloads; never use a bare HMAC mention as a substitute for full webhook security
- Olostep only if controlled web extraction becomes a real requirement

### Deployment and quality
- Vercel (frontend), Railway (API/workers), Supabase Cloud (managed database/auth/storage)
- Docker Compose for reproducible local services
- GitHub Actions for CI
- Vitest, React Testing Library, Playwright, axe-core, Pytest, Ruff, Mypy, ESLint and TypeScript checks

See [docs/architecture/TECH_STACK.md](docs/architecture/TECH_STACK.md) and [docs/architecture/SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md).

## Repository map

```text
Precision/
├── apps/
│   ├── web/                 # Next.js frontend (Sanjeeth)
│   └── api/                 # FastAPI modular monolith (Ramaraju)
│       └── app/
│           ├── api/v1/      # HTTP transport and endpoints
│           ├── core/        # settings, security and dependency wiring
│           ├── domain/      # framework-independent product rules
│           ├── schemas/     # Pydantic request/response contracts
│           ├── services/    # application use cases
│           ├── repositories/# persistence access
│           ├── db/          # models and migrations (Nikhil)
│           ├── integrations/# AI/documents (Sanjay) and storage (Ramaraju) adapters
│           ├── workers/     # conditional background jobs
│           └── observability/
├── packages/
│   └── contracts/           # OpenAPI, schemas and examples
├── infra/                   # local, deployment and monitoring assets
├── tests/                   # cross-app E2E, contract, fixtures and evaluation
├── docs/
├── scripts/
└── .github/
```

This is the canonical target layout. Only create modules and worker processes when implementation requires them. The AI/document integration boundary stays inside the API modular monolith initially; extract a separately deployed worker only when measured workload, isolation or scaling needs justify it. Database migrations remain beside backend persistence code under `apps/api/app/db/migrations`.

## Getting started

The repository is currently in foundation setup. Follow the setup instructions in:
- [docs/engineering/DEVELOPMENT_SETUP.md](docs/engineering/DEVELOPMENT_SETUP.md)
- [docs/engineering/ENVIRONMENT_VARIABLES.md](docs/engineering/ENVIRONMENT_VARIABLES.md)

Never commit secrets, API keys, service-role keys, personal data, private customer requests or real environment files.

## Documentation index

- [Product requirements](docs/product/PRODUCT_REQUIREMENTS.md)
- [Feature specifications](docs/product/FEATURE_SPECIFICATIONS.md)
- [User journeys](docs/product/USER_JOURNEYS.md)
- [System architecture](docs/architecture/SYSTEM_ARCHITECTURE.md)
- [Technology stack](docs/architecture/TECH_STACK.md)
- [AI pipeline](docs/ai/AI_PIPELINE.md)
- [Model evaluation](docs/ai/MODEL_EVALUATION.md)
- [Data model](docs/database/DATA_MODEL.md)
- [Security and privacy](docs/security/SECURITY_PRIVACY.md)
- [Testing and acceptance](docs/testing/TEST_STRATEGY.md)
- [Development setup](docs/engineering/DEVELOPMENT_SETUP.md)
- [Git workflow](docs/engineering/GIT_WORKFLOW.md)
- [Round 2 delivery plan](docs/delivery/ROUND_2_PLAN.md)

## Disclosure and integrity

Frameworks, APIs, models, external services, templates and AI-assisted components must be disclosed accurately in the final submission. Reused boilerplate must be identified. Only work permitted under the official event rules and build window should be represented as hackathon implementation.


## Repository architecture

The canonical modular monorepo structure is governed by [ADR-008](docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md) (accepted by the project lead; final freeze pending workstream sign-offs and branch governance) and detailed in [Folder Architecture](docs/architecture/FOLDER_ARCHITECTURE.md). Backend and shared directories on this branch contain README anchors only — no runtime application code has been implemented. Frontend nested anchors belong on `sanjeeth/frontend` (PR #2), AI/document integration anchors belong on `sanjay/ai-ml` (PR #3), and database anchors belong on `nikhil/db` (PR #4).

## Extended engineering documentation

### Product and architecture
- [Product vision](docs/product/PRODUCT_VISION.md)
- [Screen inventory](docs/product/SCREEN_INVENTORY.md)
- [Acceptance criteria](docs/product/ACCEPTANCE_CRITERIA.md)
- [Scope and roadmap](docs/product/SCOPE_AND_ROADMAP.md)
- [Architecture decisions](docs/architecture/ARCHITECTURE_DECISION_RECORDS.md)
- [Integration architecture](docs/architecture/INTEGRATION_ARCHITECTURE.md)
- [Deployment architecture](docs/architecture/DEPLOYMENT_ARCHITECTURE.md)
- [Backend architecture](docs/architecture/BACKEND_ARCHITECTURE.md)
- [API architecture](docs/architecture/API_ARCHITECTURE.md)

### API, security and engineering
- [API contracts](docs/api/API_CONTRACTS.md)
- [Authentication and authorization](docs/api/AUTHENTICATION_AND_AUTHORIZATION.md)
- [Error handling](docs/api/ERROR_HANDLING.md)
- [API versioning](docs/api/API_VERSIONING.md)
- [Threat model](docs/security/THREAT_MODEL.md)
- [Data protection](docs/security/DATA_PROTECTION.md)
- [File upload security](docs/security/FILE_UPLOAD_SECURITY.md)
- [Coding standards](docs/engineering/CODING_STANDARDS.md)
- [Observability and logging](docs/engineering/OBSERVABILITY_AND_LOGGING.md)

### Testing and delivery
- [Test cases](docs/testing/TEST_CASES.md)
- [AI evaluation tests](docs/testing/AI_EVALUATION_TESTS.md)
- [Security testing](docs/testing/SECURITY_TESTING.md)
- [Release checklist](docs/testing/RELEASE_CHECKLIST.md)
- [Implementation roadmap](docs/delivery/IMPLEMENTATION_ROADMAP.md)
- [Team responsibilities](docs/delivery/TEAM_RESPONSIBILITIES.md)
- [Deployment and demo](docs/delivery/DEPLOYMENT_AND_DEMO.md)
- [Disclosures and attribution](docs/delivery/DISCLOSURES_AND_ATTRIBUTION.md)

### Parallel workstream documentation
Frontend architecture and design documentation is proposed in [PR #2](https://github.com/ChVramaraju/Precision/pull/2). AI/ML documentation is proposed in [PR #3](https://github.com/ChVramaraju/Precision/pull/3). Database documentation is proposed in [PR #4](https://github.com/ChVramaraju/Precision/pull/4). Their files will be added to the local index after those workstreams are integrated into develop.

See the linked documents for proposed designs and review status. A documented capability is not considered implemented until code and verification evidence exist.
