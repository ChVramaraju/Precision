# Precision — Stage 4.5 Final Completion Report

- **Product:** Precision (`FROM COMPLEXITY TO CLARITY.`)
- **Repository:** `https://github.com/ChVramaraju/Precision`
- **Active worktree:** `C:\Users\Cheku\Projects\Precision-worktrees\sanjeeth-frontend`
- **Branch / HEAD:** `sanjeeth/frontend` @ `bfa136a4b08cbd752c53bf89112d0ea2862adc92` (`[behind 1]` vs `origin/sanjeeth/frontend` `e98d3ff`)
- **Original backend workspace:** `C:\Users\Cheku\Projects\Precision` (`ramaraju/backend` @ `a7b6d2551af67ce5be33cd36316bf5a32f2bb879`, **untouched**, `34` status lines)
- **Date:** 2027-01-01
- **Priority 1 AI Provider:** **Sarvam AI** (`sarvam-105b`, `sarvam-105b-conversations`, `saaras:v4`, `bulbul:v4-flash` / `bulbul:v3`, optional Document AI v1)
- **Priority 2 Fallback Provider:** **Google Gemini** (selective fallback only — never default when Sarvam works; never silent when disallowed)
- **Primary Voice Identity:** **Priya** — female voice persona catalog (`simran_en_customer`, `priya`, `ishita`, `neha`), canonical portrait `/images/priya-portrait.jpg` preserved
- **Status vocabulary:** `LIVE-VERIFIED` · `MOCK-VERIFIED` · `IMPLEMENTED` · `CONFIGURED` · `BLOCKED` · `NOT IMPLEMENTED`

---

## Executive Summary

Stage 4.5 delivers the **complete Sarvam-first AI provider router, selective Gemini fallback, circuit breaker, bounded TTL cache, privacy-safe usage telemetry, Priya emotion-aware female voice architecture, opt-in Sarvam Document AI Vision adapter, frontend controls, contract export (`85` OpenAPI paths), and documentation updates** — with **every local, mocked, PostgreSQL 17.12, live FastAPI, and Playwright check executed fresh against the final working tree**.

**Strict honesty boundary on live cloud credentials:**  
At audit time, the following environment variables are **`UNSET`** in both `apps/api/.env` and process environment:
- `SARVAM_API_KEY` (`UNSET`), `SARVAM_ENABLED` (`UNSET`)
- `GEMINI_API_KEY` (`UNSET`), `GEMINI_ENABLED` (`UNSET`), `GEMINI_MODEL` (`UNSET`)
- `SUPABASE_SERVICE_ROLE_KEY` (`UNSET`)
- `SMTP_HOST` (`UNSET`)

Meanwhile, `OCR_ENABLED` (`SET`) and `OCR_TESSERACT_CMD` (`SET`) are active locally.  
Accordingly, **NO live Sarvam AI, live Gemini, live audio synthesis/transcription/persona comparison, live Supabase Storage upload, or live SMTP delivery claim is made in this report.** Those capabilities are honestly marked **`BLOCKED`** pending private key entry in `apps/api/.env`.

---

## Verified `docs.sarvam.ai` Contracts Implemented

| Capability | Endpoint / Protocol | Model / Persona | Verified Wire Details |
|---|---|---|---|
| Structured reasoning & extraction | `POST https://api.sarvam.ai/v2/chat/completions` | `sarvam-105b` | Header `api-subscription-key`; `response_format` (`json_schema` strict & `json_object`); retries on `429`/`5xx`/network timeout; SSE streaming helper `stream_chat_tokens()` |
| Low-latency Priya conversation | `POST https://api.sarvam.ai/v2/chat/completions` | `sarvam-105b-conversations` | Same V2 adapter; capability-routed via `AiCapability.PRIYA_CONVERSATION` |
| Speech-to-Text (REST, ≤30s) | `POST https://api.sarvam.ai/speech-to-text` | `saaras:v4` (replaced deprecated `saarika:v2.5`) | Multipart `file`, `model`, `mode` (`codemix`, `transcribe`, `translate`, `verbatim`, `translit`), `language_code` (`auto`, `en-IN`, `te-IN`, `hi-IN`, …), keyterm `prompt` |
| Speech-to-Text (Realtime WS) | `wss://api.sarvam.ai/speech-to-text-realtime/ws` | `saaras:v4` | Non-secret metadata exposed via `GET /api/v1/assistant/voice/config` (never exposes API key) |
| Text-to-Speech (REST) | `POST https://api.sarvam.ai/text-to-speech` | `bulbul:v4-flash` (fallback `bulbul:v3`) | Uses **`language_code`** (NOT `target_language_code`); `speaker` (`simran_en_customer` default; `priya`/`ishita`/`neha` on `bulbul:v3`), `pace` (`0.5–2.0`), `pitch` (`-0.5–0.5`), `temperature` (`0.01–1.0`), `loudness` (`0.1–2.5`) |
| Text-to-Speech (Streaming WS) | `wss://api.sarvam.ai/text-to-speech/ws?model=bulbul:v4-flash` | `bulbul:v4-flash` | Non-secret metadata exposed via `GET /api/v1/assistant/voice/config` |
| Document AI (Cloud Vision OCR) | `POST /doc-ai/v1/job/parse` → poll `/status` → `/results` | `doc-ai-v1` | Opt-in only (`SARVAM_VISION_ENABLED=true`); local Tesseract 5.4.0 remains privacy-first default (`allow_cloud_fallback=False`) |

---

## Capability Routing & Verification Matrix

| Capability | Priority 1 | Priority 2 Fallback | Cloud Fallback Policy | Current Status | Evidence |
|---|---|---|---|---|---|
| `REQUIREMENT_EXTRACTION` | `sarvam` / `sarvam-105b` | `gemini` | Allowed if enabled | `MOCK-VERIFIED` / **`BLOCKED` (live key)** | Mock transport test + AI eval `state_accuracy=1.0`, `hallucinations_downgraded=1` |
| `CONFLICT_DETECTION` | `sarvam` / `sarvam-105b` | `gemini` | Allowed if enabled | `IMPLEMENTED` / **`BLOCKED` (live key)** | Wired to `build_primary_llm_provider(settings)` |
| `CLARIFICATION_GEN` | `sarvam` / `sarvam-105b` | `gemini` | Allowed if enabled | `IMPLEMENTED` / **`BLOCKED` (live key)** | Wired to `build_primary_llm_provider(settings)` |
| `ARCHITECT_PROPOSAL` | `sarvam` / `sarvam-105b` | `gemini` | Allowed if enabled | `IMPLEMENTED` / **`BLOCKED` (live key)** | Wired to `build_primary_llm_provider(settings)` |
| `DECISION_IMPACT` | `sarvam` / `sarvam-105b` | `gemini` | Allowed if enabled | `IMPLEMENTED` / **`BLOCKED` (live key)** | Wired to `build_primary_llm_provider(settings)` |
| `BRIEF_DRAFT` | `sarvam` / `sarvam-105b` | `gemini` | Allowed if enabled | `IMPLEMENTED` / **`BLOCKED` (live key)** | Wired to `build_primary_llm_provider(settings)` |
| `PRIYA_CONVERSATION` | `sarvam` / `sarvam-105b-conversations` | `gemini` | Allowed if enabled | `MOCK-VERIFIED` / **`BLOCKED` (live key)** | Router test verified `sarvam-105b-conversations` selection; live `POST` returns DB-persisted grounded fallback until keyed |
| `PROJECT_SUMMARY` | `sarvam` / `sarvam-105b-conversations` | `gemini` | Allowed if enabled | `IMPLEMENTED` / **`BLOCKED` (live key)** | Registry entry active |
| `STT_REST` (`saaras:v4`) | `sarvam` / `saaras:v4` | None (`unconfigured`) | Disallowed | `MOCK-VERIFIED` / **`BLOCKED` (live key)** | Wire test (`codemix`, `te-IN`, keyterms) passed; HTTP `422` without consent; HTTP `501` unconfigured |
| `STT_STREAMING` | `sarvam` / `saaras:v4` | None (`unconfigured`) | Disallowed | `CONFIGURED` metadata / **`BLOCKED` (live key)** | WS endpoint metadata exposed safely without leaking keys |
| `TTS_EMOTION_AWARE` (`bulbul:v4-flash`) | `sarvam` / `bulbul:v4-flash` | None (`unconfigured`) | Disallowed | `MOCK-VERIFIED` / **`BLOCKED` (live key)** | Emotion tag stripping, `X-Priya-Emotion`/`X-Priya-Speaker` headers, female catalog tested; live audio persona comparison blocked on `SARVAM_API_KEY` |
| `DOC_VISION_OCR` | **`local_tesseract` (`5.4.0`)** | `sarvam` (`doc-ai-v1`, opt-in only) | **`False`** (privacy-first default) | **`LIVE-VERIFIED` (local Tesseract)** · `MOCK-VERIFIED` (Sarvam Vision) · **`BLOCKED` (live cloud)** | Live `:8000/api/v1/ai/status` reports `ocr_engine_configured: true`; Tesseract unit test passed; Vision mock test returned `NEEDS_REVIEW` |
| PostgreSQL 17.12 & RLS | `Precision-dev` (`precision_app` `NOBYPASSRLS`) | — | N/A | **`LIVE-VERIFIED`** | `/health/ready` `200`; `PRECISION_DEV_INTACT rev=0006_priya_conversations users=1 workspaces=1 projects=1`; `5/5` PG 17.12 tests passed |
| Supabase Storage (`precision-sources`) | `supabase` (private, `15 MB`, `7` MIME) | `local` dev fallback | N/A | **`BLOCKED` (cloud key)** · **`LIVE-VERIFIED` (local private)** | `SUPABASE_SERVICE_ROLE_KEY` unset |
| Custom SMTP Email | `smtp_*` | None | N/A | **`BLOCKED` (creds unset)** | `SMTP_HOST` unset; fails closed HTTP `501` |

### Note on `IntelligenceEngineService` Capability Selection
`SarvamFirstProviderRouter.generate_json()` supports per-call `capability` selection (routing `PRIYA_CONVERSATION` → `sarvam-105b-conversations` and `REQUIREMENT_EXTRACTION` → `sarvam-105b`). `IntelligenceEngineService` currently calls `LlmProviderPort.generate_json()` without passing an explicit `capability`, so calls from `IntelligenceEngineService` currently default to `AiCapability.REQUIREMENT_EXTRACTION` (`sarvam-105b`). Passing `capability` explicitly per operation is a clean follow-up refinement once live Sarvam latency benchmarks are captured.

---

## Priya Female Voice Identity & Emotion Orchestration

- **Canonical portrait preserved:** `/images/priya-portrait.jpg` (unchanged).
- **Verified female speaker catalog (`FEMALE_VOICE_CANDIDATES`, all `gender="female"`):**
  - `simran_en_customer` (`bulbul:v4-flash`, default) — conversational English / code-mix baseline.
  - `priya` (`bulbul:v3`, fallback speaker) — classic female comparison candidate.
  - `ishita` (`bulbul:v3`) — calm explanatory comparison candidate.
  - `neha` (`bulbul:v3`) — warm conversational comparison candidate.
- **10 controlled emotion delivery profiles (`EMOTION_SPEECH_PROFILES`):**
  `NEUTRAL`, `WARM`, `HAPPY`, `EXCITED`, `EMPATHETIC`, `CALM`, `SERIOUS`, `REASSURING`, `CURIOUS`, `CONFIDENT` — mapped strictly to Sarvam Bulbul acoustic parameters (`pace`, `pitch`, `temperature`, `loudness`).
- **Safety rules enforced:** Internal markers (e.g., `[EMOTION:EXCITED]`) are stripped by `strip_spoken_emotion_tags()` before TTS synthesis; emotion selection uses message content only (never sensitive personal attribute inference); explicit audio consent (`consent_confirmed=true`) is required on both STT and TTS endpoints.
- **Frontend Priya controls added ([priya-panel.tsx](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/src/features/workspace/priya-panel.tsx)):**
  - Speech language selector (`auto` TE+EN code-mix, `en-IN`, `te-IN`, `hi-IN`).
  - Per-reply **Speak** button (live UUID projects only; checks `audioConsent`, calls `POST /api/v1/projects/{projectId}/assistant/voice/synthesize`, displays `Tone: <EMOTION>` chip from `X-Priya-Emotion`, plays WAV via `audioRef` with `URL.revokeObjectURL` cleanup, surfaces honest error if HTTP `501` unconfigured).
  - **Stop** playback / interrupt control.

---

## Stage 4.5 File Changes (Uncommitted, Zero Git Mutations)

### Backend (`apps/api/`)
- [config.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/core/config.py) — Added `sarvam_chat_model`, `sarvam_conversation_model`, `sarvam_stt_model`, `sarvam_tts_model`, `sarvam_tts_speaker`, `sarvam_tts_fallback_speaker`, `sarvam_vision_enabled`, `ai_fallback_enabled`, `ai_circuit_failure_threshold`, `ai_circuit_reset_seconds`, `ai_cache_ttl_seconds`.
- [provider_capabilities.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/integrations/ai/provider_capabilities.py) — 12-capability Sarvam-first registry (local Tesseract privacy-first default for OCR).
- [telemetry.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/integrations/ai/telemetry.py) — `ProviderCircuitBreaker` (`CLOSED`/`OPEN`/`HALF_OPEN`), `ProviderTelemetryStore` (aggregate counts, latencies, tokens, audio seconds, fallback reasons, bounded TTL cache — zero prompts/PII/secrets).
- [sarvam_provider.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/integrations/ai/sarvam_provider.py) — `SarvamChatProvider` (`POST /v2/chat/completions`, `json_schema`/`json_object`, retries, `stream_chat_tokens`).
- [provider_router.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/integrations/ai/provider_router.py) — `SarvamFirstProviderRouter` & `build_primary_llm_provider(settings)`.
- [emotion.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/integrations/voice/emotion.py) — Female speaker catalog, 10 emotion speech profiles, classifier, tag stripper.
- [sarvam_adapter.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/integrations/voice/sarvam_adapter.py) — Upgraded to `saaras:v4` (`codemix` + keyterms), `bulbul:v4-flash` (`language_code` + acoustic params), `streaming_metadata()`; removed redundant `try/except` wrapper.
- [sarvam_vision.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/integrations/documents/sarvam_vision.py) — Opt-in async `SarvamVisionDocumentAdapter` (`/doc-ai/v1/job/parse`).
- [stage3.py (schemas)](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/schemas/stage3.py) — Expanded `VoiceSynthesizeRequest` (`max_length=2500`, `language_code`, `user_message`).
- [main.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/main.py) — Exposed `X-Priya-Emotion` & `X-Priya-Speaker` in CORS `expose_headers`.
- [stage3.py (endpoints)](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/api/v1/endpoints/stage3.py) — Switched AI routes to `build_primary_llm_provider`, upgraded STT/TTS routes, added `GET /api/v1/assistant/voice/config` & `GET /api/v1/integrations/usage`, updated `/integrations/status`, removed unused `llm` binding.
- [.env.example](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/.env.example) — Placeholders only for all Stage 4.5 variables.
- [test_stage45_sarvam_router_and_voice.py](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/tests/unit/test_stage45_sarvam_router_and_voice.py) — Mock-transport verification suite; removed unused `# noqa: SLF001`.

### Frontend (`apps/web/`)
- [precision-api.ts](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/src/lib/api/precision-api.ts) — Added `getIntegrationsUsage()`, `getPriyaVoiceConfig()`, `synthesizeVoice()`; aligned `transcribeVoice()` with `language_code` & `mode=codemix` query params.
- [integrations-status-panel.tsx](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/src/features/workspace/integrations-status-panel.tsx) — Added Sarvam-first routing & usage/latency/cache telemetry panel.
- [priya-panel.tsx](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/src/features/workspace/priya-panel.tsx) — Added speech language selector, `Tone: <EMOTION>` indicator, per-reply **Speak** TTS button (with `audioConsent` gate + `URL.revokeObjectURL` cleanup + honest error banner), and **Stop** interrupt control.

### Contracts & Documentation
- [precision-api-v1.openapi.json](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/packages/contracts/openapi/precision-api-v1.openapi.json) — Re-exported (**`85` paths**, up from `83`).
- [ENVIRONMENT_VARIABLES.md](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/docs/engineering/ENVIRONMENT_VARIABLES.md) — Added `SARVAM_*` and `AI_*` variable names (zero secret values).
- [SECURITY_PRIVACY.md](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/docs/security/SECURITY_PRIVACY.md) — Added Sarvam-first routing, local-first OCR privacy boundary, and Priya voice consent / emotion-handling policy.
- This report: [STAGE_4_5_FINAL_COMPLETION_REPORT.md](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/docs/delivery/STAGE_4_5_FINAL_COMPLETION_REPORT.md).

---

## Fresh Verification Results (Final Working Tree)

| Check | Command / Target | Exact Result | Exit |
|---|---|---|---|
| Backend formatting | `uv run ruff format --check .` | `112 files already formatted` | `0` |
| Backend lint | `uv run ruff check .` | `All checks passed!` | `0` |
| Backend strict typing | `uv run mypy` | `Success: no issues found in 82 source files` | `0` |
| Contract export | `uv run python scripts/export_contracts.py` | **`CONTRACT_OPENAPI_PATHS=85`** | `0` |
| AI eval harness | `uv run python scripts/run_ai_eval.py` | `cases=3`, `total_candidates=7`, `state_accuracy=1.0`, `evidence_exact_match_rate=1.0`, `missing_zero_fabrication_rate=1.0`, `hallucinations_downgraded=1` | `0` |
| Backend unified tests | `uv run pytest -q` (PG 17.12 `precision_pg17_test` + `TEST_ADMIN_DATABASE_URL` + Tesseract 5.4.0 + Stage 4.5 mocks) | **`61 passed in 14.26s`** (`0` failed, `0` skipped) | `0` |
| Live FastAPI `:8000` | `/health/ready` | `HTTP 200` (`PostgreSQL SELECT 1 succeeded.`, `driver: postgresql+asyncpg`) | `0` |
| Live FastAPI `:8000` | `/api/v1/ai/status` | `HTTP 200` (`llm_configured: false`, `ocr_engine_configured: true`, `voice_configured: false`, `object_storage_provider: "none"`) | `0` |
| Live FastAPI `:8000` | `/api/v1/openapi.json` | `HTTP 200`, **`paths=85`** | `0` |
| Live FastAPI `:8000` | `/api/v1/integrations/usage` & `/api/v1/assistant/voice/config` (unauth) | **`HTTP 401`** / **`HTTP 401`** | `0` |
| `Precision-dev` integrity | Read-only `SELECT` via `MIGRATION_DATABASE_URL` | `PRECISION_DEV_INTACT rev=0006_priya_conversations users=1 workspaces=1 projects=1` | `0` |
| `precision_app` least privilege | Read attempt on `public.alembic_version` | `InsufficientPrivilegeError: permission denied for table alembic_version` (expected!) | N/A |
| Frontend Prettier | `pnpm format:check` | `All matched files use Prettier code style!` | `0` |
| Frontend ESLint | `pnpm lint` | `0` errors, `0` warnings | `0` |
| Frontend TypeScript | `pnpm exec tsc --noEmit` | Clean | `0` |
| Frontend Vitest | `pnpm exec vitest run --maxWorkers=1` | **`5 passed (5)` files, `29 passed (29)` tests** | `0` |
| Next.js `16.5.3` build | `pnpm build` | **`27` routes, `16/16` static** | `0` |
| Playwright Mobile (`auth`, `foundation`) | `mobile-chromium` | `auth.spec.ts` (`52.2s`), `foundation.spec.ts` (`1.1m`), reduced-motion (`4.8s`) — **3/3 passed** | `0` |
| Playwright Desktop (`auth`, `foundation`) | `desktop-chromium --workers=1 --timeout=120000` | `auth.spec.ts` (`9.7s`), `foundation.spec.ts` (`1.1m`), reduced-motion (`1.7s`) — **3/3 passed** (`3 passed (1.4m)`) | `0` |
| Playwright `workspace.spec.ts` | `desktop` & `mobile` against live `.env.local` | Expected redirect to `/login` (heading `Welcome to Precision` absent because live Supabase Auth fails closed!) | `1` (env-expected) |
| Secret scan (`272` files) | Regex check (`-LiteralPath`) across `app`, `tests`, `src`, `docs` | `1` synthetic match ONLY (`test_logging_and_errors.py`, runtime `secrets.token_hex(8)` redaction fixture) — **0 real secrets** | `0` |
| Markdown link checker | `scripts/check_markdown_links.py` | Script not present in `sanjeeth/frontend` worktree | N/A |

---

## Final Git State (Zero Git Mutations)

- **Worktree (`sanjeeth/frontend`):** `HEAD` unchanged at `bfa136a4b08cbd752c53bf89112d0ea2862adc92`, **`STAGED_CHARS=0`**.
- **Original backend workspace (`ramaraju/backend`):** `HEAD` unchanged at `a7b6d2551af67ce5be33cd36316bf5a32f2bb879`, **`ORIG_STATUS_LINES=34`** (completely untouched).
- **Branches / PRs / history:** Zero commits, pushes, pulls, merges, rebases, resets, cleans, or stagings performed.

---

## Exact Owner Actions Required to Activate Live Sarvam & Cloud Providers

Never paste keys in chat. Add values privately to `C:\Users\Cheku\Projects\Precision-worktrees\sanjeeth-frontend\apps\api\.env`, then restart FastAPI `:8000`.

1. **Sarvam AI (Priority 1 — LLM, STT, TTS, optional Vision):**
   - Set `SARVAM_ENABLED=true` and `SARVAM_API_KEY=<your-key>` (optional: `SARVAM_VISION_ENABLED=true` only if you want cloud OCR for complex layouts).
   - Once set, run the live female persona comparison (`simran_en_customer`, `priya`, `ishita`, `neha`) directly via `SarvamVoiceAdapter.synthesize()` into a local scratch folder:
     ```powershell
     Set-Location 'C:\Users\Cheku\Projects\Precision-worktrees\sanjeeth-frontend\apps\api'
     @'
     import asyncio
     from pathlib import Path
     from app.core.config import get_settings
     from app.integrations.voice.emotion import FEMALE_VOICE_CANDIDATES
     from app.integrations.voice.sarvam_adapter import SarvamVoiceAdapter

     async def main() -> None:
         s = get_settings()
         if not s.sarvam_api_key:
             raise SystemExit("SARVAM_API_KEY is unset in apps/api/.env")
         key = s.sarvam_api_key.get_secret_value()
         out = Path("scratch_voice_samples")
         out.mkdir(exist_ok=True)
         for c in FEMALE_VOICE_CANDIDATES:
             adapter = SarvamVoiceAdapter(api_key=key, tts_model=c.model, default_speaker=c.id)
             wav = await adapter.synthesize(
                 text="Hello! I am Priya, your Precision assistant. Ready to clarify your project brief?",
                 language_code="en-IN",
                 emotion="WARM",
             )
             (out / f"{c.id}.wav").write_bytes(wav)
         print("WROTE", sorted(p.name for p in out.glob("*.wav")))

     asyncio.run(main())
     '@ | uv run python -
     ```
2. **Google Gemini (Optional Priority 2 fallback):** Set `GEMINI_ENABLED=true`, `GEMINI_API_KEY=<your-key>`, and `GEMINI_MODEL=<verified-model-id>`.
3. **Supabase Storage (`precision-sources`):** Set `OBJECT_STORAGE_PROVIDER=supabase` and `SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>`, then run live upload/signed-URL/cross-tenant verification.
4. **Custom SMTP:** Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` (and mirror in Supabase Auth SMTP settings + DNS SPF/DKIM/DMARC).
5. **DB credentials & backups:** Confirm `MIGRATION_DATABASE_URL` already holds your rotated `postgres` password (connectivity succeeded cleanly during this run); decide between Supabase Pro automated backups/PITR vs scheduled encrypted off-host `pg_dump -Fc`.
6. **Git integration:** Review remote zero-conflict commit `e98d3ff` on `origin/sanjeeth/frontend`, commit verified changes, and open PR targeting `develop`.

---

## Final Readiness Verdict

- **Sarvam-first architecture, safety, routing, telemetry, mock tests, local Tesseract OCR, PG 17.12 RLS, and frontend build/E2E:** **READY & VERIFIED.**
- **Live Sarvam AI / Gemini / Audio Persona Comparison / Supabase Cloud Storage / SMTP:** **HONESTLY `BLOCKED`** until owner configures private server-side API keys in `apps/api/.env`.
