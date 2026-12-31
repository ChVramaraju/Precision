# Contributing to Precision

Thank you for contributing. Precision uses explicit workstream ownership and a PR-based integration model.

## Before coding
1. Read `README.md`, `AGENTS.md` and the relevant documents under `docs/`.
2. Confirm the task belongs to your workstream.
3. Check the current `develop` branch and existing PRs before changing shared contracts.
4. Create commits on your assigned branch only.

## Branch ownership
- `ramaraju/backend`: API, application services, system architecture and backend integration.
- `sanjeeth/frontend`: Next.js frontend, UI, design system and client-side workflows.
- `sanjay/ai-ml`: LLM integration, extraction, evidence alignment, NLP, OCR and model evaluation.
- `nikhil/db`: database schema, migrations, policies, persistence and query performance.
- `develop`: shared integration only; no individual feature development directly on this branch.
- `main`: release only; no direct pushes.

## Pull request policy
- Workstream PRs target `develop`, never `main`.
- PRs must explain purpose, scope, key decisions, tests, screenshots/API examples where relevant, environment changes, risks and follow-up work.
- Keep PRs focused and reasonably small.
- Do not merge your own PR without review from the team lead or an agreed reviewer.
- Resolve conflicts deliberately; never force-push shared branches without explicit coordination.
- The final release PR is `develop` → `main`, opened only after full integration and acceptance checks. Merge only with explicit team-lead approval.

## Quality gates
- No committed secrets or real user data.
- Update docs and examples when contracts or behavior change.
- Add tests for business rules and bug fixes.
- Validate accessibility and responsive behavior for UI changes.
- Ensure errors and uncertain AI output are explicit and recoverable.
- Do not claim a feature is complete until it works end to end and has been tested.

## Commit style
Use Conventional Commit-style messages where practical:
- `feat(scope): ...`
- `fix(scope): ...`
- `docs(scope): ...`
- `test(scope): ...`
- `refactor(scope): ...`
- `chore(scope): ...`

## Ownership and collaboration
The workstream owner is accountable for implementation quality, but shared contracts require coordination. API and data-model changes must be discussed across frontend, backend and database owners before integration.
