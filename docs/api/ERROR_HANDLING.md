# Error Handling

## Principles
Errors must be safe, actionable, consistent and observable. Do not expose stack traces, SQL, tokens, provider secrets or raw model prompts to clients.

## Categories
- Validation: malformed or out-of-range input.
- Authentication: missing or invalid identity.
- Authorization: caller lacks permission.
- Not found: resource does not exist or is not visible to caller.
- Conflict: state transition or version conflict.
- Rate limited: caller exceeded a documented limit.
- Dependency failure: database, storage or AI provider unavailable.
- Internal: unexpected server failure.

## Response envelope
Use a stable error code, concise message, request/correlation ID and optional field-level validation details. Keep HTTP status semantics consistent.

## Retry behavior
Retry only transient dependency failures with bounded exponential backoff and jitter. Respect provider retry guidance. Do not automatically retry validation, authorization or conflict errors. Use idempotency keys for operations that may be retried.

## AI-specific failures
A model timeout, invalid schema, unsupported language or low-evidence result must not silently become a confirmed requirement. Preserve safe partial results where possible and mark the operation as needing retry or review.

## Observability
Log error category, request ID, operation, dependency and latency. Redact personal content and credentials. Alert on sustained rates and user-impacting dependency failures.
