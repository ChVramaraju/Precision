# Database Schema

## Status
Proposed logical schema for review. This is not evidence that migrations or tables have been implemented.

## Design principles
- PostgreSQL is the system of record for project data.
- Every project aggregate is workspace scoped.
- Preserve the user's original request as immutable source material.
- Store AI output separately from accepted human decisions.
- Use explicit foreign keys, constraints, timestamps and actor attribution.
- Store files in object storage; persist metadata and integrity information in PostgreSQL.
- Add vector columns only where a measured retrieval use case justifies them.

## Core entities

| Entity | Purpose |
|---|---|
| workspaces | Isolation and ownership boundary |
| users | Authenticated identity reference |
| workspace_memberships | User role in a workspace |
| projects | Root project aggregate |
| source_documents | Original request and uploaded source metadata |
| source_chunks | Normalized text spans with offsets |
| requirements | Extracted requirement records |
| evidence_spans | Exact source location supporting a claim |
| clarification_questions | Questions for unclear or missing information |
| deliverables | Proposed or confirmed outputs |
| blueprint_proposals | AI-generated architecture or scope proposals |
| decisions | Human acceptance, edit or rejection decisions |
| project_versions | Immutable project snapshots |
| audit_events | Security and business audit trail |
| exports | Generated export metadata |

## Requirement record
A requirement should include an ID, project ID, title, description, status, source type, optional source document, advisory confidence, timestamps and creator.

Status is exactly CONFIRMED, UNCLEAR or MISSING. A CONFIRMED requirement must have traceable evidence or an explicitly recorded authorized decision. UNCLEAR means information exists but is ambiguous. MISSING means the source does not specify the information. Do not introduce a fourth state.

## Evidence integrity
Evidence spans should record document ID, page or section where available, character or token offsets, exact quoted text, and extraction version. Validate that the quote corresponds to the stored source representation. Never silently rewrite the original request.

## Proposal and decision separation
AI-generated proposals remain proposals. Acceptance, modification and rejection must be explicit human decisions with actor, timestamp, rationale and affected entity IDs. Do not mutate confirmed scope merely because a model produced a suggestion.

## Data types and constraints
- UUID primary keys are recommended for externally referenced entities.
- Use timestamptz for event timestamps.
- Use constrained text or PostgreSQL enums for fixed status values; migration policy must preserve compatibility.
- Use jsonb only for versioned, validated structured payloads, not as a substitute for relational integrity.
- Use unique constraints for workspace membership and stable external identifiers.
- Define soft deletion and retention only after product and legal review.

## Open decisions
The team must confirm exact column types, tenancy strategy, retention windows, storage provider, and whether embeddings are required before implementation. See [DATA_MODEL](./DATA_MODEL.md), [ENTITY_RELATIONSHIPS](./ENTITY_RELATIONSHIPS.md), and [MIGRATION_STRATEGY](./MIGRATION_STRATEGY.md).
