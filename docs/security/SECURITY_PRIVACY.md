# Security, Privacy and Responsible Design

## Data minimization
Only send content needed for the requested analysis to external providers. Do not include secrets or unrelated personal data.

## Authentication and authorization
- Authenticate users through the selected identity provider.
- Enforce project-level authorization server-side on every read/write.
- Configure and test Supabase RLS for user-owned data.
- Keep service-role keys and database credentials out of browser bundles.

## Transport and storage
- Use HTTPS in deployed environments.
- Store uploads in controlled buckets with scoped access.
- Set upload size/type limits; inspect file signatures.
- Define retention and deletion behavior for source documents, OCR text, audio and exports.

## AI provider governance
- Review provider terms, data retention and training-use settings.
- Avoid promising zero retention unless contract/configuration confirms it.
- Log minimal metadata; avoid raw prompt/content logging by default.
- Record model and prompt versions for reproducibility.

## Human oversight
- Recommendations are visibly labelled as proposed.
- Require authorized approval to change agreed scope.
- Keep rejected/pending states separate from approved facts.
- Provide correction and appeal mechanisms.

## Webhooks and integrations
- Verify HMAC signatures with constant-time compare.
- Include timestamp validation and replay protection.
- Restrict outbound destinations to reduce SSRF risk.

## Stage 3 Data Retention, Deletion, Export and Storage Policy
- **Immutable audit & source lineage:** `source_requests`, `blueprint_versions`, `entity_versions`, and `activity_events` are protected by PostgreSQL immutability triggers (`sqlstate=23514`). Standard project removal uses `ARCHIVED` rather than destructive cascade deletes.
- **Privacy export requests (`privacy_requests`):** Authenticated users can generate a tenant-scoped JSON export containing their profile, preferences, workspace memberships, owned projects, and request history. Each export records a SHA-256 checksum and status.
- **Account deletion requests:** Require exact typed confirmation (`"DELETE MY ACCOUNT"`). Requests are persisted in `privacy_requests`. When immutable source/audit records exist, the system honestly sets status to `BLOCKED_RETENTION` with dependency counts and allows cancellation; destructive erasure is reserved for an owner-approved, audited retention/pseudonymization runbook (never silently bypassing triggers).
- **Private object storage:** Uploads (`PDF`, `DOCX`, `TXT`, `MD`, `PNG`, `JPEG`, `WEBP`) enforce size caps (`MAX_UPLOAD_MB`), allowlisted MIME types, magic-byte inspection, safe path sanitization, and storage outside `public/`. Downloads require short-lived HMAC-signed URLs (local dev) or Supabase signed URLs after workspace authorization checks.
- **AI prompt-injection defense:** Untrusted source documents and user inputs are wrapped in `<UNTRUSTED_DATA>` delimiters with closing-tag neutralization. Model outputs remain untrusted until Pydantic schema validation and exact `UNICODE_CODEPOINT` span matching pass; unverified `CONFIRMED`/`UNCLEAR` claims downgrade to `MISSING`, and `MISSING` items never retain fabricated quotes.
- **Sarvam-first routing & local-first OCR privacy boundary:** Precision routes eligible AI reasoning and Priya conversation requests to Sarvam AI first, with Gemini strictly as an opt-in fallback (`AI_FALLBACK_ENABLED`, honoring per-capability `allow_cloud_fallback`). Confidential document OCR defaults to local on-device Tesseract 5.4.0 (`allow_cloud_fallback=False`); cloud Document AI Vision (`SARVAM_VISION_ENABLED`) stays off unless explicitly enabled. Provider telemetry records aggregate counts, latencies, token totals, audio seconds, and circuit-breaker state only — never raw prompts, transcripts, documents, PII, or API keys.
- **Priya voice consent & emotion-handling boundary:** Microphone capture and TTS synthesis enforce explicit user consent (`consent_confirmed=true`, returning HTTP `422` otherwise). Emotion speech styling maps 10 controlled delivery labels solely from message content to Sarvam Bulbul acoustic parameters (`pace`, `pitch`, `temperature`, `loudness`), strips internal markers before synthesis, and never infers sensitive personal attributes from voice or text.
- **Incident handling & credential rotation:** Any key or password pasted into chat, logs, or commits is treated as compromised and must be rotated immediately at the provider. Logs redact DSNs, bearer tokens, API keys, and query parameters by default.
