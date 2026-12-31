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
