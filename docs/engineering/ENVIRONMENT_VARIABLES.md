# Environment Variables

The root `.env.example` documents planned shared configuration.

## Rules
- Commit placeholders only.
- Use separate local, preview and production values.
- Frontend public variables must contain only values safe for browser exposure.
- Gemini, Sarvam, Supabase service-role, database and webhook secrets are server-side only.
- Rotate any accidentally exposed key immediately.
- Prefer platform-managed secrets in Vercel/Railway.
- Never paste secrets into issues, PRs, logs or AI conversations.

OCR, voice, pgvector retrieval, Redis/ARQ and n8n should be explicitly feature-gated until implemented, tested and configured.

## Stage 3.4-3.6 Backend Environment Variable Names

All values below are server-side only (`apps/api/.env` or platform secret store). Never place them in `NEXT_PUBLIC_*` variables or client bundles.

| Variable | Purpose | Default / Safe Behavior |
|---|---|---|
| `OBJECT_STORAGE_PROVIDER` | Private storage backend (`none`, `local`, `supabase`) | `none` (fails closed HTTP `501`) |
| `LOCAL_STORAGE_DIR` | Private local dev/test upload directory (outside `public/`) | `.private_storage` |
| `SUPABASE_STORAGE_BUCKET` | Private Supabase Storage bucket name (`precision-sources` created on `Precision-dev`, `public: false`, 15 MB, 7 MIME types) | `precision-sources` |
| `STORAGE_SIGNING_SECRET` | HMAC secret for local signed downloads (required in `production`) | Ephemeral dev-only secret in non-production |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`, `SMTP_USE_TLS` | Custom transactional SMTP adapter (configure matching SMTP in Supabase Auth dashboard for identity emails) | Unset (fails closed HTTP `501`) |
| `GEMINI_ENABLED`, `GEMINI_API_KEY`, `GEMINI_MODEL` | Selective Priority 2 Gemini LLM fallback adapter (`apps/api/app/integrations/ai/gemini_adapter.py`) — activates only when Sarvam is unavailable and fallback is allowed | `false` / unset (fails closed HTTP `501`) |
| `AI_REQUEST_TIMEOUT_SECONDS`, `AI_MAX_RETRIES` | LLM timeout and bounded retry limits | `45.0`, `2` |
| `OCR_ENABLED`, `OCR_TESSERACT_CMD` | Scanned PDF/image OCR (native PDF/DOCX/TXT/MD work without Tesseract) | `false` / unset (flags scanned docs `NEEDS_REVIEW`) |
| `SARVAM_ENABLED`, `SARVAM_API_KEY` | Priority 1 Sarvam AI key (Chat V2, Saaras v4 STT, Bulbul v4 Flash/v3 TTS, optional Document AI Vision) | `false` / unset (fails closed HTTP `501`) |
| `SARVAM_CHAT_MODEL`, `SARVAM_CONVERSATION_MODEL` | Sarvam V2 structured reasoning & Priya conversation models | `sarvam-105b`, `sarvam-105b-conversations` |
| `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL` | Sarvam speech-to-text & text-to-speech models | `saaras:v4`, `bulbul:v4-flash` |
| `SARVAM_TTS_SPEAKER`, `SARVAM_TTS_FALLBACK_SPEAKER` | Canonical Priya female voice persona IDs (`bulbul:v4-flash` structured ID / `bulbul:v3` fallback) | `simran_en_customer`, `priya` |
| `SARVAM_VISION_ENABLED` | Opt-in cloud Document AI Vision OCR (`POST /doc-ai/v1/job/parse`); off by default so private docs stay on local Tesseract 5.4.0 | `false` |
| `AI_FALLBACK_ENABLED` | Allows Priority 1 Sarvam → Priority 2 Gemini fallback on eligible operations | `true` |
| `AI_CIRCUIT_FAILURE_THRESHOLD`, `AI_CIRCUIT_RESET_SECONDS` | Provider circuit-breaker thresholds (`CLOSED` / `OPEN` / `HALF_OPEN`) | `3`, `60.0` |
| `AI_CACHE_TTL_SECONDS` | Bounded in-memory TTL cache for identical non-sensitive structured prompts (saves credits) | `300.0` |
| `TEST_DATABASE_URL`, `TEST_ADMIN_DATABASE_URL` | Isolated `precision_test` PostgreSQL URLs for `@pytest.mark.postgres` (never point at `Precision-dev`) | Blank (tests skip safely) |
| `MIGRATION_DATABASE_URL` | Table-owner PostgreSQL URL for Alembic migrations only (never runtime app traffic) | Required for `alembic upgrade` |
