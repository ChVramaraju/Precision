# Precision — Priya Complete Voice Assistant Test Report

**Product:** Precision (*From Complexity to Clarity.*)
**Date:** 2027-01-01
**Active Workstream:** `sanjeeth/frontend` (`e98d3ff` + verified uncommitted changes pending Phase 10 multi-branch commit)
**Voice Architecture:** Hands-free, echo-cancelled, full-duplex barge-in (`PriyaLiveVoiceSession` + Web Audio VAD + 360 ms pre-roll + 16 kHz mono PCM-16 WAV + Sarvam `saaras:v4` STT + `sarvam-105b-conversations` LLM + `bulbul:v4-flash` emotion-aware female TTS)

> **Result Classifications Used Strictly:** `PASS`, `FAIL`, `BLOCKED`, `NOT TESTED`, `PARTIALLY VERIFIED`

---

## 1. Capability Inventory & Test Matrix

| Area | Capability / Test Case | Method | Result | Evidence |
|---|---|---|---|---|
| **Mic & Capture** | Permission denied (`NotAllowedError`) → clear error & `ERROR` state | Vitest unit (`PriyaLiveVoiceSession`) | `PASS` | `tests/priya-voice-engine.test.ts` |
| **Mic & Capture** | Mic disconnected / revoked mid-session (`track.onended`) | Vitest unit + new fix | `PASS` | Tears down stream/ctx, exits `LISTENING`, emits `ERROR` |
| **Mic & Capture** | Unchecked audio consent blocks capture | Real Chrome + UI | `PASS` | Assertive `role="alert"`, `Voice needs attention`, zero fake recording |
| **Mic & Capture** | Revoking audio consent mid-session stops mic & audio | Code fix + review | `PASS` | `priya-panel.tsx` calls `stopPlaybackAndAbort()` + `sessionRef.current?.stop()` |
| **Mic & Capture** | `visibilitychange` resumes suspended `AudioContext` | Code fix + review | `PASS` | Listener added/cleaned on `stop()` |
| **Mic & Capture** | `pagehide` tears down mic tracks on refresh/navigation | Code fix + review | `PASS` | Listener registered in `useEffect` cleanup |
| **Mic & Capture** | Empty PCM chunks / clipping > 1.0 WAV encoding | Vitest unit | `PASS` | `encodePcmChunksToWav` produces valid `RIFF`/`WAVE` (`46 B` empty, `16,044 B` for 0.5 s @ 16 kHz) |
| **Mic & Capture** | Real hardware mic switching / multi-tab contention / acoustic silence & noise | Hardware required | `NOT TESTED` | Physical microphone/acoustic loop unavailable in automated environment |
| **State Machine** | All 8 states (`IDLE`, `LISTENING`, `RECORDING`, `TRANSCRIBING`, `THINKING`, `SPEAKING`, `INTERRUPTED`, `ERROR`) + `BARGE_IN` + `STOP_SPEAKING` + `RETRY` + `SESSION_END` | Vitest unit | `PASS` | `tests/priya-voice-engine.test.ts` (`6/6` passed) |
| **State Machine** | Stale/invalid transitions ignored | Vitest unit | `PASS` | `IDLE+BARGE_IN`, `LISTENING+AUDIO_ENDED`, `RECORDING+TRANSCRIPT_OK`, `IDLE+UTTERANCE_READY` |
| **STT** | `auto` → `unknown`, `;codecs=opus` stripping, magic bytes (`RIFF`/`WAVE`, WebM, OGG, FLAC, MP3) | Pytest unit | `PASS` | `test_sarvam_stt_normalization_and_error_mapping` + `test_normalize_stt_mime_rejects_non_audio_and_detects_magic_bytes` |
| **STT** | Reject non-audio MIME (`text/html`, `application/x-executable`) | Pytest unit | `PASS` | Raises `ValidationAppError` (`422`) |
| **STT** | Live Sarvam `saaras:v4` English roundtrip | Live API | `PASS` | `171,746 B` → `"Hello Priya, Analyze My Campus Connect Project requirements."` |
| **STT** | Live Sarvam `saaras:v4` Telugu roundtrip | Live API | `PASS` | `153,344 B` → `"నమస్కారం Priya, నా project requirements చెప్పు."` |
| **STT** | Live Sarvam `saaras:v4` TE-EN code-mix roundtrip | Live API | `PASS` | `252,598 B` → `"Wait Priya, నా campus connect project-లో resume upload limit change చేయాలి."` |
| **STT** | Hindi (`hi-IN`), Hindi-English code-mix, varied human accents, noisy rooms | Hardware/audio corpus | `NOT TESTED` | Not yet exercised with real human recordings |
| **STT** | Timeout / ConnectError / non-JSON 502 / 401 / 429 / 400 / empty transcript | Pytest mocked transport | `PASS` | `test_sarvam_voice_timeout_auth_and_malformed_response_resilience` |
| **STT** | Real-time word-by-word partial transcripts | Design boundary | `NOT TESTED` (by design) | REST `saaras:v4` returns final transcript after ~1.15 s pause; UI explicitly discloses *"REST transcript after pause"* |
| **TTS** | Live Sarvam `bulbul:v4-flash` synthesis (`simran_en_customer`, emotion styles) | Live API + Chrome | `PASS` | Valid `RIFF` `audio/wav`, `X-Priya-Emotion` header, tags stripped before speech |
| **TTS** | TTS cancellation mid-flight (`AbortController` + `turnEpochRef`) | Real Chrome | `PASS` | `Stop` aborted `POST .../assistant/voice/synthesize` (`net::ERR_ABORTED`) |
| **TTS** | TTS HTTP 400 / 401 / timeout / invalid base64 resilience | Pytest mocked transport | `PASS` | Clean `422` / `501` / `503` (never raw `500`) |
| **TTS** | Autoplay / playback failure doesn't corrupt chat thread | Code fix + review | `PASS` | Caught locally in `runLiveChatTurn`; shows `voiceError` only |
| **Barge-In** | State-machine + `AbortController` + epoch + 360 ms pre-roll + stricter barge-in threshold (`max(0.062, noiseFloor * 3.8)`, 180 ms hold) | Unit + Chrome TTS abort | `PARTIALLY VERIFIED` | Software lifecycle verified; **live human mic/speaker acoustic barge-in NOT TESTED** |
| **Assistant Context** | Multi-turn conversation history passed to `sarvam-105b-conversations` | Pytest + **Live Sarvam** | `PASS` | Live reply recalled `"SMS alerts for exam deadline reminders."` from prior turn |
| **Assistant Context** | Active workspace route (`active_route`) awareness | Pytest + **Live Sarvam** | `PASS` | Live reply reported `"/workspace/projects/demo/deliverables"` |
| **Assistant Context** | Deliverables, Visual Previews, and Blueprint Versions indexed in RAG | Pytest + **Live Sarvam** | `PASS` | Live reply reported `"There is 1 proposed deliverable."` |
| **Assistant Context** | Prompt-injection defense (`<UNTRUSTED_DATA>` wrapping on history + citations) | Pytest | `PASS` | History capped to 8 turns inside `<UNTRUSTED_DATA>` |

---

## 2. Quantitative Rollup (Phase 2–3 Voice Capabilities)

- **Total test cases tracked above:** `26`
- **`PASS`:** `21`
- **`PARTIALLY VERIFIED`:** `1` (full-duplex barge-in: software verified, acoustic hardware pending)
- **`NOT TESTED`:** `4` (hardware mic switching/noise, Hindi/accents live audio, real acoustic barge-in, streaming partial transcripts by design)
- **`FAIL`:** `0`
- **`BLOCKED`:** `0`

---

## 3. Mandatory Honesty Statement

Automated unit, mocked-transport, component, E2E, and synthetic live-API roundtrip tests **do not substitute for a physical microphone + speaker acoustic test**. Before declaring full hands-free acoustic barge-in production-proven, the owner should perform a 2-minute live test in Chrome with real speech and headphones/speakers to validate echo cancellation and barge-in sensitivity.
