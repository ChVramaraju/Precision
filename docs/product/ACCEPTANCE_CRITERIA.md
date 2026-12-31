# Product Acceptance Criteria

## Global acceptance rules
- A feature is not accepted based on screenshots alone; behavior, data integrity and tests must be checked.
- AI output is untrusted until schema and deterministic validation pass.
- No test result or user-research outcome may be claimed unless actually observed.

## Intake
- Empty and oversized requests are rejected with actionable messages.
- Original request is persisted byte-for-byte or with a documented canonical text encoding; normalization never replaces the source.
- Duplicate submission protection prevents accidental duplicate analysis jobs.

## Evidence and classification
- Every Confirmed candidate has a verified quote/span or accepted decision reference.
- Evidence offsets map to the stored immutable source.
- Unclear and Missing are distinct.
- Missing has no fabricated quote.
- A user correction is attributed and retained.
- Reanalysis does not silently overwrite manual edits.

## Gap intelligence
- Each question links to an unresolved item and explains why it matters.
- Priority is explainable and editable.
- Potential conflicts show both statements and remain advisory pending human review.

## Brief and checklist
- Brief includes only supported facts and accepted decisions.
- Unknowns are visibly marked for confirmation.
- Checklist contains confirmed/approved deliverables only.
- Copy operation preserves meaningful headings and list structure.

## Product architect and wireframes
- Every generated node is marked Proposed until accepted.
- Each proposal includes rationale and source links when applicable.
- Accept/edit/reject transitions are authorized and audited.
- Renderer validates JSON against a versioned schema and allowlisted components; arbitrary code is never executed.
- Preview changes are versioned and linked to the relevant architecture node.

## Decisions and versions
- Decision records contain actor, role, timestamp, status, rationale and affected entities.
- Accepted scope changes create a new blueprint version.
- Historical versions are immutable; restoration creates a new version.

## Security and reliability
- Cross-project access is denied server-side.
- Secrets never appear in client bundles or logs.
- Provider timeout, malformed output and rate limits produce recoverable states.
- Uploads are size/type/signature validated if document intake is enabled.

## Release gate
A release candidate requires automated checks, critical workflow E2E, security review, accessible primary flow, deployment smoke test, known-limitations list and accurate disclosure of models, APIs, datasets and external services.
