# Precision API Reference (v1)

Generated from the authoritative runtime OpenAPI contract [`packages/contracts/openapi/precision-api-v1.openapi.json`](../../packages/contracts/openapi/precision-api-v1.openapi.json) and verified against `apps/api/app/api/v1/endpoints/`.

- **Total OpenAPI paths:** `85`
- **Total HTTP operations:** `111` (`101` Bearer JWT · `1` HMAC signed query · `9` Public)
- **Production base URL:** `https://precision-api-production.up.railway.app`
- **Local base URL:** `http://127.0.0.1:8000`
- **Interactive docs (dev/test only):** `/docs`, `/redoc`, `/api/v1/openapi.json` (disabled with HTTP `404` when `APP_ENV=production` unless `EXPOSE_DOCS=true`).
- **Auth mechanism:** Supabase Auth Bearer JWT (`ES256`/`RS256` JWKS verification). All protected endpoints validate tenant membership and execute under PostgreSQL Row-Level Security (`precision_app`, `NOBYPASSRLS`).

## Standard Error Envelope

All error responses follow [`packages/contracts/schemas/error-envelope-v1.schema.json`](../../packages/contracts/schemas/error-envelope-v1.schema.json):

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Human-readable description of the error.",
  "request_id": "correlation-id-uuid",
  "details": {}
}
```

Common status codes: `400` bad request / invalid signature, `401` missing or invalid JWT, `403` forbidden workspace role, `404` not found, `413` payload too large (`MAX_REQUEST_BODY_BYTES`), `422` schema/invariant/consent validation error, `501` optional provider unconfigured, `503` dependency unavailable.

## Endpoint Index

- [Health & System Status](#health--system-status) (6)
- [Authentication & Profile](#authentication--profile) (7)
- [Privacy & Data Rights](#privacy--data-rights) (4)
- [Workspaces & Invitations](#workspaces--invitations) (10)
- [Projects](#projects) (5)
- [Source Requests (Immutable Intake)](#source-requests-immutable-intake) (2)
- [Source Files & Private Storage](#source-files--private-storage) (7)
- [Requirements, Evidence & Gaps](#requirements-evidence--gaps) (11)
- [Clarifications](#clarifications) (4)
- [Architecture Graph](#architecture-graph) (7)
- [Visual Preview Studio & Contracts](#visual-preview-studio--contracts) (3)
- [Decisions](#decisions) (3)
- [Blueprints & Version History](#blueprints--version-history) (8)
- [Brief Builder](#brief-builder) (3)
- [Deliverables](#deliverables) (3)
- [Exports](#exports) (3)
- [Comments & Activity](#comments--activity) (6)
- [AI Intelligence & Retrieval](#ai-intelligence--retrieval) (8)
- [Priya Assistant & Voice](#priya-assistant--voice) (8)
- [Integrations & AI Telemetry](#integrations--ai-telemetry) (3)

## Health & System Status

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health/live` | Public | — | `200, 422, 500` | Process liveness probe (v1) |
| `GET` | `/api/v1/health/ready` | Public | — | `200, 422, 500, 503` | Dependency readiness probe (v1) |
| `GET` | `/api/v1/system/status` | Public | — | `200, 422, 500` | Truthful runtime capability status |
| `GET` | `/health` | Public | — | `200, 422, 500` | Process liveness check |
| `GET` | `/health/live` | Public | — | `200, 422, 500` | Process liveness probe |
| `GET` | `/health/ready` | Public | — | `200, 422, 500, 503` | Dependency readiness probe |

## Authentication & Profile

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/logout` | Bearer JWT | — | `200, 401, 403, 422, 500, 501` | Record backend logout audit acknowledgement |
| `GET` | `/api/v1/auth/me` | Bearer JWT | — | `200, 401, 403, 422, 500, 501` | Get the verified authenticated user identity |
| `GET` | `/api/v1/auth/permissions` | Bearer JWT | — | `200, 401, 403, 422, 500, 501` | Evaluate caller permissions for an optional workspace |
| `GET` | `/api/v1/auth/profile` | Bearer JWT | — | `200, 401, 403, 422, 500, 501` | Fetch the caller's application UserProfile |
| `PATCH` | `/api/v1/auth/profile` | Bearer JWT | JSON | `200, 401, 403, 422, 500, 501` | Update editable UserProfile fields |
| `GET` | `/api/v1/auth/session` | Bearer JWT | — | `200, 401, 403, 422, 500, 501` | Inspect validated Supabase session metadata |
| `GET` | `/api/v1/auth/status` | Public | — | `200, 422, 500` | Supabase Auth and persistence readiness status |

## Privacy & Data Rights

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/privacy/deletion-requests` | Bearer JWT | JSON | `201, 422, 500` | Request Account Deletion |
| `POST` | `/api/v1/auth/privacy/deletion-requests/{request_id}/cancel` | Bearer JWT | — | `200, 422, 500` | Cancel Account Deletion |
| `POST` | `/api/v1/auth/privacy/exports` | Bearer JWT | — | `201, 422, 500` | Request Privacy Export |
| `GET` | `/api/v1/auth/privacy/requests` | Bearer JWT | — | `200, 422, 500` | List Privacy Requests |

## Workspaces & Invitations

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/workspaces` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Workspaces |
| `POST` | `/api/v1/workspaces` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Workspace |
| `GET` | `/api/v1/workspaces/{workspace_id}` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | Get Workspace |
| `PATCH` | `/api/v1/workspaces/{workspace_id}` | Bearer JWT | JSON | `200, 401, 403, 404, 409, 422, 500, 501` | Update Workspace |
| `GET` | `/api/v1/workspaces/{workspace_id}/invitations` | Bearer JWT | — | `200, 422, 500` | List Workspace Invitations |
| `POST` | `/api/v1/workspaces/{workspace_id}/invitations` | Bearer JWT | JSON | `201, 422, 500` | Create Workspace Invitation |
| `DELETE` | `/api/v1/workspaces/{workspace_id}/invitations/{invitation_id}` | Bearer JWT | — | `204, 422, 500` | Revoke Workspace Invitation |
| `GET` | `/api/v1/workspaces/{workspace_id}/members` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Workspace Members |
| `GET` | `/api/v1/workspaces/{workspace_id}/projects` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Projects |
| `POST` | `/api/v1/workspaces/{workspace_id}/projects` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Project |

## Projects

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `DELETE` | `/api/v1/projects/{project_id}` | Bearer JWT | — | `204, 401, 403, 404, 409, 422, 500, 501` | Delete Project |
| `GET` | `/api/v1/projects/{project_id}` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | Get Project |
| `PATCH` | `/api/v1/projects/{project_id}` | Bearer JWT | JSON | `200, 401, 403, 404, 409, 422, 500, 501` | Update Project |
| `GET` | `/api/v1/projects/{project_id}/bundle` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | Get Project Bundle |
| `POST` | `/api/v1/projects/{project_id}/duplicate` | Bearer JWT | — | `201, 422, 500` | Duplicate Project |

## Source Requests (Immutable Intake)

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/source-requests` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Source Requests |
| `POST` | `/api/v1/projects/{project_id}/source-requests` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Source Request |

## Source Files & Private Storage

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/source-files` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Source Files |
| `POST` | `/api/v1/projects/{project_id}/source-files` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Source File |
| `POST` | `/api/v1/projects/{project_id}/source-files/upload` | Bearer JWT | multipart/form-data | `201, 422, 500` | Upload Source File |
| `POST` | `/api/v1/projects/{project_id}/source-files/{file_id}/extract` | Bearer JWT | — | `200, 422, 500` | Extract Source File |
| `GET` | `/api/v1/projects/{project_id}/source-files/{file_id}/extractions` | Bearer JWT | — | `200, 422, 500` | List Source File Extractions |
| `GET` | `/api/v1/projects/{project_id}/source-files/{file_id}/signed-url` | Bearer JWT | — | `200, 422, 500` | Get Source File Signed Url |
| `GET` | `/api/v1/storage/download` | HMAC signed query | — | `200, 422, 500` | Download Signed Local Object |

## Requirements, Evidence & Gaps

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/gaps` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Gaps |
| `POST` | `/api/v1/projects/{project_id}/gaps` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Gap |
| `PATCH` | `/api/v1/projects/{project_id}/gaps/{gap_id}` | Bearer JWT | JSON | `200, 401, 403, 404, 409, 422, 500, 501` | Update Gap |
| `PATCH` | `/api/v1/projects/{project_id}/gaps/{gap_id}/details` | Bearer JWT | JSON | `200, 422, 500` | Edit Gap Details |
| `GET` | `/api/v1/projects/{project_id}/requirements` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Requirements |
| `POST` | `/api/v1/projects/{project_id}/requirements` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Requirement |
| `GET` | `/api/v1/projects/{project_id}/requirements/dependencies` | Bearer JWT | — | `200, 422, 500` | List Req Deps |
| `POST` | `/api/v1/projects/{project_id}/requirements/dependencies` | Bearer JWT | JSON | `201, 422, 500` | Create Req Dep |
| `DELETE` | `/api/v1/projects/{project_id}/requirements/dependencies/{dependency_id}` | Bearer JWT | — | `204, 422, 500` | Delete Req Dep |
| `PATCH` | `/api/v1/projects/{project_id}/requirements/{requirement_id}` | Bearer JWT | JSON | `200, 401, 403, 404, 409, 422, 500, 501` | Update Requirement |
| `POST` | `/api/v1/projects/{project_id}/requirements/{requirement_id}/evidence` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Add Evidence Span |

## Clarifications

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/clarifications` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Clarifications |
| `POST` | `/api/v1/projects/{project_id}/clarifications` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Clarification |
| `DELETE` | `/api/v1/projects/{project_id}/clarifications/{question_id}` | Bearer JWT | — | `204, 401, 403, 404, 409, 422, 500, 501` | Delete Clarification |
| `PATCH` | `/api/v1/projects/{project_id}/clarifications/{question_id}` | Bearer JWT | JSON | `200, 401, 403, 404, 409, 422, 500, 501` | Update Clarification |

## Architecture Graph

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/architecture` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Architecture Nodes |
| `POST` | `/api/v1/projects/{project_id}/architecture` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Architecture Node |
| `GET` | `/api/v1/projects/{project_id}/architecture/edges` | Bearer JWT | — | `200, 422, 500` | List Arch Edges |
| `POST` | `/api/v1/projects/{project_id}/architecture/edges` | Bearer JWT | JSON | `201, 422, 500` | Create Arch Edge |
| `DELETE` | `/api/v1/projects/{project_id}/architecture/edges/{edge_id}` | Bearer JWT | — | `204, 422, 500` | Delete Arch Edge |
| `PATCH` | `/api/v1/projects/{project_id}/architecture/{node_id}` | Bearer JWT | JSON | `200, 401, 403, 404, 409, 422, 500, 501` | Update Architecture Node |
| `PATCH` | `/api/v1/projects/{project_id}/architecture/{node_id}/content` | Bearer JWT | JSON | `200, 422, 500` | Edit Arch Node Content |

## Visual Preview Studio & Contracts

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/previews` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Visual Previews |
| `POST` | `/api/v1/projects/{project_id}/previews` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Visual Preview |
| `POST` | `/api/v1/visual-specs/validate` | Public | JSON | `200, 422, 500` | Validate a visual-spec-v1 JSON payload |

## Decisions

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/decisions` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Decisions |
| `POST` | `/api/v1/projects/{project_id}/decisions` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Decision |
| `PATCH` | `/api/v1/projects/{project_id}/decisions/{decision_id}` | Bearer JWT | JSON | `200, 401, 403, 404, 409, 422, 500, 501` | Update Decision |

## Blueprints & Version History

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/blueprints` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Blueprint Versions |
| `POST` | `/api/v1/projects/{project_id}/blueprints` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Blueprint Version |
| `GET` | `/api/v1/projects/{project_id}/blueprints/links` | Bearer JWT | — | `200, 422, 500` | List Bp Links |
| `POST` | `/api/v1/projects/{project_id}/blueprints/links` | Bearer JWT | JSON | `201, 422, 500` | Create Bp Link |
| `POST` | `/api/v1/projects/{project_id}/blueprints/{version_id}/restore` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Restore Blueprint Version |
| `GET` | `/api/v1/projects/{project_id}/versions` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Entity Versions |
| `GET` | `/api/v1/projects/{project_id}/versions/compare` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | Compare Versions |
| `POST` | `/api/v1/projects/{project_id}/versions/{version_id}/restore` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Restore Entity Version |

## Brief Builder

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/briefs` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Briefs |
| `POST` | `/api/v1/projects/{project_id}/briefs` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Brief |
| `PUT` | `/api/v1/projects/{project_id}/briefs/{brief_id}/sections/{section_key}` | Bearer JWT | JSON | `200, 401, 403, 404, 409, 422, 500, 501` | Upsert Brief Section |

## Deliverables

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/deliverables` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Deliverables |
| `POST` | `/api/v1/projects/{project_id}/deliverables` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Deliverable |
| `PATCH` | `/api/v1/projects/{project_id}/deliverables/{deliverable_id}` | Bearer JWT | JSON | `200, 401, 403, 404, 409, 422, 500, 501` | Update Deliverable |

## Exports

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/exports` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Exports |
| `POST` | `/api/v1/projects/{project_id}/exports` | Bearer JWT | JSON | `201, 401, 403, 404, 409, 422, 500, 501` | Create Export |
| `POST` | `/api/v1/projects/{project_id}/exports/generate` | Bearer JWT | JSON | `200, 422, 500` | Generate And Download Export |

## Comments & Activity

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects/{project_id}/activity` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Project Activity |
| `GET` | `/api/v1/projects/{project_id}/comments` | Bearer JWT | — | `200, 422, 500` | List Comments |
| `POST` | `/api/v1/projects/{project_id}/comments` | Bearer JWT | JSON | `201, 422, 500` | Create Comment |
| `DELETE` | `/api/v1/projects/{project_id}/comments/{comment_id}` | Bearer JWT | — | `204, 422, 500` | Delete Comment |
| `PATCH` | `/api/v1/projects/{project_id}/comments/{comment_id}` | Bearer JWT | JSON | `200, 422, 500` | Update Comment |
| `GET` | `/api/v1/workspaces/{workspace_id}/activity` | Bearer JWT | — | `200, 401, 403, 404, 409, 422, 500, 501` | List Workspace Activity |

## AI Intelligence & Retrieval

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/projects/{project_id}/ai/analyze-decision-impact` | Bearer JWT | JSON | `200, 422, 500` | Ai Analyze Decision Impact |
| `POST` | `/api/v1/projects/{project_id}/ai/analyze-requirements` | Bearer JWT | JSON | `200, 422, 500` | Ai Analyze Requirements |
| `POST` | `/api/v1/projects/{project_id}/ai/detect-conflicts` | Bearer JWT | — | `200, 422, 500` | Ai Detect Conflicts |
| `POST` | `/api/v1/projects/{project_id}/ai/generate-brief` | Bearer JWT | — | `200, 422, 500` | Ai Generate Brief |
| `POST` | `/api/v1/projects/{project_id}/ai/generate-clarifications` | Bearer JWT | — | `200, 422, 500` | Ai Generate Clarifications |
| `POST` | `/api/v1/projects/{project_id}/ai/propose-architecture` | Bearer JWT | — | `200, 422, 500` | Ai Propose Architecture |
| `GET` | `/api/v1/projects/{project_id}/analysis-runs` | Bearer JWT | — | `200, 422, 500` | List Analysis Runs |
| `GET` | `/api/v1/projects/{project_id}/retrieve` | Bearer JWT | — | `200, 422, 500` | Retrieve Context |

## Priya Assistant & Voice

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/assistant/voice/config` | Bearer JWT | — | `200, 422, 500` | Get Priya Voice Config |
| `POST` | `/api/v1/projects/{project_id}/assistant/chat` | Bearer JWT | JSON | `200, 422, 500` | Priya Assistant Chat |
| `GET` | `/api/v1/projects/{project_id}/assistant/conversations` | Bearer JWT | — | `200, 422, 500` | List Priya Conversations |
| `POST` | `/api/v1/projects/{project_id}/assistant/conversations` | Bearer JWT | JSON | `201, 422, 500` | Create Priya Conversation |
| `DELETE` | `/api/v1/projects/{project_id}/assistant/conversations/{conversation_id}` | Bearer JWT | — | `204, 422, 500` | Delete Priya Conversation |
| `GET` | `/api/v1/projects/{project_id}/assistant/conversations/{conversation_id}/messages` | Bearer JWT | — | `200, 422, 500` | List Priya Messages |
| `POST` | `/api/v1/projects/{project_id}/assistant/voice/synthesize` | Bearer JWT | JSON | `200, 422, 500` | Priya Voice Synthesize |
| `POST` | `/api/v1/projects/{project_id}/assistant/voice/transcribe` | Bearer JWT | multipart/form-data | `200, 422, 500` | Priya Voice Transcribe |

## Integrations & AI Telemetry

| Method | Path | Auth | Body | Responses | Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/ai/status` | Public | — | `200, 422, 500` | Get Ai Status |
| `GET` | `/api/v1/integrations/status` | Bearer JWT | — | `200, 422, 500` | Get Integrations Status |
| `GET` | `/api/v1/integrations/usage` | Bearer JWT | — | `200, 422, 500` | Get Integrations Usage |

## Related Contracts & Docs

- [Root README](../../README.md)
- [API Contracts](../api/API_CONTRACTS.md)
- [Authentication & Authorization](../api/AUTHENTICATION_AND_AUTHORIZATION.md)
- [Error Handling](../api/ERROR_HANDLING.md)
- [Environment Variables Reference](./ENVIRONMENT_VARIABLES.md)
