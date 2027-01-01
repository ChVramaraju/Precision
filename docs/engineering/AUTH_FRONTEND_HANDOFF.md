# Precision Authentication — Frontend Handoff (`sanjeeth/frontend`)

- **Owner:** Sanjeeth (`sanjeeth/frontend`, PR #2)
- **Target location:** `apps/web/` (NOT modified on `ramaraju/backend` to preserve branch ownership)
- **Authentication authority:** **Supabase Auth** via official `@supabase/supabase-js` and `@supabase/ssr` (PKCE + secure SSR cookies).
- **Backend API contract:** [precision-api-v1.openapi.json](../../packages/contracts/openapi/precision-api-v1.openapi.json)

---

## 1. Packages to Install (inside `apps/web/`)

```powershell
cd apps/web
pnpm add @supabase/supabase-js @supabase/ssr
```

Do **not** install deprecated `@supabase/auth-helpers-nextjs`.

---

## 2. Environment Variables (`apps/web/.env.example`)

Only public variables belong in `apps/web/`:

```env
NEXT_PUBLIC_APP_NAME=Precision
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_SUPABASE_URL=
# Publishable/anon key only — NEVER place service_role key or Google Client Secret here.
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

---

## 3. Supabase Client Architecture

1. **Browser client** (`src/lib/supabase/client.ts`):
   - `createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)`.
   - Never persist tokens manually in `localStorage`; `@supabase/ssr` manages cookies consistently across client and server.
2. **Server client** (`src/lib/supabase/server.ts`):
   - `createServerClient(...)` wired to Next.js 16 `await cookies()` with `sameSite: options?.sameSite ?? "lax"` and `secure: process.env.NODE_ENV === "production"` — do **not** force `httpOnly: true` when using `@supabase/ssr`'s `createBrowserClient`, because the browser client must read the session cookie to supply `Authorization: Bearer <access_token>` to FastAPI. (If strict `HttpOnly`-only cookies are ever required, migrate browser auth calls behind a Next.js Backend-for-Frontend route-handler proxy.)
   - Always validate identity server-side using `await supabase.auth.getUser()` (never trust `getSession()` alone inside server guards!).
3. **Middleware / Proxy session refresh** (`src/proxy.ts` or `src/middleware.ts` matching Next.js 16 convention):
   - Refresh expiring Supabase session cookies transparently.
   - Protect `/workspace/**`: redirect unauthenticated visitors to `/login?next=<encoded_path>` (sanitized with `sanitizeReturnPath`).
   - Redirect authenticated users away from `/login` and `/signup` to sanitized `next` or `/workspace`.

---

## 4. Required Authentication Flows

Replace the custom-backend fetch calls inside `src/features/auth/auth-service.ts` with official Supabase Auth SDK operations:

| Flow | Supabase SDK Call | Notes |
|---|---|---|
| **Continue with Google** | `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: \`${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}\`, scopes: "openid email profile" } })` | Official PKCE flow; Google account chooser opens. Handle user cancellation (`error=access_denied`) safely. Never request Gmail/Drive/Contacts scopes. |
| **OAuth & email callback** | New route handler `src/app/auth/callback/route.ts` | Reads `code`, validates `next` via `sanitizeReturnPath`, runs `supabase.auth.exchangeCodeForSession(code)`, clears error leakage, redirects to safe destination or `/login?error=oauth_error`. |
| **Email/password sign up** | `supabase.auth.signUp({ email, password, options: { data: { full_name }, emailRedirectTo: \`${origin}/auth/callback?next=/verify-email\` } })` | Show verification-required UI; handle existing-email safely without account enumeration. |
| **Email/password login** | `supabase.auth.signInWithPassword({ email, password })` | Only redirect after `data.session` and `supabase.auth.getUser()` succeed. |
| **Resend verification** | `supabase.auth.resend({ type: "signup", email })` | Keep cooldown / rate-limit UI feedback. |
| **Forgot password** | `supabase.auth.resetPasswordForEmail(email, { redirectTo: \`${origin}/auth/callback?next=/reset-password\` })` | Generic confirmation message (prevents email enumeration). |
| **Reset password** | `supabase.auth.updateUser({ password })` | Only enabled after valid recovery session established via `/auth/callback`. |
| **Logout** | Call `POST ${API_BASE}/auth/logout` (audit) then `await supabase.auth.signOut()` | Redirect to `/login`; clear React Query caches & Zustand workspace state. |

> **Never** display authenticated success before Supabase returns a verified session, and **never** silently link Google to an existing email/password account solely because email strings match.

---

## 5. FastAPI Backend Calls

For protected Precision API calls (`/api/v1/auth/me`, `/api/v1/auth/session`, `/api/v1/auth/profile`, `/api/v1/auth/permissions`, `/api/v1/auth/logout`):
- Obtain current access token from Supabase SSR/browser session (`session.access_token`) in memory for the request only (never copy into `localStorage` or URL query strings or console logs).
- Send header `Authorization: Bearer <access_token>`.
- Handle `401` by attempting one session refresh or redirecting to `/login?error=session_expired`.
- Handle `501 INTEGRATION_NOT_CONFIGURED` cleanly (show honest "backend persistence pending" notice rather than fake saved profiles).

---

## 6. Required Frontend Tests (`apps/web/tests/`)

1. Login form submits `signInWithPassword` and renders invalid-credential errors safely.
2. Registration form validates password confirmation/strength and invokes `signUp`.
3. Continue with Google button invokes `signInWithOAuth({ provider: "google", ... })` with minimal scopes (`openid email profile`).
4. `/auth/callback` exchanges PKCE code, rejects `//evil.example` open redirects, and handles `access_denied` cancellation cleanly.
5. Protected `/workspace` route redirects unauthenticated users to `/login`.
6. Session expiration (`401` from FastAPI) triggers safe sign-out/re-auth prompt.
7. Logout clears session and redirects to `/login`.
8. Mobile `390×844` auth screens remain responsive with zero overflow.
