# Source Intake Feature

- **Status:** Directory anchor only — no feature code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Project request intake editor, optional document intake entry points (when enabled), and truthful analysis job progress display.

## Boundaries and rules
- Disable submission for empty input, show character guidance and privacy notice, and preserve draft text on recoverable failures.
- Prevent duplicate submissions and support safe retry.
- Show job state and stage progress only when reported by the backend — never fabricate percentage progress.
