# Deployment Infrastructure

- **Status:** Directory anchor only — no deployment manifests exist yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`).
- **Canonical boundary:** [ADR-008](../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Environment-specific deployment configuration templates (staging/production separation) aligned with [Deployment Architecture](../../docs/architecture/DEPLOYMENT_ARCHITECTURE.md).

## Boundaries and rules
- Keep local, staging, and production configurations strictly separated.
- Never commit secrets, state files, private certificates, or production data.
