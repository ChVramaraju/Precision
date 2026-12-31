# Contract Tests

- **Status:** Directory anchor only — no contract tests exist yet.
- **Owner:** Cross-workstream quality asset; coordinated by `ramaraju/backend`, `sanjeeth/frontend`, and `nikhil/db`.
- **Canonical boundary:** [ADR-008](../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Compatibility tests verifying API responses, generated client types, and JSON schemas match [packages/contracts/](../../packages/contracts/README.md).

## Boundaries and rules
- Test schema versions explicitly, including invalid/untrusted payload rejection and backward-compatibility expectations.
- Keep fixtures synthetic and sanitized.
