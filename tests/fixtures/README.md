# Shared Test Fixtures

- **Status:** Directory anchor only — no fixtures exist yet.
- **Owner:** Shared across workstreams; coordinated by `ramaraju/backend`.
- **Canonical boundary:** [ADR-008](../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Reusable, synthetic, sanitized sample requests and test payloads shared across contract, E2E, and evaluation suites.

## Boundaries and rules
- Never commit real customer requests, personal data, private documents, or API keys.
- Label synthetic fixtures clearly and never present them as real user research.
