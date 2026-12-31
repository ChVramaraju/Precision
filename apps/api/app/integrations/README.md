# External Integrations Boundary

- **Status:** Directory anchor only — no provider adapters exist yet.
- **Owner:** Shared boundary inside `apps/api/` per [ADR-008](../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).
  - `ai/` and `documents/` (not created on this branch): **reserved for Boda Sanjay Kumar (`sanjay/ai-ml`, PR #3)**.
  - `storage/`: **Venkata Rama Raju Chekuri (`ramaraju/backend`)**.

## Purpose
Single adapter boundary for external AI models, document/OCR pipelines, and object storage while Precision runs as a modular monolith.

## Boundaries and rules
- Keep AI orchestration, model adapters, and document-processing interfaces behind this boundary initially; do not create a speculative top-level `services/` microservice root.
- Isolate separately deployed workers only when measured workload, scaling, or isolation requirements justify them.
- Every adapter must define typed input/output, timeouts, bounded retries, rate-limit handling, sanitized error mapping, and provenance metadata.
- Treat all external provider output as untrusted until deterministic validation passes.
