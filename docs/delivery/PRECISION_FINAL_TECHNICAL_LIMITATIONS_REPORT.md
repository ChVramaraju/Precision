# Precision — Final Technical Limitations Report

**Product:** Precision (*From Complexity to Clarity.*)
**Date:** 2027-01-01
**Branch:** `sanjeeth/frontend` (uncommitted work preserved; zero Git mutations performed)

---

## 1. Summary Table

| Item | Previous Status | Current Status | Risk | Owner Action Required |
|---|---|---|---|---|
| **Sarvam STT HTTP 400** | `BLOCKED` / broken | **`LIVE-VERIFIED` (FIXED)** | Low | Perform 2-minute real mic/speaker acoustic check in Chrome |
| **`pnpm` advisory `GHSA-jg5c-8mvg-5wph`** | Moderate advisory on `pnpm@12.4.2` | **`FIXED` (`pnpm@12.31.0`)** | None | Keep global `pnpm` >= `12.31.0` across dev machines & CI |
| **PostgreSQL backup & recovery** | Local dump only | **`PARTIALLY IMPLEMENTED` (local verified)** | Medium | Enable off-host encrypted storage or Supabase Pro PITR + separate Auth/Storage backups |
| **SMTP email delivery** | `BLOCKED` | **`BLOCKED`** | Medium | Provide SMTP host, credentials, verified sender domain, and approved test inbox |
| **Streaming partial STT transcripts** | Not implemented | **`NOT IMPLEMENTED` (by design)** | Low | Optional P2 upgrade to Sarvam Realtime WS if sub-second interim words are desired |
| **Physical mic + speaker barge-in** | Not tested acoustically | **`NOT TESTED` (hardware required)** | Low | Verify echo cancellation & barge-in threshold on target mic/speaker hardware |
| **`ScriptProcessorNode` deprecation** | Present in new voice engine | **Known technical debt** | Low | Optional P2 migration to `AudioWorkletNode` |
| **Minor live UI polish items** | Newly discovered in Chrome demo | **Documented (non-blocking)** | Low | See §5 below |

---

## 2. `pnpm` Security Advisory (`GHSA-jg5c-8mvg-5wph`) — RESOLVED

- **Previous state:** Global `pnpm` was `12.4.2`; `apps/web/package.json` pinned `"packageManager": "pnpm@12.4.2"`.
- **Remediation performed:**
  - Updated `apps/web/package.json` to `"packageManager": "pnpm@12.31.0"`.
  - Upgraded global toolchain via `npm install -g pnpm@12.31.0` (verified `pnpm --version` → **`12.31.0`**).
  - Re-ran `pnpm audit --prod --audit-level=moderate` → **`No known vulnerabilities found`** (`PNPM_AUDIT_AFTER_EXIT=0`).
  - Verified lockfile supply-chain check (`✓ Lockfile passes supply-chain policies`) and complete frontend suite (`prettier`, `eslint`, `tsc`, `vitest 33/33`, `next build` exit `0`).
  - *(Note: npm printed one harmless `EPERM` cleanup warning on the old `.pnpm-n0BR4Ruv` temp folder because the prior exe handle was briefly held; `12.31.0` installed cleanly.)*

---

## 3. Backup & Recovery — LOCAL `VERIFIED`, OFF-HOST PENDING OWNER

- **Scheduled task:** `Precision-Daily-Local-Backup` exists and is **`Ready`**.
  - Action: `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Cheku\Projects\Precision-worktrees\sanjeeth-frontend\scripts\backup_postgres.ps1" -KeepDays 7 -VerifyRestore`
  - Schedule: daily at `03:00 AM` (next run: `02-01-2027 03:00:30`).
- **Existing local archive verified:**
  - Archive: `C:\Users\Cheku\.precision_backups\precision_public_20270101T105244Z.dump` (**`245,670` bytes**)
  - Manifest: `precision_public_20270101T105244Z.dump.sha256.json` (`created_utc: 20270101T105244Z`, `schema: public`)
  - Fresh SHA-256 verification: **`BACKUP_SHA256_MATCH=True`**
  - Fresh archive TOC check (`pg_restore --list`): **`PG_RESTORE_LIST_EXIT=0`, `tables=33`, `policies=112`** *(Note: `-VerifyRestore` in `scripts/backup_postgres.ps1` validates the archive table of contents via `pg_restore --list`; it does **not** execute a full isolated `pg_restore` into a temporary PostgreSQL instance.)*
  - Manifest caveat (verbatim): *"Logical DB dump only; Storage objects (`precision-sources`) and Auth config require separate backup."*
- **What remains required from the owner (zero paid changes made):**
  1. Confirm the scheduled `03:00 AM` task runs and succeeds at least once (`LastTaskResult = 0`). Currently `LastRunTime` is unset (`267011` = never executed yet since registration).
  2. Configure **off-host encrypted backup replication** (local disk backups do not protect against workstation loss or ransomware).
  3. Enable **Supabase Pro PITR** if continuous point-in-time recovery is desired for production.
  4. Back up **Supabase Storage bucket `precision-sources`** objects and export **Supabase Auth / OAuth settings** separately.

---

## 4. SMTP Email Delivery — HONESTLY `BLOCKED`

Checked `apps/api/.env` (boolean presence only; zero secrets read or printed):
- `SMTP_HOST set=False`
- `SMTP_USERNAME set=False`
- `SMTP_PASSWORD set=False`
- `SMTP_FROM_EMAIL set=False`
- `SMTP_ENABLED set=False`

**Status:** **`BLOCKED`** — no fake emails sent, no unauthorized accounts used, no paid provider created. Clarification questions display `"Mark Sent (manual)"` honestly and never claim automated email delivery occurred.

**Minimum owner action to unblock:** Configure an authorized transactional SMTP provider (verified sender domain, host, port, TLS mode, credentials in `apps/api/.env`, and one approved test recipient inbox) so real delivery can be live-verified.

---

## 5. Voice & Real-Time Streaming Limitations

1. **Final transcript after pause (not word-by-word interim streaming):** Current STT uses Sarvam REST `saaras:v4`, returning the recognized transcript after ~1.15 s of silence. UI discloses *"REST transcript after pause"* explicitly. Optional P2 upgrade: Sarvam Realtime WebSocket (`wss://api.sarvam.ai/speech-to-text-realtime/ws`).
2. **Physical microphone / speaker hardware loop:** Automated tools cannot supply acoustic room echo. Owner should verify live barge-in on their physical mic/speaker setup (headphones recommended if speakers are loud).
3. **Web Audio `ScriptProcessorNode`:** Formally deprecated in spec (universally functional in Chrome/Edge/Safari/Firefox). Optional P2 migration: `AudioWorkletNode`.

---

## 6. Minor Non-Blocking Live UI Observations

1. Sidebar `"Active project context"` `<select>` lists `"Phase 2 Live Test"` twice (likely two backend records where one is older/archived relative to the `Total Projects: 1` metric).
2. Stage 3 Gemini fallback clarification chips included stale example years (`Q3 2024`, `Q4 2024`).
3. Brief Builder displays `GENERATED_SAMPLE` label before manual edit even for live AI sections.
4. Preview Studio JSON editor retained default `Overview Screen` / `/overview` metadata when only the title input was edited in Chrome.
5. Blueprint traceability table `Linked Architecture` column renders `—` when AI architecture nodes don't yet link requirement UUIDs (no manual snapshot button on `/blueprint`).
6. DevTools `[issue]` noted `13` workspace form fields without `id`/`name` attributes across pages (all 3 Priya controls are already fixed).
