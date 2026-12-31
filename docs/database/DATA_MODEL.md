# Data Model — Conceptual Baseline

The exact schema will be finalized by the database owner through reviewed migrations.

## Core entities
- User / Membership: identity and project access.
- Project: owner, name, lifecycle, current blueprint version.
- SourceRequest: immutable original request, content hash, source metadata.
- AnalysisRun: model/provider, prompt/schema version, status, timings and validation result.
- Requirement: normalized statement, state, rationale, provenance and reviewer status.
- EvidenceSpan: requirement ID, source ID, exact text, start/end offsets and verification status.
- Gap: unresolved field, reason, priority and linked requirement.
- ClarificationQuestion: question text, priority, linked gap and resolution status.
- Deliverable: checklist item and source requirement/approved decision.
- ArchitectureNode: portal/page/module/feature, parent relationship, proposal status and rationale.
- ArchitectureEdge: typed relationship between nodes.
- VisualSpec: schema-validated wireframe JSON linked to page and version.
- Feedback: reviewer comment and target entity.
- Decision: pending/accepted/edited/rejected, actor, timestamp, rationale and affected entity IDs.
- BlueprintVersion: immutable snapshot/reference, version number, parent version, actor and reason.
- ExportArtifact: type, storage key, version, created by and status.

## Key constraints
- All project-owned records contain project_id.
- Authorization must be enforceable in API and database policies.
- Confirmed requirements require verified evidence or approved decision provenance.
- Evidence spans must point to the immutable source request or recorded decision.
- Rejected proposals remain auditable but are not current approved scope.
- Approved changes create a new blueprint version.
