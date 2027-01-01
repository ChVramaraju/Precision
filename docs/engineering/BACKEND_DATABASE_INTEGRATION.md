# Backend Database Integration

- **OpenAPI Contract:** `packages/contracts/openapi/precision-api-v1.openapi.json` (`41` paths synced with live FastAPI app).
- **Database Engine:** `apps/api/app/db/session.py` (`DatabaseManager` lazy async engine, `pool_pre_ping=True`, bounded timeout, `apply_rls_user_context()` using `set_config('app.current_user_id', :uid, true)`).
- **Runtime Identity:** Connected live as `precision_app.naqkcmraefhpnbkubual` (`NOBYPASSRLS`) via Supabase Session Pooler (`ssl=require`). `effective_database_url()` normalizes `sslmode` → `ssl` automatically for `asyncpg`.

## Database-Backed API Endpoints (`/api/v1`)

| Domain | Endpoints | Auth & RBAC |
|---|---|---|
| **Health** | `GET /health/live`, `GET /health/ready`, `GET /api/v1/system/status` | Public probe (`SELECT 1` for `/health/ready`). |
| **Auth & Profile** | `GET /auth/status`, `GET /auth/me`, `GET /auth/session`, `GET/PATCH /auth/profile`, `GET /auth/permissions`, `POST /auth/logout` | Supabase JWT (`ES256`/`RS256` JWKS); idempotent `ensure_provisioned()`. |
| **Workspaces** | `GET/POST /workspaces`, `GET/PATCH /workspaces/{id}`, `GET /workspaces/{id}/members`, `GET /workspaces/{id}/activity` | `VIEWER` read, `OWNER` settings write, `ADMIN`/`OWNER` audit read. |
| **Projects** | `GET/POST /workspaces/{id}/projects`, `GET/PATCH /projects/{id}`, `GET /projects/{id}/activity` | Workspace membership enforced in app + RLS. |
| **Source Intake** | `GET/POST /projects/{id}/source-requests`, `GET/POST /projects/{id}/source-files` | Verbatim immutable text + SHA-256; safe object-storage keys only. |
| **Requirements & Evidence** | `GET/POST /projects/{id}/requirements`, `PATCH /projects/{id}/requirements/{rid}`, `POST .../evidence` | Strictly `CONFIRMED`/`UNCLEAR`/`MISSING`; `UNICODE_CODEPOINT` verified against `source_requests.original_text`. |
| **Gaps & Clarifications** | `GET/POST /projects/{id}/gaps`, `GET/POST /projects/{id}/clarifications`, `PATCH .../clarifications/{qid}` | Blocks fabricated answers for AI/sample origins. |
| **Architecture & Previews** | `GET/POST /projects/{id}/architecture`, `PATCH .../architecture/{nid}`, `GET/POST /projects/{id}/previews` | Proposal lifecycle separate from confirmed scope; `visual-spec-v1` two-pass validation. |
| **Decisions & Blueprints** | `GET/POST /projects/{id}/decisions`, `GET/POST /projects/{id}/blueprints`, `POST .../blueprints/{vid}/restore` | Attributed decisions; immutable snapshots; restore appends new version. |
| **Briefs, Deliverables, Exports & Versions** | `GET/POST /projects/{id}/briefs`, `PUT .../sections/{key}`, `GET/POST/PATCH .../deliverables`, `GET/POST .../exports`, `GET .../versions`, `POST .../versions/{vid}/restore` | Seeds canonical 9-section brief; `APPROVED` deliverables require decision ID; safe export keys; append-only version restore. |

## Safe Error Translation

Global handlers in `apps/api/app/core/errors.py` convert `IntegrityError` → `409 CONFLICT`, `DataError` → `422 VALIDATION_ERROR`, and `SQLAlchemyError` → `503 DEPENDENCY_UNAVAILABLE` without exposing SQL text, DSNs, credentials, or stack traces.

## Remaining Non-DB Dependencies

- AI/LLM analysis, OCR, voice/Priya live backend, and file-upload object-storage bucket adapters remain behind explicit unconfigured ports (never faked as live).
- Custom SMTP email delivery remains pending in Supabase Dashboard (`Confirm email` stays ON).
- Frontend workspace screens currently display demo fixtures pending P0 UI-to-API integration (`GET/PATCH /api/v1/auth/profile` and `/api/v1/auth/me` are already wired live!).
