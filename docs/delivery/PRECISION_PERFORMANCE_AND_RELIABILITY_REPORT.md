# Precision — Performance and Reliability Report

**Date:** 2027-01-01
**Environment:** Windows 11 development workstation running local FastAPI (`127.0.0.1:8000` → live Supabase Mumbai pooler) and Next.js 16.5.3 `next start` (`localhost:3000`). **Note:** `uv sync` and `pnpm install` ran concurrently on the same machine during sampling, contributing to elevated `max` first-request spikes; treat steady-state `min` / `p50` values below as indicative baseline measurements, not formal cloud load-test benchmarks.

---

## 1. Actual Measured Endpoint Latencies (5 Samples Each)

| Endpoint | HTTP | Min | p50 | Max | Avg |
|---|---:|---:|---:|---:|---:|
| `API /health/live` | `200` | `29.4 ms` | `109.7 ms` | `2411.2 ms` | `566.3 ms` |
| `API /health/ready` (`SELECT 1` Supabase Mumbai) | `200` | `170.4 ms` | `237.8 ms` | `1674.2 ms` | `689.8 ms` |
| `API /api/v1/openapi.json` (`85` paths) | `200` | `497.9 ms` | `543.2 ms` | `845.7 ms` | `617.0 ms` |
| `Web /` (SSR) | `200` | `345.5 ms` | `744.7 ms` | `6819.6 ms` | `2251.0 ms` |
| `Web /login` (SSR) | `200` | `307.6 ms` | `502.7 ms` | `3912.9 ms` | `1232.8 ms` |

---

## 2. Reliability & Resource-Cleanup Controls Verified

| Area | Control | Status |
|---|---|---|
| **AudioContext & MediaStream cleanup** | `stop()` disconnects processor/source, removes `ended` and `visibilitychange` listeners, stops every track, closes `AudioContext`; `pagehide` calls `stop()` | `PASS` |
| **Audio object URL memory leaks** | `URL.revokeObjectURL()` executed on `audio.onended`, `stopPlaybackAndAbort()`, and unmount | `PASS` |
| **Async race / stale-response protection** | `AbortController` + monotonic `turnEpochRef` drop stale STT/chat/TTS responses; `isSending` reset inside `stopPlaybackAndAbort()` | `PASS` |
| **Provider timeouts & retries** | Sarvam STT/TTS use `30 s` explicit timeout with single attempt (no retry storms); Sarvam/Gemini chat router uses bounded retries + circuit breaker + TTL cache | `PASS` |
| **Database session cleanup** | Async SQLAlchemy `async_sessionmaker` with context-managed `session.begin()` and transaction-local `set_config(..., is_local=true)` | `PASS` |
| **Next.js bundle & route stats** | `27` routes (`16` static prerendered, `11` dynamic SSR) compiled cleanly in `74 s` under CPU contention | `PASS` |
| **Cloud load testing / soak testing** | Multi-user sustained RPS & memory-leak profiling under staging load | `NOT TESTED` (requires staging cloud environment & cost cap) |

---

## 3. Observations

- Cold-start compilation & concurrent disk IO inflated `max` values; warm `API /health/live` (`29.4 ms` min) and `API /health/ready` (`170.4 ms` min to Supabase Mumbai) are healthy for local development.
- Recommend staging benchmark (e.g., k6 / Locust against staging with mocked AI providers) plus `AudioWorkletNode` migration as optional P2 improvements.
