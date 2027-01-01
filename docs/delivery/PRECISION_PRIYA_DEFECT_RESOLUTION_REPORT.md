# Precision — Priya Defect Resolution Report

**Date:** 2027-01-01
**Scope:** All defects discovered and resolved across voice engineering, Priya assistant intelligence, UI/UX, and CI/quality gates during Phases 1–8.

---

## 1. Defects Fixed & Verified

| ID | Area | Root Cause | Fix Applied | Regression Verification | Status |
|---|---|---|---|---|---|
| **PRIYA-01** | STT HTTP 400 | `language_code="auto"` rejected by Sarvam `saaras:v4` (expects `"unknown"`) | Added `normalize_stt_language()`, changed endpoint default to `"unknown"` | `test_sarvam_stt_normalization_and_error_mapping` + live EN/TE/code-mix roundtrip | `PASS` |
| **PRIYA-02** | STT HTTP 400 | Browser `audio/webm;codecs=opus` rejected by Sarvam | Added `normalize_stt_mime()` stripping `;codecs=...` + magic-byte detection + client 16 kHz PCM WAV | Unit tests + live roundtrip | `PASS` |
| **PRIYA-03** | Zero Multi-Turn Memory | `priya_assistant_chat()` saved messages to PG but never passed `conversation_history` to `engine.priya_chat()` | Loaded last 8 persisted turns from `conversation_id` and wrapped in `<UNTRUSTED_DATA>` | `test_priya_chat_passes_history_active_route_and_snapshot` + live Sarvam test recalling `"SMS alerts"` | `PASS` |
| **PRIYA-04** | Zero Live Route Awareness | `AssistantChatRequest` lacked `active_route`; Priya didn't know which workspace section user was viewing | Added `active_route` (max 200 chars) to schema, client `priyaChat()`, `priya-panel.tsx`, and prompt snapshot; synced OpenAPI | OpenAPI check `OPENAPI_HAS_ACTIVE_ROUTE=True` + live Sarvam test returning `"/workspace/projects/demo/deliverables"` | `PASS` |
| **PRIYA-05** | Incomplete RAG Index | `retrieve_project_context()` omitted `deliverables`, `visual_previews`, and `blueprint_versions` | Added all 3 entity types + deterministic snapshot counts | `test_retrieval_service_includes_deliverables_previews_and_versions` + live Sarvam test reporting `"1 proposed deliverable"` | `PASS` |
| **PRIYA-06** | Mid-Session Consent Revocation | Unchecking `audioConsent` while hands-free session was active left mic running | Immediately stops `PriyaLiveVoiceSession`, aborts pending audio fetches, resets `IDLE` | Code audit + component/state review | `PASS` |
| **PRIYA-07** | TTS Failure Polluting Chat | Autoplay/`play()` errors bubbled out of `speakTextWithCancellation()` into `runLiveChatTurn()` catch, inserting a fake failed assistant bubble | Wrapped TTS call locally so failures show `voiceError` only (saved LLM reply untouched) | Code audit | `PASS` |
| **PRIYA-08** | Sticky `isSending` Flag | `stopPlaybackAndAbort()` bumped `turnEpochRef`, skipping `finally { setIsSending(false) }` on cancel/switch/barge-in | Cleared `setIsSending(false)` directly inside `stopPlaybackAndAbort()` | Code audit | `PASS` |
| **PRIYA-09** | Stuck Mic Disconnect State | No `track.onended` listener or `pagehide` teardown | Added `track.onended` recovery → `ERROR`, `visibilitychange` AudioContext resume, `pagehide` teardown | `PriyaLiveVoiceSession` Vitest track-ended test (`PASS`) | `PASS` |
| **PRIYA-10** | Unbounded Upload Read | `priya_voice_transcribe()` ran `await file.read()` with no byte cap | Capped to `10 * 1024 * 1024 + 1` bytes returning `422` | Code audit | `PASS` |
| **PRIYA-11** | Silent Non-Audio Fallback | `normalize_stt_mime()` mapped unrecognized MIME types to `"audio/wav"` | Raises `ValidationAppError` (`422`) for non-audio MIME/magic bytes; added FLAC & MP3 detection | `test_normalize_stt_mime_rejects_non_audio_and_detects_magic_bytes` (`PASS`) | `PASS` |
| **PRIYA-12** | Adapter Resilience Gaps | Timeout/ConnectError/non-JSON/bad base64 unhandled; TTS `4xx` raised `501` | Mapped cleanly to `422` / `501` / `503` with telemetry | `test_sarvam_voice_timeout_auth_and_malformed_response_resilience` (`PASS`) | `PASS` |
| **PRIYA-13** | Screen-Reader Status Gap | `priya-voice-state` badge lacked `role="status"` / `aria-live="polite"` | Added `role="status" aria-live="polite" aria-atomic="true"` | `tests/priya-panel.test.tsx` (`PASS`) | `PASS` |
| **PRIYA-14** | `scrollTo` jsdom/compat Crash | `el.scrollTo()` threw `TypeError` where `Element.prototype.scrollTo` is absent | Added safe fallback to `el.scrollTop = el.scrollHeight` | `tests/priya-panel.test.tsx` (`PASS`) | `PASS` |
| **PRIYA-15** | Upstream Intro Prettier Debt | Fast-forwarding `origin/sanjeeth/frontend` (`e98d3ff`) introduced 4 Prettier warnings | Ran `prettier --write` on 4 intro files | `prettier --check .` (`FORMAT_EXIT=0`) + Playwright `6/6` (`PW_EXIT=0`) | `PASS` |
| **PRIYA-16** | Stage 3 Placeholder Echo & Stage 5 Empty Impact Fields | Caught live in CampusConnect Chrome walkthrough (`"..."` questions & rationale-only impact save) | Hardened `_check_schema_quality()`, prompts, `DecisionUpdateRequest`, repository, and `decisions-view.tsx` | Live Chrome re-verification (`PASS`) + unit tests (`PASS`) | `PASS` |

---

## 2. Remaining Known Limitations (Not Defects Introduced by Fixes)

- Physical acoustic mic/speaker barge-in (`NOT TESTED` — hardware required).
- Streaming partial interim STT transcripts (`NOT IMPLEMENTED` by design; honestly disclosed REST pause behavior).
- `ScriptProcessorNode` formal spec deprecation (functional across Chromium/Edge/Safari/Firefox; optional P2 AudioWorklet migration).
- SMTP delivery (`BLOCKED` pending owner credentials).
- Minor non-blocking UI polish items logged in `PRECISION_CAMPUSCONNECT_LIVE_DEMONSTRATION_REPORT.md` (duplicate `"Phase 2 Live Test"` dropdown entry, stale Gemini option years `Q3 2024`, Brief `GENERATED_SAMPLE` label before manual edit, Preview title/JSON template sync).
