# Precision — Monitoring and Alerting Guide

**Date:** 2027-01-01
**Branch:** `develop`
**Status:** Built-in telemetry, probes, and Prometheus-compatible alert rules are **implemented**; external APM, log aggregation, and pager routing (e.g., Sentry, Grafana Cloud, PagerDuty/Slack) remain **unprovisioned owner actions**.

---

## 1. Built-In Observability Endpoints

| Endpoint | Auth | Purpose | Healthy Signal |
|---|---|---|---|
| `GET /health` and `GET /health/live` | Public | Process liveness probe | HTTP `200`, `{"status":"ok"}` |
| `GET /api/v1/health/live` | Public | Versioned liveness probe | HTTP `200`, `{"status":"ok"}` |
| `GET /health/ready` and `GET /api/v1/health/ready` | Public | Dependency readiness (`SELECT 1` on PostgreSQL) | HTTP `200`, `{"status":"ready"}`; HTTP `503` when DB unconfigured or unavailable |
| `GET /api/v1/system/status` | Public | Truthful runtime capability states (DB, auth, AI, OCR, voice, storage) | HTTP `200`, no secret values exposed |
| `GET /api/v1/integrations/status` | Authenticated | Detailed integration verification states (never green solely because a key exists) | HTTP `200` |
| `GET /api/v1/integrations/usage` | Authenticated | Provider call counts, latency, fallback events, circuit breaker state, capability registry | HTTP `200` |

---

## 2. Structured JSON Logging & Correlation

Implemented in `apps/api/app/observability/logging.py` and `apps/api/app/core/middleware.py`:

- Every log line is emitted as **single-line JSON to `stdout`** with:
  - `timestamp` (UTC ISO-8601), `severity`, `service` (`precision-api`), `environment`, `logger`, `message`
  - `request_id` (validated inbound `X-Request-ID` matching `^[A-Za-z0-9._\-]{1,128}$`, otherwise generated UUIDv4; echoed back in response headers)
  - `method`, `path`, `status_code`, `duration_ms` on every HTTP access log
  - `exception_type` only on exceptions (raw stack/body dumps avoided)
- **Automatic secret redaction** scrubs:
  - Sensitive keys (`password`, `secret`, `token`, `api_key`, `apikey`, `authorization`, `cookie`, `service_role`, `dsn`, `database_url`, `private_key`, `credential`, `auth_code`, `authorization_code`, `session_id`)
  - URL credentials (`scheme://user:pass@host`)
  - `Bearer <token>` headers and common key prefixes (`AIza...`, `sk-...`, `ghp_...`)

**Never** enable `DB_ECHO=true` in staging or production (`apps/api/app/core/config.py` rejects it at startup).

---

## 3. Prometheus-Compatible Alert Rules

Template alert rules live at [`infra/monitoring/alert-rules.yml`](../../infra/monitoring/alert-rules.yml):

| Alert | Severity | Condition | Runbook |
|---|---|---|---|
| `PrecisionApiDown` | `critical` | `probe_success{job="precision-api-live"} == 0` for `2m` | [`INCIDENT_RESPONSE_RUNBOOK.md`](./INCIDENT_RESPONSE_RUNBOOK.md) |
| `PrecisionDatabaseUnready` | `critical` | `probe_success{job="precision-api-ready"} == 0` for `2m` | [`INCIDENT_RESPONSE_RUNBOOK.md`](./INCIDENT_RESPONSE_RUNBOOK.md) |
| `PrecisionHigh5xxErrorRate` | `warning` | 5xx ratio `> 2%` over `5m` | Investigate logs by `request_id` |
| `PrecisionAiProviderFailureSpike` | `warning` | `increase(precision_provider_failures_total[10m]) > 10` for `5m` | Inspect `/api/v1/integrations/usage` & circuit breaker |

> **Honesty note:** The FastAPI backend does **not** currently export a `/metrics` Prometheus scrape endpoint or emit OpenTelemetry traces. To activate `PrecisionHigh5xxErrorRate` and `PrecisionAiProviderFailureSpike`, either wire a managed log-based metric pipeline (e.g., Render/Datadog/Grafana Loki parsing `status_code` JSON logs) or add a `/metrics` exporter protected on an internal network port. Synthetic uptime checks (Blackbox Exporter, Better Stack, or UptimeRobot) can monitor `/health/live` and `/health/ready` immediately after deployment.

---

## 4. Recommended External Wiring (Owner Actions)

1. **Uptime checks:** Poll `https://<api-host>/health/live` and `https://<api-host>/health/ready` every `60s` from two regions; alert on two consecutive failures.
2. **Error tracking (Sentry — optional, no DSN bundled):**
   - Backend: install `sentry-sdk[fastapi]`, initialize only when `SENTRY_DSN` is non-empty with `send_default_pii=False`, `traces_sample_rate=0.1`, and a `before_send` scrubber matching `RedactingJsonFormatter`.
   - Frontend: install `@sentry/nextjs`, configure `NEXT_PUBLIC_SENTRY_DSN` with Replay disabled for workspace audio/text privacy.
3. **Log retention:** Ship container `stdout` JSON logs to a log store with `30–90` day retention and index on `request_id`, `status_code`, and `severity`.
4. **AI spend budget alerts:** Configure monthly spend caps and `50%` / `80%` / `100%` email alerts inside both **Sarvam AI** and **Google AI Studio / Cloud Billing** dashboards.
5. **Multi-replica rate limiting:** `infra/deployment/nginx/precision-gateway.conf` enforces per-IP limits (`general` 120r/m, `ai` 15r/m, `voice` 20r/m → HTTP `429`) in local worker memory only. For multi-replica production, enforce global distributed limits at Cloudflare WAF / API gateway / Redis-backed limiter (no Redis dependency is bundled until multi-replica traffic requires it).
6. **Key metrics to track on dashboards:**
   - API availability (`/health/live`, `/health/ready` success `%`)
   - Request p50/p95/p99 latency by route template
   - 4xx / 429 (rate-limit) / 5xx counts
   - Sarvam vs Gemini invocation ratio, circuit-breaker open count, and cache hit rate (`/api/v1/integrations/usage`)
   - Supabase PostgreSQL connection count, CPU, disk usage, and pooler saturation
