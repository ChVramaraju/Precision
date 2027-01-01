# Test Cases

## Status
Baseline test inventory. Cases must be implemented in the appropriate test suites.

## Product correctness
- Original request is preserved exactly.
- Explicit statements can be traced to source evidence.
- Ambiguous statements are UNCLEAR, not silently confirmed.
- Unspecified information is MISSING, not guessed.
- Confirmed requirements have evidence or an authorized decision.
- AI proposals remain unaccepted until a human decision.
- Accept, edit and reject actions record actor and rationale.
- Project versions remain immutable.

## Authorization
- Anonymous callers cannot access protected resources.
- A workspace member cannot access another workspace's projects.
- Role restrictions apply to edits, membership management and exports.
- Background jobs re-check authorization.
- Expired or forged tokens are rejected.

## Document processing
- Valid supported files are accepted within limits.
- Unsupported, oversized and malformed files are rejected safely.
- Extraction failures do not corrupt original source records.
- Evidence offsets and quotes remain consistent with extracted text.

## Reliability
- Provider timeout and malformed output are handled.
- Retries are bounded and idempotent.
- Partial job failures are visible.
- Export download authorization is enforced.
- Database migration upgrade path is tested.

## UX
Test loading, empty, error, retry, success, keyboard navigation, responsive layouts and accessibility semantics for every major screen.
