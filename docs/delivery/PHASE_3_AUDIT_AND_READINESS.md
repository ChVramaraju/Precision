# Precision — Phase 3 Audit & Implementation Readiness Report

- **Date:** 2027-01-01
- **Repository:** `https://github.com/ChVramaraju/Precision`
- **Active worktree:** `C:\Users\Cheku\Projects\Precision-worktrees\sanjeeth-frontend`
- **Active branch:** `sanjeeth/frontend` (HEAD `bfa136a4b08cbd752c53bf89112d0ea2862adc92`, `[behind 1]` vs `origin/sanjeeth/frontend`)
- **Mode:** Read-only audit & implementation planning (zero application code, DB, migration, or Git mutations executed).
- **Status vocabulary:** `IMPLEMENTED`, `CONFIGURED`, `MOCK-VERIFIED`, `LIVE-VERIFIED`, `BLOCKED`, `NOT IMPLEMENTED`

---

## 1. Executive Summary

Precision has a verified modular-monolith foundation: Supabase Auth (`ES256` JWKS + Google OAuth PKCE), FastAPI + SQLAlchemy 2.x + Alembic head `0004_rls_fn_sec_definer` running on `precision_app` (`NOBYPASSRLS`) against `Precision-dev` (**PostgreSQL 17.12**), **45** OpenAPI paths, **27** normalized application tables (`28` total `public` tables including `alembic_version`), **95** RLS policies, and **8** immutability triggers.

Independent Phase 3 inspection confirmed the core Phase 2 baseline is intact and live-ready (`GET /health/ready` → `200`, `LIVE_OPENAPI_PATHS=45`), **and uncovered concrete contract, renderer, mapping, testing, and documentation gaps** that should be closed before live AI/LLM integration:

1. **Contract bug (High):** Promoting a deliverable to `APPROVED` from `DeliverablesView` omits `approved_by_decision_id`, which `PrecisionDomainService.update_deliverable()` strictly rejects with HTTP `422`.
2. **Visual Preview Studio schema drift (High):** `preview-studio-view.tsx` reads `props["body"]` on `alert` and `card` while backend `invariants.py` allows `alert.message` and `card.subtitle`. Only 12 of 24 allowlisted component types are rendered; `visual-spec-validator.ts` omits per-component prop-key and forbidden-key checks.
3. **Mapper data loss (Medium):** `precision-mapper.ts` drops `decisions.affected_entities_json`, `architecture_edges` (not in `ProjectBundleResponse`), `bundle.exports` history, and historical blueprint snapshots (`versions` reuses current `briefSections`). `blueprint-view.tsx` hardcodes `"1 verbatim"` regardless of `source_requests.length`.
4. **Missing live create/edit UIs (Medium):** No frontend forms exist to create live Requirements, Architecture nodes/edges, Decisions, Visual Preview specs, or Deliverables on empty PostgreSQL projects (backend POST routes already exist).
5. **Isolated PostgreSQL test DB blocked (High):** `TEST_DATABASE_URL` is blank; Docker CLI is installed (`DOCKER_CLI=PRESENT`), `psql` is installed (`PSQL_CLI=PRESENT`), but Docker Desktop's engine pipe is not running. All 3 `@pytest.mark.postgres` integration tests remain skipped.
6. **External integrations unconfigured (High):** Custom SMTP is off (2 emails/h), object storage is behind `UnconfiguredObjectStorage`, and AI/LLM/OCR/voice adapters are behind unimplemented ports (`apps/api/app/integrations/ports.py` has no `VoiceProviderPort` or multi-stage discovery ports yet).
7. **Stale documentation (Low):** `docs/database/DATABASE_SECURITY_HARDENING_PROPOSAL.md` still described `precision_app` hardening as unexecuted (`0002_hardened_grants_and_app_role`); a superseding notice has been added.

---

## 2. Current Repository and Git State

| Check | Observed Value |
|---|---|
| Active worktree | `C:\Users\Cheku\Projects\Precision-worktrees\sanjeeth-frontend` |
| Branch / HEAD | `sanjeeth/frontend` @ `bfa136a4b08cbd752c53bf89112d0ea2862adc92` |
| Upstream tracking | `origin/sanjeeth/frontend [behind 1]` (remote commit untouched; no pull executed) |
| Staged changes | `STAGED_CHARS=0` |
| Uncommitted tracked modifications | 20 files (`1295` insertions, `294` deletions) |
| Untracked entries | `apps/api/`, `apps/web/src/app/auth/`, `auth-provider.tsx`, `workspace-sync.tsx`, `src/lib/api/`, `src/lib/supabase/`, `src/proxy.ts`, `tests/precision-api.test.ts`, `docs/api/`, 6 `docs/database/*` files, 3 `docs/engineering/*` files, `packages/` |
| Original backend workspace | `C:\Users\Cheku\Projects\Precision` (`ramaraju/backend` @ `a7b6d2551af67ce5be33cd36316bf5a32f2bb879`, `34` status lines — untouched) |
| Running processes | `uvicorn` PID `8920` (`http://127.0.0.1:8000` healthy), `python` PIDs `2200`, `8752`, `node` PIDs present (`next dev` stopped after clean build) |
| Env booleans (`apps/api/.env`) | `DATABASE_URL=SET`, `MIGRATION_DATABASE_URL=SET`, `TEST_DATABASE_URL=BLANK`, `SUPABASE_JWT_SECRET=BLANK`, `SUPABASE_URL=SET`, `AUTH_LIVE_ENABLED=SET`, `GOOGLE_OAUTH_ENABLED=SET` |
| Env booleans (`apps/web/.env.local`) | `NEXT_PUBLIC_APP_NAME=SET`, `NEXT_PUBLIC_API_BASE_URL=SET`, `NEXT_PUBLIC_SUPABASE_URL=SET`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=SET` |
| Local tooling | `DOCKER_CLI=PRESENT` (**daemon stopped**: Linux engine pipe unavailable), `PSQL_CLI=PRESENT` |

No secrets, passwords, tokens, keys, or DSNs were printed or recorded.

---

## 3. Complete 19-Module Implementation Matrix

| # | Module | DB Model | Repository | Service | API | Frontend Integration | Test Coverage | Live Status | Missing Functionality / Security Notes / Dependencies |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Authentication & account management | `IMPLEMENTED` (`auth_identity.py`: 5 tables) | `IMPLEMENTED` (`auth_sqlalchemy.py`) | `IMPLEMENTED` (`auth_service.py`) | `LIVE-VERIFIED` (`/api/v1/auth/*`) | `LIVE-VERIFIED` (`auth-provider.tsx`, `auth-service.ts`, Google PKCE) | Unit + mocked integration + Playwright `auth.spec.ts` | `LIVE-VERIFIED` (Google OAuth + logout); `BLOCKED` (email verify/reset) | Redundant `GET /auth/profile` inside `SettingsView` mount; `locale` defaults to `"en"` before reading `profile.preferences.locale`. Custom SMTP off (2 emails/h). |
| 2 | Workspaces & memberships | `IMPLEMENTED` (`workspaces`, `workspace_memberships`, `workspace_invitations`) | `IMPLEMENTED` (`precision_sqlalchemy.py`) | `IMPLEMENTED` (`precision_service.py`) | `LIVE-VERIFIED` (`GET /workspaces`, `GET .../activity`); `IMPLEMENTED` (create/patch/members) | `LIVE-VERIFIED` (list/switch); `NOT IMPLEMENTED` (create/rename/invite UI) | Unit RBAC + skipped PG RLS test | `LIVE-VERIFIED` (read/switch) | No UI to create/rename workspaces or inspect members. Invitations deferred from MVP (P0). |
| 3 | Project creation & lifecycle | `IMPLEMENTED` (`projects`) | `IMPLEMENTED` (`precision_sqlalchemy.py`) | `IMPLEMENTED` (`precision_service.py`) | `LIVE-VERIFIED` (create/list/bundle/archive/409 delete guard) | `LIVE-VERIFIED` (create/list/archive modal) | Unit + skipped PG test + live browser | `LIVE-VERIFIED` | Server-side project duplication `NOT IMPLEMENTED`. Hard delete intentionally returns `409` when immutable child rows exist (`source_requests`/`blueprint_versions`/`entity_versions`/`activity_events`). |
| 4 | Source request preservation | `IMPLEMENTED` (`source_requests`, immutability trigger) | `IMPLEMENTED` | `IMPLEMENTED` | `LIVE-VERIFIED` (v1 seeded & read via bundle); `IMPLEMENTED` (POST v2+) | `LIVE-VERIFIED` (v1 capture & verbatim display) | Unit invariant + skipped PG trigger test | `LIVE-VERIFIED` | No UI to append a new `source_requests` revision (v2+) on an existing project. `blueprint-view.tsx` hardcodes `"1 verbatim"`. |
| 5 | Source file ingestion | `IMPLEMENTED` (`source_files` metadata only) | `IMPLEMENTED` | `IMPLEMENTED` (safe object-key validation) | `IMPLEMENTED` (`GET/POST /source-files`) | `NOT IMPLEMENTED` (uploads disabled by design) | Unit safe-key test | `BLOCKED` | `UnconfiguredObjectStorage` fails closed (`501`). Requires approved bucket policy, MIME/magic-byte inspection, size limit, malware scan, retention/deletion rules. |
| 6 | Requirements & evidence | `IMPLEMENTED` (`requirements`, `evidence_spans`) | `IMPLEMENTED` | `IMPLEMENTED` (`UNICODE_CODEPOINT` check) | `IMPLEMENTED` (`GET/POST/PATCH`, `POST .../evidence`) | Read/review/edit wired; `NOT IMPLEMENTED` (live create form & add-evidence UI) | Unit invariant + mapper test | `MOCK-VERIFIED` (UI wired, no live requirement row tested yet) | Empty live projects cannot add requirements via UI. `requirements-view.tsx` only displays `evidence_spans[0]` even when multiple spans exist. |
| 7 | Requirement classification | `IMPLEMENTED` (CHECK: `CONFIRMED`/`UNCLEAR`/`MISSING`) | `IMPLEMENTED` | `IMPLEMENTED` (rejects missing evidence on CONFIRMED/UNCLEAR unless authorized decision) | `IMPLEMENTED` | Read/edit classification wired | Unit invariants | `IMPLEMENTED` (manual/rule boundary) | Automated LLM classification `BLOCKED` (no AI adapter). DB enforces exact 3 states; never fabricates evidence for `MISSING`. |
| 8 | Missing info & ambiguity detection | `IMPLEMENTED` (`requirement_gaps`, `analysis_runs`, `requirement_dependencies`) | `IMPLEMENTED` | `IMPLEMENTED` | `IMPLEMENTED` (`GET/POST /gaps`, `PATCH /gaps/{id}`) | Gap toggle wired; `NOT IMPLEMENTED` (live create gap / view `analysis_runs` / dependencies UI) | Unit invariants | `MOCK-VERIFIED` | Conflict detection (NLI/contextual review) and `requirement_dependencies` API routes are `NOT IMPLEMENTED`. |
| 9 | Clarification management | `IMPLEMENTED` (`clarification_questions`) | `IMPLEMENTED` | `IMPLEMENTED` (blocks fabricated client answers) | `LIVE-VERIFIED` (`POST`); `IMPLEMENTED` (`GET/PATCH/DELETE`) | `LIVE-VERIFIED` (create + reload); update/delete wired | Unit invariants + live browser create | `LIVE-VERIFIED` (create only) | Live edit/status/answer/delete flows not yet live-exercised on PostgreSQL. Email sending deferred (`SMTP`). No AI question generation yet. |
| 10 | AI Product Architect | `IMPLEMENTED` (`architecture_nodes`, `architecture_edges`) | `IMPLEMENTED` (nodes only; edges CRUD absent) | `IMPLEMENTED` (nodes only) | `IMPLEMENTED` (`GET/POST/PATCH /architecture`) | Accept/Edited/Rejected wired; `NOT IMPLEMENTED` (live create/edit form & edges UI) | Unit DTO only | `MOCK-VERIFIED` | `architecture_edges` has DB table but no repository/service/API/bundle field (`dependsOnIds: []` in mapper). AI proposal generation `BLOCKED`. |
| 11 | Visual Preview Studio | `IMPLEMENTED` (`visual_preview_specs`) | `IMPLEMENTED` | `IMPLEMENTED` (`validate_visual_spec_v1`) | `IMPLEMENTED` (`GET/POST /previews`, `POST /visual-specs/validate`) | Read-only renderer; `NOT IMPLEMENTED` (live create/edit UI) | Contract schema + unit two-pass tests | `MOCK-VERIFIED` | **Bug:** UI reads `props["body"]` on `alert`/`card` (backend allows `message`/`subtitle`). Only 12/24 component types rendered. Client validator omits per-component prop allowlist & forbidden keys. |
| 12 | Decision Intelligence | `IMPLEMENTED` (`decisions`) | `IMPLEMENTED` | `IMPLEMENTED` | `IMPLEMENTED` (`GET/POST/PATCH /decisions`) | Approve/Reject wired (no rationale input); `NOT IMPLEMENTED` (live create form) | Unit DTO only | `MOCK-VERIFIED` | Mapper drops `affected_entities_json` → empty `affectedModules`/`relatedRequirementIds`. UI lacks rationale editor required for audit quality. |
| 13 | Unified Blueprint | `IMPLEMENTED` (`blueprint_versions`, `blueprint_links`) | `IMPLEMENTED` (`blueprint_versions`; no `blueprint_links` CRUD) | `IMPLEMENTED` | `LIVE-VERIFIED` (v1 read); `IMPLEMENTED` (create/restore) | `LIVE-VERIFIED` (v1 in History); Blueprint summary screen wired | Skipped PG test | `LIVE-VERIFIED` (v1 read only) | `blueprint_links` table has no API. `blueprint-view.tsx` shows raw UUIDs and hardcoded `"1 verbatim"`. `bundle.versions` not used to populate historical `briefSnapshot`. |
| 14 | Brief Builder | `IMPLEMENTED` (`briefs`, `brief_sections` 9-section baseline) | `IMPLEMENTED` | `IMPLEMENTED` | `LIVE-VERIFIED` (9 sections seeded + `PUT` section) | `LIVE-VERIFIED` (edit + reload persistence) | Live browser E2E | `LIVE-VERIFIED` | No UI to create Brief v2+ or view read-only historical brief versions. AI regenerate disabled in live mode (`BLOCKED`). |
| 15 | Deliverables | `IMPLEMENTED` (`deliverables`) | `IMPLEMENTED` | `IMPLEMENTED` (enforces `approved_by_decision_id`) | `IMPLEMENTED` (`GET/POST/PATCH /deliverables`) | Toggle/approve wired; `NOT IMPLEMENTED` (live create form) | Unit invariant only | `MOCK-VERIFIED` | **Bug:** `approveProposedDeliverable()` omits `approved_by_decision_id` → backend returns `422` in live mode. Need decision-picker flow before approving proposed deliverables. |
| 16 | Exports | `IMPLEMENTED` (`export_artifacts`) | `IMPLEMENTED` | `IMPLEMENTED` | `IMPLEMENTED` (`GET/POST /exports`) | Client-side Copy/`.md`/`.json` + silent `recordExport()` | Manual/code inspection only | `IMPLEMENTED` (client download); `NOT IMPLEMENTED` (PDF/DOCX) | `bundle.exports` is unmapped (no export history UI). `recordExport()` swallows errors silently. Server-side PDF/DOCX deferred. |
| 17 | Version history | `IMPLEMENTED` (`blueprint_versions`, `entity_versions`) | `IMPLEMENTED` | `IMPLEMENTED` (append-only restore + `compare_versions`) | `LIVE-VERIFIED` (v1 read); `IMPLEMENTED` (compare/restore) | History list & restore wired; `NOT IMPLEMENTED` (diff/compare UI) | Unit invariant + live v1 view | `LIVE-VERIFIED` (v1 read only) | `GET /versions/compare` has no frontend UI yet. `restoreVersion` in live mode does not re-invalidate TanStack Query `bundle` cache. |
| 18 | Privacy & account rights | `NOT IMPLEMENTED` (no consent/request table) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | Honest placeholder buttons in `settings-help-views.tsx` | None | `NOT IMPLEMENTED` | Needs approved retention/deletion policy before building account-wide export or destructive deletion (must reconcile with immutable audit/source records). |
| 19 | Priya assistant | `NOT IMPLEMENTED` (no conversation table) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | Local keyword demo chat in `priya-panel.tsx` (labelled demo) | UI/manual only | `MOCK-VERIFIED` (local demo); `BLOCKED` (live LLM/STT/TTS) | Needs `VoiceProviderPort` + conversation/RAG backend + explicit consent/privacy rules before enabling mic upload or live TTS/STT. |

---

## 4. Phase 2 Regression Assessment

- **Historical baseline re-verified (non-destructive probes in this session):**
  - `GET http://127.0.0.1:8000/health/ready` → `200` (`PostgreSQL SELECT 1 succeeded.`, `postgresql+asyncpg`).
  - `GET http://127.0.0.1:8000/api/v1/openapi.json` → `LIVE_OPENAPI_PATHS=45`.
  - Git diff confirms zero unexpected deletions or history mutations since Phase 2 final report (`42 passed, 3 skipped`, `FMT=0`, `LINT=0`, `TSC=0`, `27 passed`, `BUILD=0`, Playwright `6 passed`).
- **Note:** Full test runners were not re-executed in this read-only audit turn because zero code changed since the Phase 2 end-of-session run. Live database rows remain unchanged (no DB writes performed in Phase 3 audit).
- **Regression risks identified:**
  - `Deliverables` live approval (`422` missing `approved_by_decision_id`) and `Visual Preview Studio` (`props["body"]` vs `message`/`subtitle`) were masked because those UIs had only been exercised on sample fixtures or unit mocks, not live PostgreSQL rows.
  - `workspace.spec.ts` cannot run against `.env.local` in unauthenticated mode because `/workspace` correctly redirects to `/login?returnTo=%2Fworkspace`.

---

## 5. Backend Gap Analysis

1. **Missing endpoints / CRUD for existing tables:**
   - `architecture_edges` (no repo/service/API or bundle projection).
   - `blueprint_links` (no repo/service/API or bundle projection).
   - `requirement_dependencies` (no repo/service/API).
   - `analysis_runs` (no read endpoint to display extraction run history, model/prompt versions, or validator outcomes).
   - Project duplication (`POST /projects/{id}/duplicate`) — currently disabled in live UI.
   - Privacy rights (`POST /auth/export-requests`, `POST /auth/deletion-requests`, consent ledger) — blocked on approved retention policy.
   - `GET /projects/{id}/bundle` returns `briefs` without explicit ordering guarantee documented, omits `architecture_edges` and `requirement_dependencies`, and mixes `blueprint_versions` vs `entity_versions` separately.
2. **Error/validation gaps:**
   - Check `update_deliverable()` when keeping `approval_state = APPROVED` on an already-approved deliverable without resending `approved_by_decision_id` (toggling `completed` works since `approval_state` is omitted, but full-object PATCH callers could hit `422`).
   - `create_project()` / `update_decision()` actor names currently accept `"Workspace Member"` fallback rather than strictly resolving `user_profiles.display_name` server-side.
3. **Integration ports (`apps/api/app/integrations/ports.py`):**
   - Only `RequirementAnalyzerPort`, `DocumentExtractorPort`, and `ObjectStoragePort` exist. Missing typed ports for: `ClarificationGeneratorPort`, `ProductArchitectPort`, `DecisionImpactPort`, `BriefGeneratorPort`, `ConflictDetectionPort`, `EmbeddingProviderPort`, `VoiceProviderPort` (STT/TTS), and `EmailSenderPort`.
4. **File & export storage:**
   - `create_export()` records metadata only; no server-side Markdown/JSON/PDF/DOCX artifact persistence in object storage.

---

## 6. Frontend Gap Analysis

1. **Missing live create/edit dialogs on empty PostgreSQL projects:**
   - Requirements (`POST /requirements` + `POST .../evidence`), Gaps (`POST /gaps`), Architecture nodes (`POST /architecture` + edit text/edges), Decisions (`POST /decisions` + rationale input on Approve/Reject), Visual Previews (`POST /previews` + JSON editor with live validation), Deliverables (`POST /deliverables` + decision-linked approval picker), and Source Requests v2+ (`POST /source-requests`).
2. **Confirmed UI/contract bugs:**
   - `DeliverablesView`: `approveProposedDeliverable()` must prompt for/attach an approved `decision_id` before calling `PATCH .../deliverables/{id}`.
   - `PreviewStudioView`: fix `alert.message` and `card.subtitle` rendering; implement the remaining 12 allowlisted component types (`section`, `footer`, `nav`, `stack`, `heading`, `text`, `badge`, `list`, `list-item`, `tabs`, `divider`, `avatar`); sync `visual-spec-validator.ts` with backend per-component prop allowlists & forbidden keys (`__proto__`, `dangerouslySetInnerHTML`, etc.).
   - `precision-mapper.ts`: map `affected_entities_json` → decisions; map `bundle.exports` → `ExportsView` history table; preserve multiple `evidence_spans` per requirement; map actual `source_requests.length` in `BlueprintView`; use real `external_key` labels instead of raw UUIDs.
   - `workspace-store.ts`: live mutations (`saveBriefSection`, `addCustomQuestion`, `restoreVersion`, etc.) fire-and-forget without invalidating TanStack Query cache (`queryClient.invalidateQueries`), risking stale UI on rapid route switches.
   - `ExportsView`: surface `recordExport()` errors instead of empty `.catch(() => {})`.
   - `SettingsView`: reuse `AuthProvider`'s `profile` instead of issuing an extra `GET /api/v1/auth/profile` on mount; initialize `locale` from `profile.preferences.locale`.
   - `Version History`: add side-by-side comparison UI calling `GET /projects/{id}/versions/compare`.
3. **Minor UX consistency:**
   - `requirements-view.tsx` shows `"Edit"`/`"Re-analyse"` cleanly; confirm empty states guide users clearly when `0` requirements/clarifications/architecture/previews/decisions/deliverables exist in live mode.
   - Keyboard/focus and error toast dismissal (`syncError` banner in `workspace-shell.tsx`).

---

## 7. Database and Security Gap Analysis

- **Hardened baseline verified (historical live checks + migration code):**
  - `precision_app` (`NOBYPASSRLS`, `NOINHERIT`, least-privilege table grants) is live via `0003_app_role_hardening` and `0004_rls_fn_sec_definer`.
  - `precision_current_user_id()` runs as `SECURITY DEFINER SET search_path = public, auth` so `precision_app` needs zero access to `auth.*`.
  - Immutability triggers (`23514`) actively protect `source_requests`, `blueprint_versions`, `entity_versions`, and `activity_events`.
- **Open database/security items:**
  1. **Password rotation confirmation:** Owner must confirm `MIGRATION_DATABASE_URL` in `apps/api/.env` holds the newly rotated `postgres` password (never shared in chat).
  2. **Immutability vs hard deletion & privacy erasure:** Because `ON DELETE CASCADE` hits immutability triggers (`23514`), normal project deletion returns `409` (Archive is the supported workflow). Future GDPR/privacy account erasure requires an explicit owner-approved policy defining whether personal identifiers are pseudonymized/scrubbed while preserving non-PII immutable audit hashes, or purged via an audited privileged maintenance job.
  3. **Actor attribution:** Enforce server-side actor resolution from `user_profiles` (`identity.user_id`) instead of trusting client-supplied `actor_name` in `BlueprintCreateRequest` / `VersionRestoreRequest` / `DecisionUpdateRequest`.
  4. **Test DB isolation:** `test_precision_core_postgres.py` checks `UPDATE public.source_requests` directly without setting a role/RLS context; once a dedicated PG test DB is provisioned, verify immutability both under `precision_app` (expect privilege denial) and under the migration/table-owner role (expect trigger `23514`).
  5. **Synthetic secret-scan false positives:** `apps/api/tests/unit/test_precision_domain_service.py:148` (synthetic test DSN literal verifying redaction) and pre-existing `apps/web/tests/auth.test.ts:37` (PR #2 GitGuardian alert). Neither contains real credentials.
  6. **Documentation drift fixed:** `docs/database/DATABASE_SECURITY_HARDENING_PROPOSAL.md` updated with a superseding status banner referencing `0003` and `0004`.
  7. **Remote sync & review:** `sanjeeth/frontend` is `[behind 1]` vs `origin/sanjeeth/frontend`; review remote commit before any pull/commit/PR.

---

## 8. Testing Gap Analysis

| Layer | Current State | Key Missing Tests |
|---|---|---|
| Backend unit | Passing (42 total incl. contract/mocked integration) | Server-side `actor_name` enforcement; `update_deliverable` with/without `approved_by_decision_id`; `delete_project` returning `409` on immutable history; `compare_versions` edge cases; multi-evidence span validation. |
| Backend contract | Passing (`openapi` + `visual-spec-v1` + `error-envelope-v1`) | Shared valid/invalid fixtures for all 24 visual component prop schemas + TypeScript/Zod drift check in CI. |
| Backend PostgreSQL integration | **3 skipped** (`TEST_DATABASE_URL` blank) | Provision isolated PG 17/18 test DB (`precision_test`), apply `0001`–`0004`, run `uv run pytest -m postgres -v` with a `NOBYPASSRLS` role + separate owner cleanup connection. |
| Frontend unit / component | Passing (`5` files, `27` tests) | `visual-spec-validator.ts` prop-key & forbidden-key rejection tests; `DeliverablesView` decision-linked approval test; `PreviewStudioView` rendering all 24 component types; `precision-mapper.ts` edge cases (empty source requests, multiple evidence spans, `exports`, `affected_entities_json`); TanStack Query mutation invalidation tests. |
| Playwright E2E | `6` passed (`auth.spec.ts`, `foundation.spec.ts`); `workspace.spec.ts` unrun | Add authenticated E2E harness (dedicated test user + isolated test DB, never `Precision-dev` destructive runs) covering create/edit/reload across all live domain forms, `409` archive flow, and `axe-core` accessibility audits on populated views. |
| AI evaluation harness | **NOT IMPLEMENTED** (`docs/ai/MODEL_EVALUATION.md` plan only) | Synthetic golden dataset (vague, ambiguous, contradictory, partial, malformed, multilingual requests) measuring extraction P/R/F1, exact `UNICODE_CODEPOINT` span match rate, schema validity, conflict-flag human adjudication, latency, and cost. |

---

## 9. AI Intelligence & Provider Architecture Proposal

> Builds directly on existing [AI_PIPELINE.md](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/docs/ai/AI_PIPELINE.md), [MODEL_EVALUATION.md](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/docs/ai/MODEL_EVALUATION.md), `apps/api/app/integrations/ports.py`, and `apps/api/app/domain/invariants.py`. No providers are selected or integrated yet; all model mentions remain candidates pending evaluation.

### A. Layered Modular-Monolith Boundary (`apps/api/app/integrations/`)

```text
FastAPI Endpoints (auth + RBAC + RequestID)
        │
        ▼
Application Orchestrator Services (apps/api/app/services/)
  • RequirementIntelligenceService  (stages 1–5, 8–9)
  • ClarificationService            (stage 10 — questions only, zero fake answers)
  • ArchitectProposalService        (PROPOSED lifecycle + edges)
  • DecisionImpactService           (advisory impact analysis)
  • VisualSpecService               (allowlisted schema-v1 validation only)
  • BriefAssemblyService            (9-section baseline; preserves human edits)
        │
        ▼
Deterministic Validation Gate (apps/api/app/domain/invariants.py)
  • Exact 3 states: CONFIRMED | UNCLEAR | MISSING
  • UNICODE_CODEPOINT span exact-match against verbatim source_requests.original_text
  • MISSING MUST have zero fabricated evidence
  • Human-edited rows preserved verbatim (merge_reanalysis_preserving_manual_edits)
  • Visual spec: 24 allowlisted types (1 root page + 23 nested), 64 KiB UTF-8, depth ≤ 8, nodes ≤ 120, two-pass target_node_id
  • Zero arbitrary JSX/HTML/JS execution
        │
        ▼
Typed Integration Ports (apps/api/app/integrations/ports.py)
  • LLM / Structured Reasoning: RequirementAnalyzerPort (exists), ClarificationGeneratorPort, ProductArchitectPort, DecisionImpactPort, BriefGeneratorPort
  • Retrieval / Conflict Signals (optional, post-eval): EmbeddingProviderPort, RerankerPort, EntailmentSignalPort
  • Document / OCR: DocumentExtractorPort (exists — low-confidence spans flagged for review)
  • Voice (Priya): VoiceProviderPort (STT + TTS; explicit consent + audio retention rules)
  • Storage & Email: ObjectStoragePort (exists), EmailSenderPort (SMTP/transactional)
        │
        ▼
Concrete Provider Adapters (future, owner-approved, behind config flags)
  • Default = Unconfigured* fail-closed adapters returning HTTP 501
  • Record provider, model, prompt_version, schema_version, latency_ms, token counts, validator_outcome in analysis_runs
```

### B. Stage Guarantees & Safety Controls

1. **Requirement Intelligence:** Every run logs a new `analysis_runs` record (`QUEUED → PROCESSING → NEEDS_REVIEW | COMPLETED | FAILED`). Raw model output is treated as untrusted JSON; any candidate failing Pydantic schema or `UNICODE_CODEPOINT` span matching is rejected/downgraded to `NEEDS_REVIEW` (never auto-promoted to `CONFIRMED`). Conflict detection surfaces **both** source quotations side by side as advisory candidates — embedding similarity alone never proves contradiction.
2. **Clarification Intelligence:** Questions link strictly to `requirement_id` / `gap_id` / unresolved decisions with `origin = 'AI_GENERATED'`. `validate_no_fabricated_client_answer()` prevents AI workflows from ever populating `client_answer`, `ANSWERED`, or `RESOLVED`.
3. **AI Product Architect:** Emits typed nodes (`ROLE`, `PORTAL`, `MODULE`, `PAGE`, `FEATURE`, `JOURNEY`) and `architecture_edges` strictly with `proposal_status = 'PROPOSED'`. Only explicit human actions (`ACCEPTED`/`EDITED`/`REJECTED`) alter status; promotion to confirmed scope requires attributed decision provenance.
4. **Decision Intelligence:** Generates structured advisory options and qualitative impacts (`scope`, `timeline`, `dependencies`, `cost`, `architecture`, `deliverables`) — never fabricated hard dates, guaranteed budgets, or silent approvals.
5. **Visual Preview Studio:** Requests `visual-spec-v1` JSON only, validates with `validate_visual_spec_v1` (backend authoritative), rejects any forbidden prop keys (`__proto__`, `html`, `script`, `jsx`, `dangerouslySetInnerHTML`, etc.), and renders via the 24-component allowlisted React registry.
6. **Provider Selection Criteria (Deferred Until Evaluation):** Do not commit to Gemini, MiniLM, BGE, BART-MNLI, IndicBERT, FLAN-T5, LayoutLM, or Sarvam in code until benchmarked against `docs/ai/MODEL_EVALUATION.md` metrics (privacy/data-retention contract, exact-span accuracy, schema validity, latency, cost, and Indian-language quality where applicable).

---

## 10. External Integration Dependencies

| Dependency | Purpose | Current State | Owner Action / Approval Needed |
|---|---|---|---|
| Isolated PostgreSQL 17/18 Test DB | Run 3 skipped `@pytest.mark.postgres` tests safely | `BLOCKED` (`TEST_DATABASE_URL` blank; Docker daemon off) | Approve either starting local Docker Desktop (`postgres:17-alpine`) OR creating a separate local/cloud `precision_test` database (never `Precision-dev`). |
| Custom SMTP Provider | Email verification, password recovery, transactional notifications | `BLOCKED` (Supabase default: 2 emails/h) | Select SMTP provider (e.g., Resend / Postmark / SES), configure DNS SPF/DKIM/DMARC, enter credentials in Supabase Auth dashboard directly (never in chat). |
| Object Storage Bucket | Source file uploads & persisted PDF/DOCX/MD/JSON exports | `BLOCKED` (`UnconfiguredObjectStorage`) | Approve bucket provider (e.g., Supabase Storage private bucket), MIME/size limits, malware scanning, retention & deletion rules. |
| Primary LLM Provider | Requirement extraction, clarifications, architecture, decisions, brief drafts | `BLOCKED` (no approved provider/key) | Evaluate candidate models against synthetic golden set, approve provider retention/training terms, provide server-only API key via `.env`/secret manager. |
| OCR / Document Extraction | PDF/DOCX/image text extraction with confidence scores | `BLOCKED` | Approve supported file types + OCR engine after storage security rules are approved. |
| Voice Provider (STT / TTS) | Priya live voice interaction | `BLOCKED` | Approve audio retention, consent UX, provider terms, and language scope. |
| PDF / DOCX Renderer | Server-side document exports | `NOT IMPLEMENTED` (P0 deferred) | Approve P1+ export scope and headless renderer library. |
| GitHub Branch Synchronization | Commit Phase 2/3 work & review remote `e98d3ff` | `BLOCKED` (owner approval required) | Approve inspecting/reconciling `origin/sanjeeth/frontend` (`behind 1`), PR strategy, and commit boundaries. |

---

## 11. Prioritized Implementation Roadmap

| Stage | Priority | Focus | Scope |
|---|---|---|---|
| **3.1 — Test DB & Security Hygiene** | P0 | Isolated PG testing & credential confirmation | Start Docker Desktop (or provision local `precision_test` PG17 DB), configure `TEST_DATABASE_URL`, run `uv run pytest -m postgres -v`, fix `test_precision_core_postgres.py` trigger vs privilege check, confirm rotated `postgres` password, reconcile `origin/sanjeeth/frontend` (`e98d3ff`). |
| **3.2 — Contract & UI Bug Closure** | P0 | Fix confirmed Phase 2/3 bugs | Fix `Deliverables` approval decision-picker (`422`), `PreviewStudioView` `alert.message`/`card.subtitle` + remaining 12 components + prop validator sync, `precision-mapper.ts` gaps (`exports`, `affected_entities_json`, multi-evidence, `"1 verbatim"`), `ExportsView` error surfacing + history table, `SettingsView` duplicate `/profile` fetch, `workspace-store.ts` TanStack Query invalidation, server-side `actor_name` resolution. |
| **3.3 — Live Workspace CRUD Completion** | P0 | Empty-to-populated live workflows | Add live creation/edit forms for Requirements (+ evidence spans), Gaps, Source Requests v2+, Architecture nodes/edges, Decisions (+ rationale), Visual Previews (JSON editor), Deliverables, and Version Compare UI. Add `architecture_edges`, `blueprint_links`, `requirement_dependencies`, and `analysis_runs` APIs. Decide project duplication scope. |
| **3.4 — Email, Privacy & Storage Policies** | P1 | Production ops readiness | Configure custom SMTP & verify real signup/recovery flow; approve data-retention/erasure policy (reconciling immutable audit hashes with GDPR deletion) and implement Privacy export/deletion requests; implement private `ObjectStoragePort` adapter with magic-byte checks. |
| **3.5 — AI Pipeline Ports & Evaluation** | P1 | Evidence-backed AI readiness | Expand `integrations/ports.py` with typed ports (`ClarificationGeneratorPort`, `ProductArchitectPort`, `DecisionImpactPort`, `BriefGeneratorPort`, `ConflictDetectionPort`, `VoiceProviderPort`, `EmailSenderPort`); build synthetic golden dataset & benchmark harness per `MODEL_EVALUATION.md`; select & wire approved LLM adapter behind `analysis_runs`. |
| **3.6 — P1 Differentiators & Exports** | P2 | Advanced capabilities | Live OCR ingestion with low-confidence review, Priya live voice/RAG backend, server-side PDF/DOCX exports, multilingual (Indic) evaluation, collaboration/invitations (post-MVP). |

---

## 12. Dependencies & Acceptance Criteria per Stage

- **Stage 3.1 Acceptance:** `TEST_DATABASE_URL` points to an isolated `precision_test` database (never `Precision-dev`); `uv run pytest -m postgres -v` reports **`3 passed`** (0 skipped) including concurrent idempotent provisioning, cross-tenant RLS denial under `NOBYPASSRLS`, and immutable trigger `23514` enforcement. `MIGRATION_DATABASE_URL` rotation confirmed by owner.
- **Stage 3.2 Acceptance:** Approving a proposed deliverable in live mode succeeds (`200`) with real `approved_by_decision_id`; all 24 `visual-spec-v1` component types render safely with `alert.message` and `card.subtitle` verified against shared contract fixtures; `visual-spec-validator.ts` rejects forbidden/unknown props matching backend `invariants.py`; `SettingsView` issues zero duplicate `/auth/profile` calls; `ExportsView` lists persisted `export_artifacts` and surfaces errors; Ruff, MyPy, Pytest, Prettier, ESLint, TSC, Vitest, `next build`, and Playwright all exit `0`.
- **Stage 3.3 Acceptance:** Starting from a brand-new empty live PostgreSQL project, a user can create and hard-reload-persist: source request v2, requirements + multiple `UNICODE_CODEPOINT` evidence spans, gaps, clarifications + answers, architecture nodes + edges, visual previews, decisions + rationale, decision-linked deliverables, brief sections, version compare, and append-only restore — with zero mock fixtures rendered.
- **Stage 3.4 Acceptance:** Real email verification & password recovery tested end-to-end via custom SMTP; approved retention/privacy spec committed under `docs/security/`; object storage rejects disallowed MIME/oversized/traversal payloads and serves only short-lived signed URLs after authz check.
- **Stage 3.5 Acceptance:** Benchmark report generated on real synthetic evaluation runs with sample size, exact-span match rate, P/R/F1, schema-validity rate, latency, and cost; zero fabricated client answers; `merge_reanalysis_preserving_manual_edits()` verified live; timeouts/invalid JSON/rate limits transition `analysis_runs` cleanly to `FAILED`/`NEEDS_REVIEW`.

---

## 13. Risks and Mitigation Strategies

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Destructive tests accidentally hit `Precision-dev` | Low | Critical | Keep `TEST_DATABASE_URL` strict substring guard (`precision_test`/`test`) plus separate DB host/port; never run `-m postgres` against Supabase pooler. |
| Weakening immutability triggers to satisfy delete/privacy requests | Medium | High | Keep triggers intact; use `ARCHIVED` for normal removal; design explicit pseudonymization or audited retention purge with legal/owner approval. |
| Sample fixtures or invalid mock AI data leaking into live user accounts | Medium | High | Keep `prepareLiveSession()` clearing all demo arrays; disable unconfigured AI actions (`501`); treat all AI output as untrusted until deterministic validation passes. |
| Visual spec XSS or schema drift between Python and TypeScript | Medium | High | Maintain single canonical `visual-spec-v1.schema.json` + shared valid/invalid fixtures in CI; keep 24-type allowlist with zero dynamic JSX/HTML execution. |
| Client-supplied `actor_name` spoofing audit attribution | Low–Medium | Medium | Resolve actor name/role server-side from `user_profiles` and `workspace_memberships` inside services before persisting. |
| Unreconciled remote branch commit (`e98d3ff`) causing merge conflicts | Medium | Medium | Inspect `git fetch`/`git log` delta only after owner approval before pulling, committing, or rebasing. |
| Over-committing to external AI/SMTP/storage vendors before data-retention review | Medium | Medium | Keep all integrations behind typed protocols defaulting to fail-closed `501` until evaluated and approved. |

---

## Approval Gate

**This document completes the Phase 3 audit and planning scope.** No application edits, migrations, provider integrations, or Git actions were performed. Explicit owner approval is required before starting **Stage 3.1** (isolated PostgreSQL test DB & branch reconciliation) or **Stage 3.2** (contract & UI bug closure).
