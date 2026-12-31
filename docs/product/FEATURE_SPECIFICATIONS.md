# Feature Specifications

## Project Intake
- Single primary pasted-text request.
- Preserve raw text and project metadata.
- Validate empty input and configured maximum length.
- Create an analysis job with explicit status.

## Requirement Intelligence Center
- Display original request alongside extracted candidates.
- Candidate fields: title, normalized statement, state, source spans, explanation, confidence (advisory only), origin (request/approved decision/model proposal), reviewer edits.
- Filters by state and source.
- Selecting a candidate highlights its supporting original text.
- No source span means the candidate cannot be Confirmed.

## Gap & Decision Intelligence
- Detect vague phrases and unresolved dimensions (actor, action, object, constraints, timing, acceptance).
- Separate missing fields from unclear fields.
- Generate prioritized questions with reason and linked unresolved item.
- Potential contradiction flags must quote both statements and explain the possible conflict; require human review.

## AI Product Architect
- Inputs: confirmed requirements and approved decisions.
- Outputs: proposed actors/portals/pages/modules/features/navigation/user journeys.
- Every proposal includes rationale and linked source requirement IDs where applicable.
- Status lifecycle: proposed → accepted / edited / rejected.
- Proposals do not become confirmed scope without approval.

## Visual Preview Studio
- JSON-driven, schema-constrained page specification.
- Render only components from an allowlisted component registry.
- Editable wireframe structure: page sections, components, labels, layout and responsive hints.
- Alternative designs are separate proposals, not requirements.
- Save preview against architecture node and blueprint version.

## Client Feedback & Decisions
- Feedback links to a requirement, architecture node, preview or project-level issue.
- Decision status: pending, accepted, edited, rejected.
- Record reviewer identity/role, timestamp, rationale and affected entity IDs.
- Confirm authorization before applying accepted decisions.

## Unified Project Blueprint
- Central project aggregate links all project entities.
- Provide traceability in both directions where practical.
- Version records capture the state after approved change.
- Support current version and historical inspection.

## Brief & Handoff
- Editable sections: project summary, objectives, confirmed scope, deliverables, constraints, responsibilities, assumptions requiring confirmation, questions, acceptance criteria (only if stated/approved).
- Unknown fields display “To be confirmed”.
- Copy output; export can be added after core flow passes acceptance.
