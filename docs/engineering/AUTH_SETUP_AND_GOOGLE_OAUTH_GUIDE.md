# Precision — Supabase Auth & Google OAuth Setup Guide

This guide configures **Supabase Auth** as Precision's single authentication authority with **Google OAuth (PKCE)** and email/password authentication. **No credentials are invented or stored in this repository.**

---

## 1. Current Environment Status (Live Verified — Non-Secret Metadata Only)

- **Supabase project `Precision-dev` (verified Healthy/Active):**
  - Account / Org: `25211a0595@bvrit.ac.in` / `CHVRAMARAJU` (Free Plan; unrelated `setu-dev` & `navisure-platform` org untouched)
  - Project ref: `naqkcmraefhpnbkubual` (region `ap-south-1` Mumbai)
  - Project URL: `https://naqkcmraefhpnbkubual.supabase.co`
  - Exact Google OAuth Callback URI: `https://naqkcmraefhpnbkubual.supabase.co/auth/v1/callback`
  - JWT Signing Algorithm: **`ES256` (`ECC P-256` asymmetric)** — live JWKS endpoint verified (`HTTP 200`, `AsyncJwksCache` parsed `ECPublicKey`!)
  - Site URL & all 5 Redirect URLs (`http://localhost:3000/auth/callback*`, `/reset-password`): **Configured & saved**
  - Email provider, Signups, and `Confirm email`: **ON**
  - IPv4 Session Pooler DB endpoint (for Windows local/SQLAlchemy): `aws-0-ap-south-1.pooler.supabase.com:5432` (user `postgres.naqkcmraefhpnbkubual`, db `postgres`; password kept private)
- **Google Cloud project `precision-dev` (`precision-dev-519415`):**
  - Consent screen (`Precision`, External / Testing) & minimal non-sensitive scopes (`openid`, `userinfo.email`, `userinfo.profile`) **configured & saved** (zero billing, zero extra APIs, `setu-dev` untouched).
  - Web Application OAuth client **`Precision Supabase Auth`** configured with origin `http://localhost:3000` and redirect URI `https://naqkcmraefhpnbkubual.supabase.co/auth/v1/callback`, and Google provider enabled in Supabase `Precision-dev`.
- **Live verified vs remaining:**
  - Live Google OAuth PKCE login, session persistence on reload, FastAPI `GET /api/v1/auth/me` (`200`), sign out, and protected `/workspace` redirect are **live verified** locally.
  - Local untracked `apps/web/.env.local` has public Supabase keys; `apps/api/.env` still needs `DATABASE_URL` (and `TEST_DATABASE_URL` for `pytest -m postgres -v`) entered privately by the owner (never committed or pasted in chat).
  - Live email verification/recovery delivery requires Supabase SMTP verification.

---

## 2. Supabase Project Setup

1. Open your existing Supabase project (do **not** create a duplicate project).
2. Under **Project Settings → API** (or **API Keys**), copy:
   - **Project URL:** `https://<PROJECT_REF>.supabase.co`
   - **Publishable / anon key** (safe for frontend public config only)
3. Under **Project Settings → JWT Keys** (check your project's signing algorithm!):
   - If your project uses **asymmetric signing keys (ES256 or RS256)** — recommended:
     - Leave `SUPABASE_JWT_SECRET` empty in `apps/api/.env`.
     - Set `SUPABASE_JWT_ALGORITHMS=RS256,ES256`.
     - FastAPI automatically derives `SUPABASE_JWT_ISSUER=https://<PROJECT_REF>.supabase.co/auth/v1` and `SUPABASE_JWKS_URL=https://<PROJECT_REF>.supabase.co/auth/v1/.well-known/jwks.json`.
   - If your project still uses **legacy symmetric HS256**:
     - Set `SUPABASE_JWT_ALGORITHMS=HS256` and set `SUPABASE_JWT_SECRET` from **Project Settings → API → JWT Secret** (server-side only, never exposed to frontend or committed!).
4. Under **Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:3000` (update to production HTTPS origin at release)
   - **Redirect URLs (allowlist):**
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/auth/callback?next=/workspace`
     - `http://localhost:3000/auth/callback?next=/reset-password`
     - `http://localhost:3000/auth/callback?next=/verify-email`
     - Add exact staging/production `https://<DOMAIN>/auth/callback` entries when deployed (never wildcards like `https://*`).

---

## 3. Google Cloud Console Configuration

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and select or create your project.
2. Open **APIs & Services → OAuth consent screen** (or **Google Auth Platform**):
   - User Type: **External** (or Internal if Workspace-only).
   - App name: `Precision`.
   - Support email and developer contact email: your real emails.
   - Authorized domains: add `supabase.co` (and your production Precision domain when deployed).
   - Scopes: add **only** the minimal OIDC scopes:
     - `openid`
     - `.../auth/userinfo.email`
     - `.../auth/userinfo.profile`
     - Do **NOT** request Gmail, Drive, Contacts, or Calendar scopes.
   - While in *Testing* mode, add every Google account you plan to test under **Test users**.
3. Open **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - Name: `Precision Supabase Auth`.
   - **Authorized JavaScript origins:**
     - `http://localhost:3000` (plus production HTTPS origin later).
   - **Authorized redirect URIs:**
     - Copy the **exact callback URL** displayed inside your Supabase Dashboard under **Authentication → Providers → Google → Callback URL (for OAuth)** (typically formatted `https://<PROJECT_REF>.supabase.co/auth/v1/callback` — **always copy verbatim from Supabase, do not guess**).
4. Copy the generated **Client ID** and **Client Secret**.
5. In Supabase Dashboard → **Authentication → Providers → Google**:
   - Enable **Google**.
   - Paste **Client ID** and **Client Secret**.
   - Verify **Skip nonce checks** remains **off** unless explicitly required by a native SDK flow.
   - Save.

---

## 4. Local Environment Variables

### Backend (`apps/api/.env`, never commit!)
```env
APP_ENV=development
AUTH_LIVE_ENABLED=true
GOOGLE_OAUTH_ENABLED=true
SUPABASE_URL=https://<PROJECT_REF>.supabase.co
SUPABASE_JWT_AUDIENCE=authenticated
SUPABASE_JWT_ALGORITHMS=RS256,ES256
# Only set if your Supabase project uses legacy HS256:
SUPABASE_JWT_SECRET=
CORS_ORIGINS=http://localhost:3000
ALLOWED_REDIRECT_ORIGINS=http://localhost:3000
```

### Frontend (`apps/web/.env.local`, never commit!)
```env
NEXT_PUBLIC_APP_NAME=Precision
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<SUPABASE_PUBLISHABLE_OR_ANON_KEY>
```

---

## 5. Production Email Delivery (SMTP Plan)

Supabase's built-in email sender is strictly rate-limited and intended only for initial development/testing — **do not treat email verification or password recovery as production-ready until real SMTP delivery is verified.**

Recommended production setup under **Authentication → Email → SMTP Settings**:
- Provider: Resend (already listed in root `.env.example` as optional), Postmark, or SES.
- Configure verified sender domain with SPF, DKIM, and DMARC DNS records.
- Customize **Confirm signup** and **Reset password** templates to link through `/auth/callback?next=...`.
- Test actual inbox delivery, spam placement, link expiration, and single-use behavior.

---

## 6. Safe Account-Linking Rules

- Never enable silent linking of unrelated provider identities purely by matching email strings unless explicitly verified and approved by product security policy.
- Keep `user_id` mapped strictly to Supabase `auth.users.id`.
- On identity conflicts, prompt the user to sign in with their original provider and link inside an authenticated session (`supabase.auth.linkIdentity`).

---

## 7. Real-Browser End-to-End Verification Checklist

Run only after credentials, frontend integration (`AUTH_FRONTEND_HANDOFF.md`), and DB migrations (`AUTH_DATABASE_HANDOFF.md`) are configured:

1. Open `http://localhost:3000/login` in a fresh incognito window.
2. Click **Continue with Google** → verify official Google account chooser opens with minimal scopes (name, email, avatar only).
3. Cancel Google consent once → verify user returns cleanly to `/login` with friendly cancellation message and no session created.
4. Click **Continue with Google**, choose a real Google account, consent → verify redirect to `/auth/callback` → `/workspace`.
5. Confirm DevTools Network shows `GET /api/v1/auth/me` returning `200` with `provider: "google"` and matching `user_id` (and confirm no access/refresh tokens in `localStorage` or URL).
6. Refresh page → verify session persists via cookies.
7. Open a second browser profile with Account B → verify Account B cannot access Account A's workspace/permissions (`403 FORBIDDEN` + RLS returns 0 rows).
8. Register a new email/password account → verify real email delivery, click verification link, log in, test forgot/reset password flow.
9. Click Logout → verify `/api/v1/auth/logout` returns `200`, Supabase session cleared, and revisiting `/workspace` redirects to `/login`.
