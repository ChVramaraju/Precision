# Observability

- **Status:** Directory anchor only — no telemetry setup exists yet.
- **Owner:** Venkata Rama Raju Chekuri (`ramaraju/backend`).
- **Canonical boundary:** [ADR-008](../../../../docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).

## Purpose
Safe structured logging, request correlation IDs, metrics, health/readiness probes, and tracing setup.

## Boundaries and rules
- Never log secrets, API keys, authorization headers, raw private customer requests, or unnecessary personal data.
- Include request/job correlation identifiers to diagnose failures without exposing internal stack traces to clients.
- See [Observability and Logging](../../../../docs/engineering/OBSERVABILITY_AND_LOGGING.md).
