# Precision — Stage 4 Final Completion Report

- **Product:** Precision (`FROM COMPLEXITY TO CLARITY.`)
- **Repository:** `https://github.com/ChVramaraju/Precision`
- **Active worktree:** `C:\Users\Cheku\Projects\Precision-worktrees\sanjeeth-frontend`
- **Active branch:** `sanjeeth/frontend` (`bfa136a4b08cbd752c53bf89112d0ea2862adc92`, `[behind 1]` vs `origin/sanjeeth/frontend` commit `e98d3ff`)
- **Original backend workspace:** `C:\Users\Cheku\Projects\Precision` (`ramaraju/backend` @ `a7b6d2551af67ce5be33cd36316bf5a32f2bb879`, **untouched**, `34` status lines)
- **Date:** 2027-01-01
- **Status vocabulary:** `LIVE-VERIFIED` · `MOCK-VERIFIED` · `IMPLEMENTED` · `CONFIGURED` · `BLOCKED` · `NOT IMPLEMENTED`

---

## 1. Executive Summary

Stage 4 closed every remaining independently executable database, persistence, frontend creation/upload UI, Priya conversation persistence, provider status dashboard, and contract gap across Precision — with **all automated quality gates green**, **`Precision-dev` safely migrated to `0006_priya_conversations`**, **private Supabase Storage bucket `precision-sources` created**, and **zero Git mutations or secret leaks**:

- **PostgreSQL 17.12 exact parity:** Tested fresh `base -> 0004` + seed row → `0004 -> 0005 -> 0006` → `downgrade 0004` → `upgrade head` on Docker `postgres:17-alpine` (`PostgreSQL 17.12`). After capturing a local JSON row backup (`28` rows across `28` tables), upgraded live **`Precision-dev` (Supabase PG 17.12, `ap-south-1`)** cleanly to **`0006_priya_conversations`** (`TABLES=32`, `POLICIES=112`, `RLS_BAD=0`, `PUBLIC_FN=0`, `ANON_NEW_GRANTS=0`, all existing user/workspace/project rows preserved).
- **Supabase Storage (`Precision-dev`):** Created strictly private bucket **`precision-sources`** (`public: false`, `15 MB` cap, all `7` allowed MIME types enforced). Zero billing changes; zero secrets revealed.
- **Workstream B (Frontend UIs completed):** Source file upload & native extraction dropzone (`SourceFilesPanel`), Add Gap/Conflict form (`RequirementsView`), Architecture Edge creation & directed relationship badges (`ArchitectureView`), Add Deliverable form with optional decision provenance (`DeliverablesView`), Create/Edit Visual Preview JSON Spec modal with real-time `validateVisualPageSpec` (`PreviewStudioView`), and owner-facing Integration & Provider Status Dashboard (`IntegrationsStatusPanel` inside `SettingsView`).
- **Workstream C (Priya Persistence & Voice UX):** Persisted `assistant_conversations` + `assistant_messages` tables (`0006`), strict owner-user + workspace-member RLS, full REST CRUD (`/assistant/conversations`, `/messages`, `DELETE`, persistent `POST /assistant/chat`), frontend thread selector / New Chat / Delete Thread, canonical portrait preserved, and explicit audio consent checkbox gating microphone access & Sarvam voice endpoints (`422` without consent, `501` without key).
- **Verification:** Backend **`54 passed in 29.99s`** on PG 17.12 (`PYTEST_EXIT=0`, `0` skipped), Ruff format (`103` files) & lint clean, MyPy strict (`75` files) clean, **`83` OpenAPI paths** matching live FastAPI `:8000` (`INTEGRATIONS_UNAUTH=401`), Stage 4 HTTP smoke test **`STAGE4_HTTP_SMOKE_EXIT=0`**, Frontend Prettier/ESLint/TSC clean, Vitest **`29 passed`**, Next.js `16.5.3` production build **`BUILD_EXIT=0`** (`27` routes), Playwright E2E **`6 passed`** (desktop & mobile Chromium), secret scan **`0` hits**.
- **Genuine external blockers remaining:** Server-side keys/approvals for `GEMINI_API_KEY` + `GEMINI_MODEL`, `SUPABASE_SERVICE_ROLE_KEY` (+ `OBJECT_STORAGE_PROVIDER=supabase`), custom SMTP provider credentials + DNS SPF/DKIM/DMARC, Tesseract/cloud OCR binary, `SARVAM_API_KEY`, owner confirmation of `MIGRATION_DATABASE_URL` password rotation, and owner decision on integrating `origin/sanjeeth/frontend` (`e98d3ff`).

---

## 2. Before-and-After Implementation Status

| Capability | End of Stage 3 | End of Stage 4 |
|---|---|---|
| `Precision-dev` Alembic revision | `0004_rls_fn_sec_definer` (`27` tables, `95` policies) | **`0006_priya_conversations` (`32` tables, `112` policies)** — `LIVE-VERIFIED` |
| PG 17 migration validation | PG 18.3 only | **Exact `PostgreSQL 17.12` Docker (`base -> 0004 -> 0005 -> 0006 -> 0004 -> head`)** — `LIVE-VERIFIED` |
| Supabase Storage bucket | Missing | **`precision-sources` created (`public: false`, `15 MB`, `7` MIME types)** — `CONFIGURED` (awaiting server key) |
| Source upload & extraction UI | Backend API only | **`SourceFilesPanel` (drag-and-drop, extract, provenance, signed download)** — `IMPLEMENTED` |
| Add Gap / Conflict UI | Toggle only | **Inline Add Gap/Conflict form (`POST /gaps`)** — `LIVE-VERIFIED` (HTTP) / `IMPLEMENTED` (UI) |
| Architecture Edges UI | Backend API only | **Inline Link Edge form (`POST /architecture/edges`) + directed list** — `LIVE-VERIFIED` (HTTP) / `IMPLEMENTED` (UI) |
| Add Deliverable UI | Approval modal only | **Inline Add Deliverable form (`PROPOSED` or decision-linked `APPROVED`)** — `LIVE-VERIFIED` (HTTP) / `IMPLEMENTED` (UI) |
| Visual Preview Create UI | Read-only renderer | **Create JSON Spec modal + real-time `validateVisualPageSpec` (`POST /previews`)** — `LIVE-VERIFIED` (HTTP) / `IMPLEMENTED` (UI) |
| Priya conversation persistence | In-memory / unpersisted | **`assistant_conversations` + `assistant_messages` + strict RLS + UI selector/create/delete** — `LIVE-VERIFIED` (PG 17.12 + HTTP) |
| Sarvam voice adapter | Unconfigured stub | **`SarvamVoiceAdapter` + consent-gated STT/TTS endpoints + UI consent checkbox** — `IMPLEMENTED` / `BLOCKED` (key unset) |
| Provider status dashboard | CLI/JSON `/ai/status` only | **`GET /api/v1/integrations/status` + `IntegrationsStatusPanel` in Settings** — `LIVE-VERIFIED` (HTTP `200`/`401`) |
| OpenAPI contract paths | `77` | **`83`** (matches live `:8000` `/api/v1/openapi.json`) |
| Backend test count | `53 passed` (PG 18.3) | **`54 passed` (PG 17.12, `0` skipped)** |

---

## 3. Database Migration Results

- **Backup prior to `Precision-dev` DDL:** `precision_dev_pre_0005_rows_backup.json` (stored outside repo in conversation scratch; never printed or committed). Captured **`28` rows across `28` tables** (`activity_events: 4`, `alembic_version: 1`, `authentication_audit_events: 5`, `blueprint_versions: 1`, `brief_sections: 9`, `briefs: 1`, `clarification_questions: 1`, `projects: 1`, `source_requests: 1`, `user_preferences: 1`, `user_profiles: 1`, `workspace_memberships: 1`, `workspaces: 1`).
- **Executed on `Precision-dev` (`naqkcmraefhpnbkubual`, `ap-south-1`):** `uv run alembic upgrade head` (`PRECISION_DEV_MIGRATE_EXIT=0`).
  - `0004_rls_fn_sec_definer -> 0005_stage3_tables_hardening`
  - `0005_stage3_tables_hardening -> 0006_priya_conversations`
- **Post-migration audit on `Precision-dev`:**
  - `DEV_HEAD=0006_priya_conversations`
  - `TABLES=32`, `POLICIES=112`, `RLS_BAD=0`, `PUBLIC_FN=0`, `ANON_NEW_GRANTS=0`
  - `DEV_DATA_PRESERVED users=1 workspaces=1 projects=1`
  - `DEV_STORAGE_CHECK=CHECK (((storage_provider)::text = ANY ((ARRAY['SUPABASE_STORAGE'::character varying, 'S3'::character varying, 'GCS'::character varying, 'LOCAL_PRIVATE'::character varying])::text[])))`
- **Schema parity diff (`Precision-dev` vs SQLAlchemy `Base.metadata`):** Caught and restored missing `projects.archived_at` column in `precision_core.py` after deduplicating an accidental multi-paste of `AssistantConversation`; re-verified zero column drift across all `32` tables (`mypy` strict + `54 passed`).
- **Historical `0001_auth_identity_and_rls` edit assessment:** Only split multi-statement `op.execute()` calls into single-statement calls for fresh-database `asyncpg` compatibility while preserving identical SQL/DDL and revision ID. Safe for both fresh DBs and `Precision-dev`. Documented in `docs/database/DATABASE_MIGRATION_GUIDE.md`.

---

## 4. PostgreSQL 17 Compatibility Results

- **Container:** Docker `postgres:17-alpine` (`precision_pg17_test`, `127.0.0.1:54398`, **`PostgreSQL 17.12 on x86_64-pc-linux-musl`**).
- **Results:**
  - Step 1 (`base -> 0004`): `UP_0004_EXIT=0`
  - Step 2 (Seed user/workspace/project on `0004`): `PG17_SEEDED_OK=True`
  - Step 3 (`0004 -> 0005 -> 0006`): `UP_HEAD_EXIT=0`
  - Step 4 (Inspect): `PG17_HEAD=0006_priya_conversations TABLES=32 POLICIES=112 RLS_BAD=0 PUBLIC_FN=0 SEED_SURVIVED=1`
  - Step 5 (`downgrade 0004 -> upgrade head`): `DOWN_0004_EXIT=0`, `REUP_HEAD_EXIT=0`

---

## 5. RLS and Tenant Isolation Results

- All `32` application tables enforce `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` (`RLS_BAD=0` on both `Precision-dev` and `precision_pg17_test`).
- `precision_app` role confirmed `rolsuper=False`, `rolbypassrls=False`, `rolcanlogin=True`, `rolcreatedb=False`, `rolcreaterole=False`, `rolinherit=False`.
- `PUBLIC` `EXECUTE` revoked on both trigger functions (`PUBLIC_FN=0`); `anon` holds zero grants on all 5 new Stage 3/4 tables (`ANON_NEW_GRANTS=0`).
- `precision_app` receives `permission denied for table alembic_version` (intended least privilege).
- Cross-tenant denials verified under `precision_app` (`NOBYPASSRLS`) on real PostgreSQL 17.12:
  - `test_idempotent_concurrent_provisioning_and_rls_isolation PASSED`
  - `test_core_domain_crud_immutability_and_cross_tenant_rls PASSED`
  - `test_stage3_crud_privacy_comments_duplicate_and_rls PASSED`
  - `test_priya_conversations_persistence_and_strict_rls PASSED` (Bob `list_assistant_conversations == []`, `list_assistant_messages` raises `NotFoundError`, HTTP `404`).

---

## 6. Frontend Completion Matrix

| Feature / View | Status | Notes |
|---|---|---|
| `SourceFilesPanel` (`source-files-panel.tsx`) | `IMPLEMENTED` | Drag-and-drop + picker, 15 MB & extension checks, upload/extract/signed download, honest `NEEDS_REVIEW` OCR display |
| `RequirementsView` (`requirements-view.tsx`) | `IMPLEMENTED` | Add Requirement, Run AI Analysis, inline **Add Gap/Conflict**, mounted `SourceFilesPanel` |
| `ArchitectureView` (`architecture-view.tsx`) | `IMPLEMENTED` | Add Node, **Link Edge** form (`CONTAINS`/`DEPENDS_ON`/`NAVIGATES_TO`/`USES_FEATURE`/`OWNED_BY_ROLE`), directed edge badges, empty state |
| `DeliverablesView` (`deliverables-view.tsx`) | `IMPLEMENTED` | **Add Deliverable** (`PROPOSED` default or decision-linked `APPROVED`), decision-selection approval modal |
| `PreviewStudioView` (`preview-studio-view.tsx`) | `IMPLEMENTED` | 24/24 allowlisted renderers, **Create Preview** JSON modal with live `validateVisualPageSpec`, empty-state CTA |
| `DecisionsView`, `HistoryView`, `ProjectsView`, `ExportsView` | `IMPLEMENTED` | Live forms, version compare, duplicate (honest error banner), PDF/DOCX/MD/JSON downloads & history |
| `PriyaPanel` (`priya-panel.tsx`) | `IMPLEMENTED` | Persisted thread selector/new/delete, canonical portrait preserved, explicit audio consent checkbox |
| `IntegrationsStatusPanel` (`integrations-status-panel.tsx`) | `IMPLEMENTED` | Honest runtime provider badges inside `SettingsView` |

---

## 7. Backend Integration Matrix

- **`GET /api/v1/integrations/status`:** `LIVE-VERIFIED` (HTTP smoke `200` auth, live `:8000` `401` unauth).
- **`POST /projects/{id}/assistant/chat` + `/conversations` + `/messages` + `DELETE`:** `LIVE-VERIFIED` on PG 17.12 (`4` msgs persisted, Bob `404`, `DELETE 204`).
- **`POST /projects/{id}/assistant/voice/{transcribe,synthesize}`:** `LIVE-VERIFIED` fail-closed gates (`422` without consent, `501` unconfigured); live Sarvam API **`BLOCKED`**.
- **`POST /projects/{id}/gaps`, `/architecture`, `/architecture/edges` (+ `DELETE`), `/deliverables`, `/previews`:** `LIVE-VERIFIED` HTTP `201`/`204` on PG 17.12.
- **Exports (`MARKDOWN`, `JSON`, `PDF`, `DOCX`), Duplicate Project, Uploads, Extraction, Signed Download, Comments, Privacy Export/Deletion:** `LIVE-VERIFIED` on isolated PG 18.3 HTTP smoke (Stage 3) + regression unit/PG17 suite.

---

## 8. Gemini Live Verification

- **Status:** **`BLOCKED`** (`GEMINI_ENABLED=false`, `GEMINI_API_KEY` and `GEMINI_MODEL` unset in env and `apps/api/.env`).
- Adapter (`apps/api/app/integrations/ai/gemini_adapter.py`), `<UNTRUSTED_DATA>` delimiter sanitization, `UNICODE_CODEPOINT` span gate, quote stripping on `MISSING`, manual-edit preservation, and deterministic eval harness (`state_accuracy=1.0`, `hallucinations_downgraded=1`) are **`IMPLEMENTED` + `MOCK-VERIFIED`**.
- Live `/api/v1/ai/status` reports `llm_configured: false`; AI endpoints return HTTP `501`.

---

## 9. Supabase Storage Live Verification

- **Bucket creation:** **`CONFIGURED`** on `Precision-dev` (`naqkcmraefhpnbkubual`): `precision-sources`, `public: false`, `15 MB` (`15728640` bytes), `7` MIME types restricted (`application/pdf`, `docx`, `text/plain`, `text/markdown`, `image/png`, `image/jpeg`, `image/webp`).
- **Server-side adapter live upload/download on Supabase:** **`BLOCKED`** (`OBJECT_STORAGE_PROVIDER=none`, `SUPABASE_SERVICE_ROLE_KEY` unset in `apps/api/.env`).
- **Local private storage adapter:** **`LIVE-VERIFIED`** on isolated smoke (`SIGNED_DOWNLOAD=200`, `TAMPER_REJECT=403`, `MAGIC_BYTE_REJECT=422`).

---

## 10. SMTP Delivery Verification

- **Status:** **`BLOCKED`**. Supabase Dashboard confirms `"Enable custom SMTP"` is **OFF** (default template, 2 emails/hour cap). `SMTP_HOST`/`SMTP_USER`/`SMTP_PASSWORD`/`SMTP_FROM_EMAIL` unset.
- Adapter (`apps/api/app/integrations/email/adapters.py`) is **`IMPLEMENTED`** and fails closed (`501`). No paid SMTP provider was purchased.

---

## 11. OCR Verification

- **Native text extraction (`PDF`/`DOCX`/`TXT`/`MD`):** **`LIVE-VERIFIED`** (Stage 3 HTTP smoke: `PDF_EXTRACT=200`, `DOCX_EXTRACT=200` with provenance).
- **Scanned PDF / image OCR:** **`BLOCKED`** (`tesseract` binary absent locally; `OCR_ENABLED=false`). Returns honest `NEEDS_REVIEW` rather than fabricating text.

---

## 12. Sarvam Voice Verification

- **Status:** **`IMPLEMENTED` / `BLOCKED`** (`SARVAM_ENABLED=false`, `SARVAM_API_KEY` unset).
- `apps/api/app/integrations/voice/sarvam_adapter.py` implements `VoiceProviderPort` (`saarika:v2.5` STT, `bulbul:v2` TTS).
- Consent gates verified (`422` without `consent_confirmed`, `501` unconfigured with consent). UI requires explicit checkbox before `getUserMedia`.

---

## 13. Priya Persistence Verification

- **Status:** **`LIVE-VERIFIED`** on PostgreSQL 17.12 (`precision_test_17`) & migrated onto `Precision-dev` (`0006_priya_conversations`).
- Unit/PG17 test `test_priya_conversations_persistence_and_strict_rls PASSED`; HTTP smoke `PRIYA_PERSISTED_HTTP=PASS (4 msgs persisted, Bob 404, DELETE 204)`.
- Canonical portrait `/images/priya-portrait.jpg` preserved intact.

---

## 14. Authentication Verification

- Supabase `Precision-dev` JWT signing confirmed active **`ECC (P-256)` (`ES256`)** asymmetric key (old `HS256` listed as `Previous` only).
- Live FastAPI `:8000` `/api/v1/auth/status`: `200`, `database_backed`, `["ES256", "RS256"]`, `google_oauth_enabled: true`.
- Unauthenticated `GET /api/v1/integrations/status` → **`401`**.
- Phase 2 live browser verification of Google OAuth PKCE, session persistence, profile edits, and logout remains intact; email verification/recovery live delivery blocked on custom SMTP.

---

## 15. Complete Authenticated E2E Results

- **API/DB authenticated end-to-end (isolated PG 17.12 `precision_test_17`):** **`STAGE4_HTTP_SMOKE_EXIT=0`** covering auth `/me`, workspace list, project create, honest `/integrations/status`, Priya multi-turn persistence + Bob `404` + `DELETE 204`, voice consent `422`/`501`, Gap/Node/Edge/Deliverable/Preview `201`/`204`.
- **Browser Playwright E2E:** `auth.spec.ts` + `foundation.spec.ts` passed (`6 passed`, desktop & mobile Chromium, `axe-core`, reduced motion). Authenticated `workspace.spec.ts` was NOT run against live `Precision-dev` to avoid creating permanent immutable test records (`23514`) inside the owner's database.

---

## 16. Desktop and Mobile Results

- `auth.spec.ts`: `desktop-chromium` (`11.5s`), `mobile-chromium` (`10.6s`) — **PASSED**.
- `foundation.spec.ts`: `desktop-chromium` (`35.2s`, reduced-motion `1.8s`), `mobile-chromium` (`21.2s`, reduced-motion `1.3s`) — **PASSED**.

---

## 17. Backend Quality Results

| Check | Result | Exit |
|---|---|---|
| `uv run ruff format --check .` | `103 files already formatted` | `0` |
| `uv run ruff check .` | `All checks passed!` | `0` |
| `uv run mypy` | `Success: no issues found in 75 source files` | `0` |
| `uv run python scripts/export_contracts.py` | `OPENAPI_PATHS= 83` | `0` |
| `uv run pytest -q` (`precision_test_17`, PG 17.12) | **`54 passed in 29.99s`** (`0` skipped) | `0` |
| Stage 4 HTTP smoke (`precision_test_17`, PG 17.12) | `INTEGRATIONS_STATUS`, `PRIYA_PERSISTED_HTTP`, `VOICE_CONSENT_GATES`, `DOMAIN_CREATE_HTTP` | `0` |

---

## 18. Frontend Quality Results

| Check | Result | Exit |
|---|---|---|
| `pnpm format:check` | `All matched files use Prettier code style!` | `0` |
| `pnpm lint` | Clean (`0` errors, `0` warnings after React 19 effect fixes) | `0` |
| `pnpm exec tsc --noEmit` | Clean | `0` |
| `pnpm exec vitest run --maxWorkers=1` | **`5 passed (5)` files, `29 passed (29)` tests** | `0` |
| `pnpm build` | Next.js `16.5.3` Turbopack (`27` routes, `16/16` static) | `0` |
| `pnpm exec playwright test ... --workers=1` | **`6 passed (1.5m)`** | `0` |

---

## 19. Security Findings

- **Secret pattern scan:** **`SECRET_SCAN_HITS= 0`**.
- **Supabase `Precision-dev` hardening:** `RLS_BAD=0`, `PUBLIC_FN=0`, `ANON_NEW_GRANTS=0`, `precision_app` `NOBYPASSRLS`, private bucket `precision-sources` (`public: false`).
- **Scheduled maintenance notice observed in Supabase Dashboard:** `"06 Jan, 14:30 – 06 Jan, 16:30"`.
- **Backup caveat:** Supabase Free Plan has **zero automatic backups / PITR** — take periodic logical backups before any production DDL.
- **Rotation check:** Owner should confirm `MIGRATION_DATABASE_URL` holds the newly rotated `postgres` password (never shared in chat).

---

## 20. Performance Findings

- Stage 4 HTTP smoke latencies on local PG 17.12: `GET /auth/me` cold `453.61ms` / warm `102.39ms`, `GET /workspaces` `67.6ms`, `GET /integrations/status` `43.47ms`, `POST /assistant/chat` `246.96–468.33ms`, `POST /gaps` `141.34ms`, `POST /architecture/edges` `150.95ms`, `POST /previews` `144.43ms`.
- Production build compiled in `22.9s` (`tsc` `35.5s`, static generation `2.6s`).
- Running daemons: `precision_pg17_test` Docker container (`127.0.0.1:54398`), `precision_test` PG 18.3 (`127.0.0.1:54399`), FastAPI `uvicorn` (`127.0.0.1:8000`).

---

## 21. Production Build Results

- `pnpm build` (**Next.js `16.5.3` Turbopack**): **`BUILD_EXIT=0`**, `27` routes (`○` static + `ƒ` dynamic + `ƒ Proxy (Middleware)`).

---

## 22. Git State Before and After

- **Active worktree (`sanjeeth/frontend`):** `HEAD` unchanged at `bfa136a4b08cbd752c53bf89112d0ea2862adc92` (`[behind 1]`). `STAGED_CHARS=0`, `34` tracked modified, `144` untracked (was `138` at end of Stage 3 — `+6` new Stage 4 files: `0006_priya_conversations.py`, `voice/__init__.py`, `voice/sarvam_adapter.py`, `test_stage4_priya_postgres.py`, `source-files-panel.tsx`, `integrations-status-panel.tsx`, plus this report).
- **Remote commit `e98d3ff` conflict analysis:** **ZERO overlap (`LOCAL_MOD=False` across all `10` cinematic intro files)** — cleanly reviewable/integratable when owner approves.
- **Original backend workspace (`ramaraju/backend`):** `a7b6d2551af67ce5be33cd36316bf5a32f2bb879`, **`ORIG_STATUS_LINES=34`** (untouched).
- **Zero Git mutations executed** (no commit, push, pull, merge, rebase, reset, clean, or staging).

---

## 23. Files Changed (Stage 4 Additions & Key Updates)

- **New:** `apps/api/app/db/migrations/versions/0006_priya_conversations.py`, `apps/api/app/integrations/voice/__init__.py`, `apps/api/app/integrations/voice/sarvam_adapter.py`, `apps/api/tests/integration/test_stage4_priya_postgres.py`, `apps/web/src/features/workspace/source-files-panel.tsx`, `apps/web/src/features/workspace/integrations-status-panel.tsx`, `docs/delivery/STAGE_4_FINAL_COMPLETION_REPORT.md`.
- **Updated:** `apps/api/app/db/models/precision_core.py`, `apps/api/app/db/models/__init__.py`, `apps/api/app/schemas/stage3.py`, `apps/api/app/repositories/stage3_sqlalchemy.py`, `apps/api/app/api/v1/endpoints/stage3.py`, `apps/api/tests/unit/test_precision_domain_service.py`, `packages/contracts/openapi/precision-api-v1.openapi.json` (`83` paths), `apps/web/src/lib/api/precision-api.ts`, `apps/web/src/features/workspace/{requirements-view,architecture-view,deliverables-view,preview-studio-view,priya-panel,settings-help-views}.tsx`, `docs/database/DATABASE_MIGRATION_GUIDE.md`, `docs/engineering/ENVIRONMENT_VARIABLES.md`.

---

## 24. Remaining Owner Actions

1. **Enter server-side provider keys privately in `apps/api/.env` (never in chat):**
   - **Gemini:** `GEMINI_ENABLED=true`, `GEMINI_API_KEY`, `GEMINI_MODEL`
   - **Supabase Storage:** `OBJECT_STORAGE_PROVIDER=supabase`, `SUPABASE_SERVICE_ROLE_KEY` (bucket `precision-sources` already created & private)
   - **Custom SMTP:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` + mirror in Supabase Auth SMTP settings + DNS SPF/DKIM/DMARC
   - **OCR:** Install Tesseract and set `OCR_ENABLED=true`, `OCR_TESSERACT_CMD` (or select approved cloud OCR)
   - **Sarvam Voice:** `SARVAM_ENABLED=true`, `SARVAM_API_KEY`
2. **Confirm `MIGRATION_DATABASE_URL`** contains the rotated `postgres` password.
3. **Optional Supabase Pro upgrade decision:** Free plan has no scheduled backups/PITR.
4. **Git governance decision:** Approve reviewing/integrating `origin/sanjeeth/frontend` commit `e98d3ff` (zero conflicts) and committing/opening PR to `develop`.

---

## 25. Final Release-Readiness Decision

- **Controlled Internal / Staging Pilot:** **APPROVED / READY** — real Supabase PostgreSQL 17.12 database is migrated cleanly to `0006_priya_conversations`, `precision-sources` private bucket exists, RLS & immutability triggers are verified (`NOBYPASSRLS`), all `54` backend tests + `29` Vitest + `6` Playwright + production build pass, and every unconfigured external integration fails closed honestly (`HTTP 501`).
- **General Public Production Launch:** **GATED ON §24** — requires live activation & verification of Gemini, Supabase Storage server key, custom SMTP, OCR, Sarvam voice, backup strategy, and formal PR review/merge through `develop`.
