# Coding Standards

## General
Prefer readable, typed, testable code. Keep modules cohesive and dependencies explicit. Avoid speculative abstractions and hidden side effects.

## Python backend
- Use type hints and Pydantic request/response models.
- Keep domain logic out of route handlers.
- Use async consistently at I/O boundaries; do not block the event loop.
- Manage database transactions explicitly.
- Validate external provider responses.
- Format and lint consistently with the selected Ruff configuration.

## TypeScript frontend
- Keep components focused and accessible.
- Type API boundaries; avoid any unless justified.
- Separate server state from local UI state.
- Handle loading, empty, error and success states.
- Do not place secrets in client code.
- Follow the selected ESLint and formatter configuration.

## Database
Use migrations for schema changes. Add constraints for invariants. Avoid N+1 queries and unbounded reads. Document indexes with query rationale.

## Pull requests
Keep changes scoped, include tests and documentation, explain tradeoffs, and avoid unrelated formatting churn. Never commit secrets or generated build artefacts.
