# API Architecture

## Status
Proposed API conventions; endpoint inventory and exact payloads must be validated during implementation.

## Principles
- Resource-oriented HTTP APIs with JSON payloads.
- Explicit request and response schemas.
- Authentication and authorization on every protected route.
- Stable error envelope and pagination convention.
- Version public contracts deliberately; avoid premature versioning of internal modules.
- Never expose provider secrets, internal stack traces or unrestricted database objects.

## Resource groups
- Workspaces and memberships.
- Projects and project versions.
- Source documents and extraction jobs.
- Requirements and evidence.
- Clarification questions and deliverables.
- Blueprint proposals and decisions.
- Exports and job status.

## Long-running operations
Document extraction, AI analysis and export generation may be asynchronous. Return a job or operation resource with a state, timestamps and safe error summary. Clients should poll or subscribe using a documented mechanism; do not assume a specific transport before implementation.

## Contract discipline
Define authoritative runtime schemas in `apps/api/app/schemas/`, publish language-neutral OpenAPI snapshots, schemas and examples under `packages/contracts/`, and generate or validate client types from them per [ADR-008](ADR-008-CANONICAL-FOLDER-BOUNDARIES.md). Include examples, validation rules, authorization requirements, idempotency behavior and expected failure cases.

## Security
Validate workspace ownership server-side. Enforce upload limits and content inspection. Apply rate limits to expensive operations. Treat uploaded content and model output as untrusted input.
