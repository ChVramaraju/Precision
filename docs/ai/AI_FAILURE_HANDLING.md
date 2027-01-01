# AI Failure Handling and Operational Controls

## Failure classes
Provider timeout; rate limit; quota/billing exhaustion; network failure; malformed JSON; schema mismatch; missing evidence; invalid offsets; low-quality OCR; unsupported language; model refusal; partial response; provider outage.

## Required behavior
- Use bounded timeouts and retries only for transient failures.
- Apply exponential backoff with jitter where appropriate.
- Use idempotency for job submission.
- Preserve original request and completed user edits.
- Store failed run status and sanitized diagnostic metadata.
- Never persist invalid model output as confirmed requirements.
- Offer retry or manual review where safe.

## Job states
queued, processing, needs_review, completed, failed, cancelled. State transitions are validated server-side.

## Observability
Track request/job correlation IDs, provider/model, latency, token usage, cost estimate, retry count, schema validation outcome and error category. Avoid logging full customer request text by default.

## Fallback
A fallback provider is not automatically equivalent. Use it only when its schema, privacy, language, quality and cost behavior are validated. Clearly disclose provider/model changes.
