# Frontend Screen States and Interaction Rules

Every screen defines: initial loading, no data, populated, partial data, validation error, network error, provider failure, permission denial and retry behavior where relevant.

## Intake
Disable submission for empty input; show character guidance and privacy note; preserve draft text on recoverable failure.

## Analysis
Show explicit job state and stage progress only when backend reports it. Do not fabricate percentage progress. Support safe retry and prevent duplicate submissions.

## Requirement workspace
Keep original source visible or quickly accessible. Selecting an item highlights its exact source span. Show provenance, reviewer changes and confidence as advisory metadata only.

## Gaps and questions
Group by priority and unresolved topic. Each question links to the gap it addresses. Allow edits without changing source evidence.

## Brief editor
Autosave status must be truthful. Show unresolved fields as “To be confirmed”. Provide unsaved-change protection and accessible editor controls.

## Architect and preview
Mark every unapproved item Proposed. Accept/edit/reject actions require confirmation where they change scope. Preview renderer reports unsupported schema/component versions clearly.

## Decisions and history
Display actor, role, time, rationale and affected entities. Historical versions are read-only; restoration creates a new version.

## Error presentation
Use actionable messages without leaking stack traces, provider payloads, secrets or personal data. Correlate errors with request IDs for support.
