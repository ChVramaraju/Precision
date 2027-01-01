# System Architecture

## Architecture style
Start with a modular monolith for the API (`apps/api`), keeping AI orchestration, model adapters and document-processing interfaces behind `apps/api/app/integrations/` initially per [ADR-008](ADR-008-CANONICAL-FOLDER-BOUNDARIES.md). Split separately deployed background workers only when measured asynchronous workload, scaling or isolation needs justify the operational overhead. Avoid premature microservices.

## Logical layers
1. Web experience — Next.js/React app and interactive product workspaces.
2. API/application — FastAPI routes, authorization, orchestration and domain services.
3. Intelligence — LLM adapters, extraction, evidence alignment, classification, gap detection, architecture and wireframe specification.
4. Deterministic validation — schema validation, exact source-span verification, permitted transitions and business invariants.
5. Persistence — PostgreSQL/Supabase relational data, object storage and optional pgvector.
6. Background processing — optional Redis/ARQ for OCR, long-running analysis and queued exports.
7. External providers — Gemini, optional Hugging Face models, Sarvam voice and optional n8n/Resend.

## Core request flow
1. Web sends project request to API.
2. API authenticates/authorizes user, validates size and stores original request.
3. Orchestrator invokes extraction with schema-constrained output.
4. Evidence aligner validates exact source spans.
5. Classifier and rules assign states; uncertain outputs remain unresolved.
6. Optional model/reranking signals enrich candidates but never replace deterministic checks.
7. Validated analysis is stored with model/prompt/schema metadata.
8. User reviews results and corrects/approves decisions.
9. Blueprint services apply approved transitions and persist version history.
10. Brief builder generates editable output from confirmed facts and approved decisions.

## Data boundaries
- Frontend must never receive service-role keys, database passwords or provider secrets.
- All project access checks happen server-side.
- AI model outputs are untrusted until validation completes.
- Uploaded source files are stored separately from normalized extracted text where practical.
- Each entity must be scoped to a project and authorized user/tenant.

## Reliability
- Timeouts, retries with bounds, idempotency keys for job submission.
- Clear job states: queued, processing, needs_review, completed, failed.
- Never overwrite successful user edits when re-running analysis.
- Persist provenance for generated content.
