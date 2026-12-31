# AGENTS.md — Precision Engineering Instructions

These instructions apply to AI coding assistants and contributors working in this repository.

## Product invariants
1. Preserve the original client request.
2. Use exactly three requirement states: `CONFIRMED`, `UNCLEAR`, `MISSING`.
3. A confirmed item requires traceable source evidence or an explicitly recorded client approval.
4. Unclear means the topic is mentioned but insufficiently defined.
5. Missing means not specified by the source request or recorded decisions.
6. Never silently convert an AI suggestion, common convention or inferred feature into a confirmed requirement.
7. Recommendations (portals/pages/modules/features/wireframes) must be visibly separate from client-confirmed scope.
8. Client decisions must capture actor/role, status, timestamp, rationale if supplied and affected blueprint entities.
9. Potential contradiction detection is advisory until reviewed; similarity alone does not prove contradiction.
10. Keep AI model output untrusted until schema, source evidence and deterministic validation checks pass.

## Architecture boundaries
- Frontend: `apps/web`.
- Backend/API: `apps/api`.
- Shared contracts: `packages/contracts`.
- Infrastructure and cross-app tests: `infra/` and `tests/`.
- AI orchestration, model adapters and document-processing interfaces are owned by the backend integration boundary under `apps/api/app/integrations/`; isolate deployable workers only when an evaluated workload requires them.
- Database models and migrations: `apps/api/app/db/{models,migrations}/`.
- Shared language-neutral API contracts and examples: `packages/contracts/`; backend Pydantic schemas remain authoritative at runtime.
- Product and engineering decisions must be documented under `docs/`.

## Coding rules
- Follow the existing package manager and language versions once locked. Do not silently change them.
- TypeScript strict mode; avoid `any` unless justified and isolated.
- Python type hints for public functions; use Pydantic models at API boundaries.
- Keep business logic out of route handlers and UI components.
- Make side effects explicit and testable.
- Validate all external input; enforce authorization on the server.
- Never put secrets in source code, client bundles, logs or test fixtures.
- Use migrations for database changes; never rely on undocumented manual schema edits.
- Add tests for classification, evidence-span matching, approval transitions and blueprint versioning.
- Add accessible labels, keyboard behavior and visible focus states to UI controls.

## AI-specific rules
- Prefer schema-constrained outputs and bounded enumerations.
- Store evidence offsets or exact source quotations alongside extracted requirements.
- Verify quoted text is actually present in the original request.
- Do not treat confidence scores as proof.
- Keep model, prompt/schema version and validation outcomes for reproducibility, while minimizing personal data.
- Build evaluation fixtures with synthetic or permissioned requests; do not fabricate user research or test results.
- Provide graceful handling for model timeouts, invalid JSON, rate limits and partial outputs.

## Collaboration and Git
- Respect the branch ownership and PR rules in `CONTRIBUTING.md`.
- Feature branches merge to `develop` through review.
- Never push directly to `main`; only the final approved release PR may merge into `main`.
- Do not rewrite shared branch history without explicit approval.

## Reporting
When completing a task, report:
- files changed,
- behavior implemented,
- tests run and actual results,
- configuration or migration steps,
- known limitations and follow-up work.
Never state a test passed unless it was actually run.
