# Backend Architecture

## Status
Target architecture for review. It does not describe a deployed backend.

## Responsibilities
The backend is the trusted boundary for authentication, workspace authorization, project lifecycle, requirement management, evidence provenance, AI orchestration, export generation and audit events.

## Proposed modular structure
Aligned with [ADR-008](ADR-008-CANONICAL-FOLDER-BOUNDARIES.md) under `apps/api/app/`:
- API layer (`api/v1/endpoints/`): HTTP routing, authorization checks and dependency injection.
- Application layer (`services/`): use cases and transaction boundaries.
- Domain layer (`domain/`): project rules, requirement states, decisions and invariants.
- Contracts layer (`schemas/`): authoritative Pydantic request/response DTOs and validated internal payloads.
- Persistence layer (`repositories/` and `db/{models,migrations}/`): PostgreSQL repositories, models and migrations (database owner maintains `app/db/`).
- Integrations layer (`integrations/{ai,documents,storage}/`): AI orchestration, model adapters, document processing and object storage (AI/ML owner maintains `ai/` and `documents/`).
- Workers (`workers/`): conditional asynchronous document extraction, AI analysis and export jobs when measured latency or isolation requires them.
- Cross-cutting (`core/`, `observability/`): settings, security primitives, structured logging, metrics and tracing.

Keep domain rules independent of HTTP and provider SDKs. Provider adapters must be replaceable and failures must be explicit.

## Request flow
Authenticate identity; authorize workspace/project access; validate request; execute a use case; persist state and audit metadata transactionally; return a typed response. Long-running work should return a durable job/resource identifier and expose status rather than holding an HTTP request open.

## Reliability
Use timeouts, bounded retries for transient failures, idempotency for retried writes, structured logs, health/readiness checks and graceful provider degradation. Never retry non-idempotent side effects without an idempotency strategy.

## Invariants
- Original request text is preserved.
- Requirement status is exactly CONFIRMED, UNCLEAR or MISSING.
- Confirmed claims require evidence or an authorized decision.
- AI output is untrusted until schema, evidence and deterministic validation.
- Proposals do not become accepted scope without human action.
