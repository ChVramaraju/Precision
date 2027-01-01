# Background Workers Boundary

- **Status:** Directory anchor only — conditional capability; no worker process exists yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`), coordinated with `sanjay/ai-ml` for long-running AI/document jobs.
- **Canonical boundary:** [ADR-008](../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Reserved boundary for asynchronous jobs (document extraction, long-running analysis, export generation) if latency or reliability requires background execution.

## Boundaries and rules
- Do not introduce Redis/ARQ infrastructure or separate deployable worker services until measured workload justifies the operational overhead.
- Job payloads must be schema-validated, idempotent, workspace-scoped, and expose truthful states (`queued`, `processing`, `needs_review`, `completed`, `failed`).
- Never retry non-idempotent side effects without an explicit idempotency strategy.
