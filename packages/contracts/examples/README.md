# Contract Examples

- **Status:** Directory anchor only — no payload examples exist yet.
- **Owner:** Shared across workstreams; coordinated by `ramaraju/backend`.
- **Canonical boundary:** [ADR-008](../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Synthetic, versioned request/response and wireframe payload examples aligned with `openapi/` and `schemas/`.

## Boundaries and rules
- Use strictly synthetic, sanitized data — never real client requests, credentials, or personal data.
- Keep examples synchronized with schema versions and compatibility tests in [tests/contract/](../../../tests/contract/README.md).
