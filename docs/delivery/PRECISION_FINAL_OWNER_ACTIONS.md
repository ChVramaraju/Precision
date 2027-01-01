# Precision — Final Owner Actions

**Date:** 2027-01-01
**Integrated Branch Ready for Review:** `develop` (`600c2a3`) — **`main` remains UNTOUCHED (`946a549`)**.

---

## Required Before Promoting `develop` → `main` / Production Launch

1. **Physical Priya Voice Test (2 min, human hardware):**
   - Open http://localhost:3000/workspace/projects/532a1b3d-999d-4713-98e0-da76424c1243/blueprint in Chrome.
   - Check audio consent, click the Microphone once, ask *"Summarize the CampusConnect requirements"*, then interrupt mid-sentence with *"Wait, focus on what is still missing"* on both speakers and headphones.
   - Confirm immediate playback stop, accurate transcript, and zero false echo loops.
2. **GitHub Security & Governance:**
   - Enable **branch protection** on both `develop` and `main` (require PR review + passing `Quality Gates` CI check). Currently both return `HTTP 404 (Branch not protected)`.
   - Dismiss **GitGuardian incident `45624573`** (`bfa136a`, `apps/web/tests/auth.test.ts:37`) as *"False positive / Test credential"* after inspection (`HEAD` already sanitized in `ec3818d`).
3. **Production Infrastructure & Deployment Config:**
   - Provision dedicated `precision-prod` Supabase & hosting projects (separate from `precision-dev`).
   - Add concrete `Dockerfile`, deployment manifests (`vercel.json` / `render.yaml` / Cloud Run config), reverse-proxy rate limiting for `/ai/*` & `/assistant/voice/*`, and Sentry/APM uptime alerting into `infra/`.
4. **Backups & Disaster Recovery:**
   - Verify `Precision-Daily-Local-Backup` completes its first `03:00 AM` run (`LastTaskResult = 0`).
   - Configure **off-host encrypted backup replication** (or enable **Supabase Pro PITR**), plus separate backups for **Storage bucket `precision-sources`** and **Auth/OAuth configuration**.
   - Execute at least one full `pg_restore` drill into an isolated scratch PostgreSQL instance (current script `-VerifyRestore` checks `pg_restore --list` TOC only).
5. **SMTP (If Automated Email Is Needed at Launch):**
   - Provide authorized `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, verified `SMTP_FROM_EMAIL`, and an approved test inbox, then verify real email delivery. Otherwise keep honest manual clarification tracking.
6. **PR #3 (`sanjay/ai-ml`) Reconciliation:**
   - Have Sanjay update `docs/ai/MODEL_CATALOG.md` from pre-Stage-4.5 candidates (`Sarvam Saaras v3`/`Bulbul v3`) to the live Sarvam v4 + Gemini fallback architecture before merging PR #3 into `develop`.
7. **Final Release Approval:**
   - After items 1–5 are satisfied, explicitly authorize opening & merging the release PR **`develop` → `main`**.
