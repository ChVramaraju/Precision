# Evidence Alignment and Requirement Classification

## Canonical source
The original request is immutable. Analysis may use normalized working text, but every evidence reference maps to the canonical source with documented offset semantics.

## States
- CONFIRMED: explicit source statement or authorized accepted decision, with verified provenance.
- UNCLEAR: topic is mentioned but scope, actor, behavior, timing, constraints or acceptance is insufficiently defined.
- MISSING: absent from the request and accepted decision record.

## Evidence validation
Check exact quote equality, start/end bounds, source ID, encoding and offset convention. If text normalization affects offsets, maintain a mapping to canonical source offsets. Never create a source quote for Missing.

## Classification policy
A model may suggest a state, but deterministic invariants constrain it. A candidate cannot be Confirmed without evidence or accepted decision provenance. Confidence is advisory and does not override evidence. Human corrections are recorded with actor, time and rationale.

## Examples
“Students can view attendance” supports a student attendance-view capability. It does not automatically confirm a parent portal, payment flow, notifications or mobile app. Those may be proposed or marked missing/unclear depending on context.

## Reanalysis
Preserve prior analysis runs and manual edits. Show differences and request review when new analysis conflicts with approved decisions.
