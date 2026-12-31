# Threat Model

## Status
Initial threat-model baseline. Validate and update as implementation and deployment choices become concrete.

## Assets
Original requests, uploaded documents, extracted text, evidence, project briefs, user identities, workspace memberships, decisions, exports, API credentials and audit records.

## Trust boundaries
Browser to API; API to database; API to object storage; API to AI/model providers; asynchronous workers to queues and dependencies; administrators to production systems.

## Threats and controls
| Threat | Primary controls |
|---|---|
| Cross-workspace data exposure | Server-side authorization, tenant-scoped queries, RLS tests |
| Malicious uploads | Allowlisted formats, size limits, content inspection, isolated parsing |
| Prompt injection in documents | Treat document text as untrusted data, isolate instructions, validate outputs |
| Model hallucination | Evidence requirements, deterministic validation, human approval |
| Credential leakage | Secret manager, redaction, rotation, least privilege |
| Abuse of expensive AI endpoints | Rate limits, quotas, bounded concurrency and timeouts |
| Export URL leakage | Short-lived authorized downloads and access checks |
| Dependency compromise | Lockfiles, vulnerability scanning, pinned/reviewed updates |
| Audit tampering | Restricted write access, append-oriented records and monitoring |

## AI-specific risks
Documents may contain adversarial instructions. Models may return malformed output, unsupported claims, sensitive content or unsafe links. Never execute generated code or render arbitrary model HTML. Use allowlisted schemas and deterministic component rendering.

## Review cadence
Review before public launch, after major architecture changes, after security incidents and when new data processors or integrations are introduced.
