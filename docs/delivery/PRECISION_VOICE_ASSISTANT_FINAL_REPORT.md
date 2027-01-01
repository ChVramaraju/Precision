# Precision — Voice Assistant Final Engineering Report

**Product:** Precision (*From Complexity to Clarity.*)
**Date:** 2027-01-01
**Branch:** `sanjeeth/frontend` (uncommitted working tree preserved; zero Git mutations performed)
**Owner Override Applied:** **NO push-to-talk.** Implemented a **real-time, hands-free, full-duplex barge-in AI conversation partner** powered by Sarvam `saaras:v4` (STT), `sarvam-105b-conversations` (Priya LLM), and `bulbul:v4-flash` (emotion-aware female TTS).

---

## 1. Status Matrix (Strict Honesty Labels)

| Capability | Status | Evidence |
|---|---|---|
| Sarvam STT HTTP 400 root cause & fix | `LIVE-VERIFIED` | Reproduced `400` locally, fixed `auto`→`unknown` + codec-stripped MIME + magic bytes, live TTS→STT roundtrip passed for English, Telugu, and TE-EN code-mix |
| Backend HTTP `4xx` / `5xx` error mapping | `LIVE-VERIFIED` + `TEST-VERIFIED` | `ValidationAppError` (`422`) for `4xx`/short/empty clips; `DependencyUnavailableError` (`503`) for `5xx` (no longer misleading `501`); covered in `test_sarvam_stt_normalization_and_error_mapping` |
| Explicit 8-state voice machine | `TEST-VERIFIED` | Pure TS `transitionPriyaVoiceState` (`IDLE`, `LISTENING`, `RECORDING`, `TRANSCRIBING`, `THINKING`, `SPEAKING`, `INTERRUPTED`, `ERROR`); 4 Vitest tests passing in `tests/priya-voice-engine.test.ts` |
| 16 kHz mono PCM-16 `RIFF`/`WAVE` encoder | `TEST-VERIFIED` | `encodePcmChunksToWav` produces valid 44-byte RIFF/WAVE header + PCM16 payload (`16,044 B` for 0.5 s @ 16 kHz) |
| Adaptive VAD + 360 ms pre-roll + barge-in engine | `TEST-VERIFIED` (unit) / `IMPLEMENTED` (hardware mic) | `PriyaLiveVoiceSession` implemented with echoCancellation, noiseSuppression, autoGainControl, adaptive noise floor, stricter barge-in threshold `max(0.062, noiseFloor*3.8)` with 180 ms hold, 1,150 ms hangover, 380 ms min speech, 22 s cap |
| `AbortController` + turn-epoch playback cancellation | `LIVE-VERIFIED` (TTS abort) / `IMPLEMENTED` (full-duplex mic) | Stopping TTS mid-flight during Chrome Stage 10 Q2 produced `net::ERR_ABORTED` on `POST .../assistant/voice/synthesize`; `turnEpochRef` drops stale replies |
| Consent guardrail before mic capture | `LIVE-VERIFIED` | Chrome Stage 10 verified unchecked consent blocks mic start with assertive `role="alert"` and `Voice needs attention` state (zero fake recording) |
| Physical microphone + speaker live barge-in | `NOT TESTED` (hardware required) | Automated browser environment lacks a live human microphone/speaker acoustic loop; owner should perform one quick real-mic check in Chrome after review |
| Streaming partial transcripts (sub-second interim words) | `NOT IMPLEMENTED` (by design) | Uses Sarvam REST `saaras:v4` returning final transcript after ~1.15 s pause; UI explicitly discloses *"REST transcript after pause"* — never fakes partial transcripts |

---

## 2. Root Cause of `Sarvam STT request failed (HTTP 400).`

Owner Chrome logs (`POST .../assistant/voice/transcribe?consent_confirmed=true&language_code=auto&mode=codemix`) hit HTTP `501` wrapping Sarvam HTTP `400` three times. Tracing the full lifecycle revealed **three distinct defects**:

1. **Invalid `language_code="auto"`**: Sarvam `saaras:v4` rejects `"auto"` with HTTP `400`: *"Input should be `'unknown'`, `'hi-IN'`, `'bn-IN'`, ..., `'en-IN'`"*.
2. **Codec-parameterized MIME type (`audio/webm;codecs=opus`)**: Browser `MediaRecorder` includes `;codecs=opus`, which Sarvam rejects with HTTP `400`: *"Invalid file type: `audio/webm;codecs=opus`"*.
3. **Misleading error mapping**: `SarvamVoiceAdapter.transcribe()` previously raised `IntegrationNotConfiguredError` (`HTTP 501`) on *any* HTTP `>= 400` response instead of distinguishing client/audio validation errors (`422`) from upstream outages (`503`).

---

## 3. Exact Code Changes

### Backend
- [`apps/api/app/integrations/voice/sarvam_adapter.py`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/integrations/voice/sarvam_adapter.py):
  - Added `normalize_stt_language()` mapping `"auto"` / empty / unrecognized codes to `"unknown"`.
  - Added `normalize_stt_mime()` stripping `;codecs=...` parameters and sniffing `RIFF`/`WAVE`, EBML WebM (`\x1a\x45\xdf\xa3`), and `OggS` magic bytes.
  - Added `< 64 byte` guard raising `ValidationAppError` (`422`).
  - Mapped Sarvam HTTP `4xx` (except `401`/`403`) → `ValidationAppError` (`422`) with safe truncated provider message; HTTP `5xx` → `DependencyUnavailableError` (`503`).
  - Mapped empty transcripts → friendly `ValidationAppError` (`422`).
  - Handled `"unknown"` → `"en-IN"` safely inside `synthesize()`.
- [`apps/api/app/api/v1/endpoints/stage3.py`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/app/api/v1/endpoints/stage3.py):
  - Changed default `language_code` query parameter from `"auto"` to `"unknown"` (OpenAPI snapshot synced via `scripts/export_contracts.py`).
- [`apps/api/tests/unit/test_stage45_sarvam_router_and_voice.py`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/api/tests/unit/test_stage45_sarvam_router_and_voice.py):
  - Updated mock WAV fixture to valid >=64-byte header.
  - Added `test_sarvam_stt_normalization_and_error_mapping` verifying language mapping, MIME/magic-byte detection, short-clip rejection, multipart wire contract (no `codecs=opus`), `400`→`422`, `503`→`503`, and empty transcript handling.

### Frontend
- [`apps/web/src/features/workspace/priya-voice-engine.ts`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/src/features/workspace/priya-voice-engine.ts) (**new**):
  - Pure-TS 8-state machine (`transitionPriyaVoiceState`), labels (`PRIYA_VOICE_STATE_LABELS`), `encodePcmChunksToWav`, `computeRmsEnergy`, `computeVadThresholds`, and `PriyaLiveVoiceSession`.
  - Uses `navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })`.
  - Maintains a **~360 ms pre-roll ring buffer** (9 × 2048-sample frames) so the first syllable of a mid-sentence interruption is never clipped.
  - Adaptive ambient noise floor updates only while `LISTENING` and below `listenThreshold`; barge-in requires `rms >= max(0.062, noiseFloor * 3.8)` sustained for `180 ms` to avoid speaker echo self-triggering.
  - Utterance closes automatically after `1,150 ms` silence hangover (ignoring clicks `< 380 ms`; hard cap `22 s`).
- [`apps/web/src/lib/api/precision-api.ts`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/src/lib/api/precision-api.ts):
  - Added optional `AbortSignal` parameter to `priyaChat`, `synthesizeVoice`, and `transcribeVoice`.
  - Client-side MIME stripping of `;codecs=...` and `"auto"` → `"unknown"` mapping.
- [`apps/web/src/features/workspace/priya-panel.tsx`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/src/features/workspace/priya-panel.tsx):
  - Removed push-to-talk completely (zero `"push-to-talk"` UI text; confirmed by DOM audit and screenshot inspection).
  - Single click starts hands-free `PriyaLiveVoiceSession`; speaking mid-reply invokes `onBargeIn()` → stops audio immediately, revokes object URL, aborts in-flight fetch via `AbortController`, increments `turnEpochRef`, transitions `INTERRUPTED` → `RECORDING`, and captures the new utterance seamlessly.
  - Marks voice-captured user turns with a `Voice transcript` pill directly in conversation history.
  - Discloses `"REST transcript after pause"` honestly inside the consent label.
- [`apps/web/tests/priya-voice-engine.test.ts`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/tests/priya-voice-engine.test.ts) (**new**): 4 Vitest unit tests covering full-duplex barge-in lifecycle, stale transitions, WAV encoding, and RMS/VAD thresholds.

---

## 4. Voice State Machine

```
IDLE --SESSION_START--> LISTENING --SPEECH_DETECTED--> RECORDING
RECORDING --UTTERANCE_READY--> TRANSCRIBING
TRANSCRIBING --TRANSCRIPT_EMPTY--> LISTENING
TRANSCRIBING --TRANSCRIPT_OK--> THINKING
THINKING --REPLY_READY / AUDIO_PLAYING--> SPEAKING
SPEAKING --AUDIO_ENDED--> LISTENING
(SPEAKING | THINKING | TRANSCRIBING) --BARGE_IN--> INTERRUPTED --SPEECH_DETECTED--> RECORDING
(SPEAKING | THINKING) --STOP_SPEAKING--> LISTENING
ANY --FAIL--> ERROR --RETRY / SESSION_START--> LISTENING
ANY --SESSION_END--> IDLE
```

---

## 5. Live TTS → STT Roundtrip Evidence (`SarvamVoiceAdapter`)

Executed directly against live Sarvam APIs (`saaras:v4` + `bulbul:v4-flash`) while intentionally passing `mime_type="audio/webm;codecs=opus"` and `language_code="auto"`:

| Case | Bytes | Returned Transcript |
|---|---:|---|
| English | 171,746 | `"Hello Priya, Analyze My Campus Connect Project requirements."` |
| Telugu | 153,344 | `"నమస్కారం Priya, నా project requirements చెప్పు."` |
| TE-EN Code-mix | 252,598 | `"Wait Priya, నా campus connect project-లో resume upload limit change చేయాలి."` |

---

## 6. Known Engineering Note & Owner Verification Step

- `ScriptProcessorNode` is formally deprecated in the Web Audio spec though universally supported across Chromium/Safari/Firefox; migrating to an `AudioWorkletNode` is a clean optional P2 optimization.
- Real acoustic echo cancellation and natural human barge-in timing depend on the user's physical microphone, speakers/headphones, and room acoustics. **Recommended manual smoke test (2 minutes):** open Precision in Chrome, check audio consent, click the microphone once, say *"Summarize the CampusConnect requirements"*, then speak *"Wait, focus on what is missing"* while Priya is speaking and confirm playback halts immediately.
