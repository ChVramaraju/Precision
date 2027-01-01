# Precision — CampusConnect End-to-End Customer Test Report

- **Test Spec:** `apps/web/tests/e2e/campusconnect-readiness.spec.ts` (opt-in via `PRECISION_RUN_AUTH_E2E=1`)
- **Test Scenario:** `CampusConnect`
- **Verbatim Client Request:**
  > "I want to build a web platform where college students can discover internships, create profiles, upload resumes, apply for internship opportunities, track application status and receive updates. Companies should be able to register, publish internships, review applicants and manage applications. Administrators should manage users and monitor platform activity."
- **Isolated Stack (Zero writes to `Precision-dev`):**
  - Auth/JWKS Emulator: `http://127.0.0.1:54397/auth/v1` (real ES256 JWTs, password check enforced)
  - FastAPI Backend: `http://127.0.0.1:8001/api/v1` (real Sarvam, Gemini, Tesseract `5.4.0`, local private storage)
  - Next.js Frontend: `http://127.0.0.1:3001`
  - Database: Docker `precision_pg17_test` (`postgres:17-alpine`, PG `17.12`, `127.0.0.1:54398`, `precision_app` `NOBYPASSRLS`)
  - Synthetic Test Identities: `tenant-a@precision.test` (Owner), `tenant-b@precision.test` (Tenant B isolation probe) — no real credentials recorded.

## 1. Execution Results

| Run | Project | Outcome | Duration | Key Artifacts |
|---|---|---|---|---|
| Final Desktop | `desktop-chromium` (`1280x720`) | **`PASS`** | `2.6m` | `CAMPUSCONNECT_DESKTOP_FINAL_EXIT=0`; DB project `53a8c72a-316f-4bd9-aa79-bc5d7a8c4275` |
| Final Mobile | `mobile-chromium` (`Pixel 7`) | **`PASS`** | `3.5m` | Passed inside `task-4127` (`1 passed (3.5m)`); DB project `55b196c0-3c36-4a00-b35b-9714fac2978b` |

## 2. Step-by-Step Verification Matrix (21 Stages)

| # | Customer Journey Stage | Desktop | Mobile | Persisted / Verified Evidence |
|---|---|---|---|---|
| 1 | Unauthenticated `/workspace` redirect | PASS | PASS | Redirected to `/login` |
| 2 | Invalid password rejection | PASS | PASS | Visible `role="alert"`, stayed on `/login` |
| 3 | Valid Tenant A sign-in | PASS | PASS | ES256 JWT + SSR cookie → `/workspace` |
| 4 | Settings provider status + honest SMTP `BLOCKED` + live privacy copy | PASS | PASS | `PostgreSQL Database` `LIVE-VERIFIED`; stale demo privacy copy absent |
| 5 | Workspace invitations: valid invite, duplicate `409`, revoke | PASS | PASS | Duplicate email rejected with `role="alert"` (`already exists`); revoke confirmed |
| 6 | Create `CampusConnect` with verbatim client request | PASS | PASS | `source_requests=1`, exact string match verified via API |
| 7 | Live AI Requirement Extraction + `UNICODE_CODEPOINT` invariants | PASS | PASS | `requirements=8`, `evidence_spans=6`, `missing_with_ev=0`, `validation_passed=True`, `notes=[]` |
| 8 | Disallowed `.exe` rejection + `TXT`/`PDF`/`DOCX`/`PNG` uploads & extraction reload | PASS | PASS | `source_files=4`, `source_file_extractions=1`; extraction text survived `page.reload()` |
| 9 | Live AI Gap & Conflict Detection | PASS | PASS | `requirement_gaps=1` (desktop) / `15` (mobile) persisted as advisory |
| 10 | Live AI Clarifications + unanswered `Mark Resolved` disabled + answer reload | PASS | PASS | Disabled when empty; `Q-02` answer `"Only PDF and DOCX resumes up to 5 MB are allowed."` survived reload |
| 11 | Live AI Architecture Proposal + `Edit Content` + Mermaid `flowchart LR` | PASS | PASS | `architecture_nodes=8`; edited node saved; safe declarative Mermaid displayed |
| 12 | Decision `PostgreSQL vs MongoDB` + AI Impact + Approve | PASS | PASS | `decisions=1` (`ACCEPTED`) persisted |
| 13 | Visual Preview: malformed JSON + `dangerouslySetInnerHTML` reject + Cancel reset + viewport presets | PASS | PASS | Both unsafe payloads rejected; `Cancel` reset draft; `tablet`/`mobile`/`desktop` toggled cleanly |
| 14 | Blueprint Decisions/Previews cards + comment create/edit/resolve/reload | PASS | PASS | `project_comments=1` (`RESOLVED`) persisted across hard reload |
| 15 | Brief Builder manual edit + Save + live AI regen (keep edits) + reload | PASS | PASS | `filled_brief=4/9`, `manual_brief=1`; manual `executive_summary` preserved verbatim across reload |
| 16 | Deliverables create/edit/filter/sort + decision-backed approval | PASS | PASS | `deliverables=1` (`APPROVED`, `approved_by_decision_id` populated) |
| 17 | Export Center: single PDF/DOCX card + server PDF (`%PDF`) & DOCX (`PK`) | PASS | PASS | `PDF` count `=== 1`, `DOCX` count `=== 1`; `export_artifacts=2` (`READY`) |
| 18 | Version History check | PASS | PASS | `blueprint_versions=1` visible |
| 19 | Priya live chat + `bulbul:v4-flash` TTS (`Tone:` badge, `RIFF` WAV, `Stop`) + reload | PASS | N/A (drawer) | `assistant_conversations=1`, `priya_msgs=2`; HTTP `200`, `audio/wav`, `x-priya-emotion` header |
| 20 | Tablet (`768x1024`) & Mobile (`390x844`) zero horizontal overflow + 2-Tenant isolation | PASS | PASS | `scrollWidth - clientWidth <= 2` on all 5 audited routes; Tenant B got `403`/`404` & `0` projects |
| 21 | Logout + protected route rejection | PASS | PASS | Signed out → `/login`; revisiting `/workspace` redirected to `/login` |

## 3. Direct PostgreSQL 17.12 Verification (`53a8c72a-316f-4bd9-aa79-bc5d7a8c4275`)

- `RLS_NO_CONTEXT_SEES`: `projects=0` (fail-closed)
- `Tenant A`: `source_requests=1`, `source_files=4`, `source_file_extractions=1`, `requirements=8`, `evidence_spans=6`, `requirement_gaps=1`, `clarification_questions=2`, `architecture_nodes=8`, `decisions=1`, `visual_preview_specs=1`, `project_comments=1`, `briefs=1` (`4/9` filled, `1` `manually_edited`), `deliverables=1` (`APPROVED` with decision FK), `export_artifacts=2` (`PDF`/`DOCX`), `blueprint_versions=1`, `assistant_conversations=1` (`2` msgs), `analysis_runs=1` (`gemini-3.1-flash-lite`, `validation_passed=True`, `notes=[]`).
- `INVARIANTS`: `missing_with_ev=0`, `unanswered_resolved=0`, `approved_del_with_dec=1`, `manual_brief=1`.
- `RLS_TENANT_B_SEES`: `projects=0`, `requirements=0`, `priya_msgs=0`.

## 4. Additional Independent Live Probes

- **Unicode / Telugu / Emoji Offset Parity:** `src = "🎓 విద్యార్థులు internships శోధించాలి 🚀 and upload PDF resumes."` → `'విద్యార్థులు'` `cp=[2,14)` vs UTF-16 `3`; `'internships'` `cp=[15,26)` vs `16`; `'🚀 and upload PDF resumes.'` `cp=[37,62)` vs `38`.
- **Supabase Private Storage (`precision-sources`):** `signed_200=200`, `public=400`, `unauth=400`, `tampered=400`, `exp_after_33s=400` (`InvalidJWT: "exp" claim timestamp check failed`), probe object deleted cleanly. (Note: `SupabaseObjectStorage.get_signed_download_url` clamps TTL to `[30, 3600]` seconds.)
- **Backup & Schedule:** `precision_public_20270101T105244Z.dump` (`245,670` B) SHA-256 manifest match `True`; Windows Scheduled Task `Precision-Daily-Local-Backup` registered and `Ready` (next run `02-01-2027 03:00:30`).
- **Console Errors:** Zero unexpected fatal runtime errors on both passing Desktop and Mobile runs (only expected negative-test probes `400`/`404`/`409`/`501`, `favicon`, `hydration`, `NotAllowedError` filtered).

## 5. Production Build Route Inventory (`27` Next.js Routes)

Static (`16`): `/`, `/_not-found`, `/forgot-password`, `/get-started`, `/icon.svg`, `/login`, `/reset-password`, `/signup`, `/verify-email`, `/workspace`, `/workspace/help`, `/workspace/projects`, `/workspace/projects/new`, `/workspace/settings` (+ Next metadata/proxy).
Dynamic (`11`): `/auth/callback`, `/workspace/projects/[projectId]`, `architecture`, `blueprint`, `brief`, `clarifications`, `decisions`, `deliverables`, `exports`, `history`, `preview`, `requirements`.
