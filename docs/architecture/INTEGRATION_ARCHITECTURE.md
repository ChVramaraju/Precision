# Integration Architecture

## Integration principles
- Internal modules communicate through typed interfaces and versioned contracts.
- External providers are isolated behind adapters.
- API and database are authoritative for permissions and accepted scope.
- Provider failures must not corrupt project state.
- Every integration has timeout, bounded retry, idempotency and observability rules.

## Logical integrations
| Integration | Purpose | Boundary | Status |
|---|---|---|---|
| Web → FastAPI | User and project operations | JSON REST/OpenAPI | Planned |
| FastAPI → PostgreSQL | Durable project state | Repository/service layer | Planned |
| FastAPI → Gemini | Structured extraction/reasoning | LLM adapter | Candidate |
| AI engine → HF models | Embedding/rerank/NLI/language tasks | Model adapters | Conditional |
| API → Supabase Storage | Source and export files | Signed/scoped storage access | Conditional |
| Worker → OCR | PDF text/image extraction | Document job contract | Conditional |
| API → Sarvam | STT/TTS | Voice adapter | Conditional |
| Worker → Redis/ARQ | Long-running jobs | Job payload schema | Conditional |
| n8n/Resend | Optional notification workflow | Signed webhook/API | Conditional |

## Contract requirements
Every provider adapter documents request/response schema, authentication, timeout, retry policy, rate-limit handling, data sent, retention terms, cost measurement, failure mapping and test doubles.

## Webhook security
Verify signature with constant-time comparison, timestamp freshness and replay protection. Validate event schema and idempotency. Restrict outbound network destinations and never trust provider callback payloads without validation.

## Data flow
Original request is stored before analysis. Model output is parsed and validated. Evidence aligner verifies source spans. Only validated output is persisted as candidate records. User decisions are recorded through authorized application services. Exports are generated from a selected blueprint version.
