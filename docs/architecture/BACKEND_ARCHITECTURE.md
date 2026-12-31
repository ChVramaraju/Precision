# Backend Architecture

## Status
Target architecture for review. It does not describe a deployed backend.

## Responsibilities
The backend is the trusted boundary for authentication, workspace authorization, project lifecycle, requirement management, evidence provenance, AI orchestration, export generation and audit events.

## Proposed modular structure
- API layer: routing, request/response schemas and dependency injection.
- Application layer: use cases and transaction boundaries.
- Domain layer: project rules, requirement states, decisions and invariants.
- Infrastructure layer: PostgreSQL repositories, object storage, model providers, email and background jobs.
- Workers: asynchronous document extraction, AI analysis and export generation where latency requires it.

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
