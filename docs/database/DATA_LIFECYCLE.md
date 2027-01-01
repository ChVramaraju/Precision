# Data Lifecycle

## Status
Policy proposal requiring product, security and legal review before production use.

## Data classes
- User-provided project requests and uploaded source documents.
- Extracted text, chunks and evidence spans.
- Requirements, questions, deliverables and project metadata.
- AI-generated proposals, model traces and evaluation metadata.
- Human decisions, project versions and exports.
- Authentication references, workspace membership and audit events.

## Lifecycle stages
1. Collection: collect only information needed for the stated workflow.
2. Validation: validate file type, size, encoding and structured payloads.
3. Processing: extract text and create derived artefacts with provenance.
4. Use: enforce workspace authorization for every access.
5. Retention: apply an approved retention schedule per data class.
6. Export: include only authorized project data and label generated content appropriately.
7. Deletion: remove source and derived data consistently, subject to documented legal or operational holds.
8. Backup expiry: ensure deleted data ages out of backups according to the approved schedule.

## Provenance
Store source identity, extraction version, processing timestamp and model or prompt version where relevant. Preserve original request content independently of normalized or generated representations.

## Retention decisions required
The team must approve retention durations, backup retention, account deletion semantics, audit retention, export expiry, and handling of legal holds. Do not invent retention periods in code.

## Backup and recovery
Define recovery point objective, recovery time objective, encryption, access restrictions and restore drills. Backups must be monitored and restoration tested; a successful backup job alone does not prove recoverability.

## Deletion verification
A deletion workflow should enumerate source objects and derived records, remove or schedule removal from object storage, database, search indexes, caches and exports where feasible, and record a minimal audit event without retaining deleted content.
