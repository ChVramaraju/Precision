# Integration Architecture

## Integration principles
- Internal modules communicate through typed interfaces and versioned contracts.
- External AI, document and storage providers are isolated behind adapters under `apps/api/app/integrations/` initially per [ADR-008](ADR-008-CANONICAL-FOLDER-BOUNDARIES.md).
- Separate worker deployables are introduced only when measured workload, scaling or isolation needs justify them.
- API and database are authoritative for permissions and accepted scope.
- Provider failures must not corrupt project state.
- Every integration has timeout, bounded retry, idempotency and observability rules.

## Logical integrations
| Integration | Purpose | Boundary | Status |
|---|---|---|---|
| Web → FastAPI | User and project operations | JSON REST/OpenAPI | Planned |
| FastAPI → PostgreSQL | Durable project state | Repository/service layer | Planned |
| FastAPI → Gemini | Structured extraction/reasoning | `apps/api/app/integrations/ai/` LLM adapter | Candidate |
| `apps/api/app/integrations/ai/` → HF models | Embedding/rerank/NLI/language tasks | Model adapters | Conditional |
| API → Supabase Storage | Source and export files | `apps/api/app/integrations/storage/` | Conditional |
| Document adapter / optional worker → OCR | PDF text/image extraction | `apps/api/app/integrations/documents/` (worker only when justified) | Conditional |
| API → Sarvam | STT/TTS | `apps/api/app/integrations/ai/` voice adapter | Conditional |
| Worker → Redis/ARQ | Long-running jobs | `apps/api/app/workers/` job payload schema | Conditional |
| n8n/Resend | Optional notification workflow | Signed webhook/API | Conditional |

## Contract requirements
Every provider adapter documents request/response schema, authentication, timeout, retry policy, rate-limit handling, data sent, retention terms, cost measurement, failure mapping and test doubles.

## Webhook security
Verify signature with constant-time comparison, timestamp freshness and replay protection. Validate event schema and idempotency. Restrict outbound network destinations and never trust provider callback payloads without validation.

## Data flow
Original request is stored before analysis. Model output is parsed and validated. Evidence aligner verifies source spans. Only validated output is persisted as candidate records. User decisions are recorded through authorized application services. Exports are generated from a selected blueprint version.
