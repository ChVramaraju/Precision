# Storage Integration Adapter

- **Status:** Directory anchor only — no storage adapter exists yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`).
- **Canonical boundary:** [ADR-008](../../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Signed, workspace-scoped object storage adapter boundary (e.g., source uploads and generated exports).

## Boundaries and rules
- Enforce file size, MIME type, file signature, and workspace ownership checks server-side.
- Store uploaded source files separately from normalized extracted text where practical.
- Never expose storage service-role keys or permanent public URLs for private project assets.
