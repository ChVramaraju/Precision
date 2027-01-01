# Precision — Priya Voice Assistant Security & Privacy Audit

**Date:** 2027-01-01
**Scope:** Priya voice capture (`priya-voice-engine.ts`), UI (`priya-panel.tsx`), API client (`precision-api.ts`), FastAPI voice/chat routes (`stage3.py`), Sarvam voice adapter (`sarvam_adapter.py`), RAG retrieval (`retrieval_service.py`), intelligence layer (`intelligence_service.py`), and repository secrets.

---

## 1. Security Control Verification Matrix

| Control | Test / Check Performed | Result | Evidence |
|---|---|---|---|
| **Explicit audio consent (backend)** | `consent_confirmed=false` rejected with `ValidationAppError` (`422`) on both `/voice/transcribe` and `/voice/synthesize` | `PASS` | `stage3.py` server-side guards |
| **Explicit audio consent (frontend)** | Defaults `false` on every load; clicking Live Voice unchecked shows assertive `role="alert"` and never calls `getUserMedia` | `PASS` | Chrome Stage 10 + `priya-panel.tsx` |
| **Mid-session consent revocation** | Unchecking consent stops active `PriyaLiveVoiceSession`, stops tracks, aborts in-flight audio fetches, resets `IDLE` | `PASS` | Fixed in this audit (`priya-panel.tsx`) |
| **Auth fail-closed (unconfigured)** | Missing live auth config returns `501 INTEGRATION_NOT_CONFIGURED` | `PASS` | `test_priya_endpoints_enforce_auth_and_schema_validation` |
| **Auth fail-closed (live enabled)** | Missing bearer token returns `401` on `/chat`, `/voice/transcribe`, `/voice/synthesize` | `PASS` | `test_priya_endpoints_enforce_auth_and_schema_validation` |
| **Tenant / RLS isolation** | Every route resolves `resolve_project_access()` + `Permission.PROJECT_READ` and queries PostgreSQL under `precision_app` `NOBYPASSRLS` | `PASS` | Isolated PG17 tests passed across `pytest` (`76/76` effective) |
| **Bounded audio upload size** | `await file.read(10 * 1024 * 1024 + 1)` rejects `> 10 MB` before buffering unbounded streams | `PASS` | Fixed in `stage3.py` (previously unbounded `await file.read()`) |
| **MIME & magic-byte validation** | Rejects `text/html`, `application/x-executable`, and arbitrary non-audio uploads (`422`) instead of renaming to `.wav` | `PASS` | Fixed in `sarvam_adapter.py` + `test_normalize_stt_mime_rejects_non_audio_and_detects_magic_bytes` |
| **Query & schema strictness** | `language_code` & `mode` capped `max_length=24` and normalized; `AssistantChatRequest` forbids extra keys and caps `active_route` to `200` chars | `PASS` | `stage3.py`, `schemas/stage3.py`, Pydantic `ValidationError` unit tests |
| **Prompt-injection defense** | `project_snapshot`, `citations`, `recent_conversation`, and `user_question` wrapped inside `<UNTRUSTED_DATA>` with explicit data-only system rule | `PASS` | `test_priya_chat_passes_history_active_route_and_snapshot` |
| **XSS / script injection safety** | `FormattedPriyaMessage` renders pure React elements (`zero dangerouslySetInnerHTML`); `<script>alert(1)</script>` rendered strictly as literal text | `PASS` | `tests/priya-panel.test.tsx` (`script` element absent) |
| **Audio retention & background capture** | Zero `localStorage` / `indexedDB` audio persistence; object URLs revoked on `onended`/abort/unmount; mic tracks stopped on `pagehide` & `track.onended` | `PASS` | Code audit + `priya-voice-engine.ts` |
| **Secret & credential hygiene** | Full scan of all `215` modified & untracked text files for API keys, JWTs, OAuth secrets, and DB URIs with embedded passwords | `PASS` | `FULL_SECRET_SCAN checked=215 hits=0` |
| **Error message sanitization** | Provider HTTP error snippets truncated to `180` chars; `401`/`403` never leak API keys; timeouts return clean `503` | `PASS` | `sarvam_adapter.py` |
| **No infinite retry loops** | STT/TTS REST calls execute single attempt with explicit `30 s` timeout; chat router uses bounded retries + circuit breaker | `PASS` | `sarvam_adapter.py`, `sarvam_provider.py`, `provider_router.py` |

---

## 2. Vulnerabilities Found & Remediated During This Audit

1. **HIGH (Privacy):** Unchecking audio consent during an active hands-free session previously left `PriyaLiveVoiceSession` streaming mic audio. **Fixed** — revoking consent immediately calls `stopPlaybackAndAbort()` and `sessionRef.current?.stop()`.
2. **MEDIUM (DoS / Memory):** `priya_voice_transcribe` called unbounded `await file.read()` before checking the 10 MB limit. **Fixed** — capped read to `10 * 1024 * 1024 + 1` bytes.
3. **MEDIUM (Input Validation):** `normalize_stt_mime()` silently fell back to `audio/wav` for unrecognized MIME types (allowing non-audio uploads such as `text/html` to reach Sarvam). **Fixed** — rejects unknown non-audio MIME/magic bytes with HTTP `422`.
4. **MEDIUM (Error Handling):** `SarvamVoiceAdapter` did not catch `httpx.TimeoutException`/`RequestError`/non-JSON/invalid-base64, and `synthesize()` mapped `4xx` to `501`. **Fixed** — accurate `422` / `501` / `503` mapping with telemetry.

---

## 3. Residual Security / Privacy Risks

- **SMTP unconfigured (`BLOCKED`):** No email credentials configured; automated email notifications remain disabled.
- **Physical room eavesdropping / speaker bleed:** Standard browser echo cancellation cannot eliminate all acoustic bleed on loud external speakers; headphones recommended in shared spaces.
- **Off-host DB backup encryption:** Local backup archive verified (`BACKUP_SHA256_MATCH=True`), while off-host encrypted storage and Supabase Pro PITR remain owner actions.
