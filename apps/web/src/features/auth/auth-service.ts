import {
  AUTH_BACKEND_ENDPOINTS,
  AUTH_MINIMAL_GOOGLE_SCOPES,
  getAuthIntegrationStatus,
  sanitizeReturnPath,
} from "./auth-config";
import type {
  ForgotPasswordInput,
  ResetPasswordInput,
  SignInInput,
  SignUpInput,
} from "./auth-schemas";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type AuthErrorCode =
  | "PROVIDER_NOT_CONFIGURED"
  | "INVALID_CREDENTIALS"
  | "EMAIL_NOT_CONFIRMED"
  | "EMAIL_ALREADY_EXISTS"
  | "TOKEN_INVALID"
  | "TOKEN_EXPIRED"
  | "TOKEN_USED"
  | "RATE_LIMITED"
  | "OAUTH_CANCELLED"
  | "OAUTH_ERROR"
  | "NETWORK_ERROR"
  | "VALIDATION_ERROR"
  | "SESSION_EXPIRED"
  | "UNKNOWN_ERROR";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  provider: "password" | "google";
}

export interface WorkspaceMembership {
  workspace_id: string;
  workspace_name: string;
  workspace_slug: string;
  role: "OWNER" | "ADMIN" | "EDITOR" | "VIEWER";
}

export interface BackendMeResponse {
  user_id: string;
  email: string | null;
  email_verified: boolean;
  provider: string;
  aal: string | null;
  session_id: string | null;
  persistence_backed: boolean;
  workspaces: WorkspaceMembership[];
}

export interface BackendProfileResponse {
  user_id: string;
  email: string | null;
  email_verified: boolean;
  display_name: string;
  avatar_url: string | null;
  preferences: {
    theme: "system" | "dark" | "light";
    locale: string;
    email_notifications: boolean;
  };
  updated_at: string;
}

export interface AuthSessionResponse {
  user: AuthUser;
  redirectTo: string;
}

export interface AuthActionResult<T = void> {
  ok: boolean;
  code?: AuthErrorCode;
  message: string;
  data?: T;
}

const REQUEST_TIMEOUT_MS = 12_000;

/** Maps error codes to non-leaking, user-friendly messages. */
const SAFE_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  PROVIDER_NOT_CONFIGURED:
    "Supabase Auth is not configured in this environment yet. No session was created.",
  INVALID_CREDENTIALS: "Invalid email or password. Please check your details and try again.",
  EMAIL_NOT_CONFIRMED:
    "Please verify your email address before signing in. You can request a fresh link from the verification screen.",
  EMAIL_ALREADY_EXISTS:
    "If an account already exists with this email, try signing in or resetting your password.",
  TOKEN_INVALID: "This link is invalid or incomplete. Please request a fresh link.",
  TOKEN_EXPIRED: "This link has expired. Please request a fresh link to continue.",
  TOKEN_USED: "This link has already been used. Please sign in or request a new link.",
  RATE_LIMITED: "Too many attempts right now. Please wait a moment before trying again.",
  OAUTH_CANCELLED: "Google sign-in was cancelled. You can try again whenever you're ready.",
  OAUTH_ERROR: "Google sign-in could not be completed. Please try again or use email.",
  NETWORK_ERROR: "Unable to reach the authentication service. Check your connection and retry.",
  VALIDATION_ERROR: "Please review the highlighted fields and try again.",
  SESSION_EXPIRED: "Your session has expired. Please sign in again to continue.",
  UNKNOWN_ERROR: "Something went wrong while processing your request. Please try again.",
};

export function getSafeAuthErrorMessage(code: AuthErrorCode): string {
  return SAFE_ERROR_MESSAGES[code];
}

function mapSupabaseAuthError(message: string, status?: number): AuthErrorCode {
  const lower = message.toLowerCase();
  if (status === 429 || lower.includes("rate limit")) return "RATE_LIMITED";
  if (lower.includes("email not confirmed")) return "EMAIL_NOT_CONFIRMED";
  if (lower.includes("invalid login credentials")) return "INVALID_CREDENTIALS";
  if (lower.includes("already registered") || lower.includes("already exists")) {
    return "EMAIL_ALREADY_EXISTS";
  }
  if (lower.includes("expired")) return "TOKEN_EXPIRED";
  if (lower.includes("invalid") && lower.includes("token")) return "TOKEN_INVALID";
  if (lower.includes("access_denied") || lower.includes("cancel")) return "OAUTH_CANCELLED";
  if (lower.includes("network") || lower.includes("fetch")) return "NETWORK_ERROR";
  return "UNKNOWN_ERROR";
}

function getAppOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "http://localhost:3000";
}

function toAuthUser(user: {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
}): AuthUser {
  const providerRaw = String(user.app_metadata?.provider ?? "email").toLowerCase();
  const fullNameRaw =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    (typeof user.user_metadata?.name === "string" && user.user_metadata.name) ||
    (user.email ? user.email.split("@")[0] : "Precision User");

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: fullNameRaw ?? "Precision User",
    emailVerified: Boolean(user.email_confirmed_at),
    provider: providerRaw === "google" ? "google" : "password",
  };
}

export async function signInWithPassword(
  input: SignInInput,
  returnTo?: string | null,
): Promise<AuthActionResult<AuthSessionResponse>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: SAFE_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
    };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: input.email.trim().toLowerCase(),
      password: input.password,
    });
    if (error || !data.user || !data.session) {
      const code = error
        ? mapSupabaseAuthError(error.message, error.status)
        : "INVALID_CREDENTIALS";
      return { ok: false, code, message: SAFE_ERROR_MESSAGES[code] };
    }
    return {
      ok: true,
      message: "Signed in.",
      data: {
        user: toAuthUser(data.user),
        redirectTo: sanitizeReturnPath(returnTo),
      },
    };
  } catch {
    return { ok: false, code: "NETWORK_ERROR", message: SAFE_ERROR_MESSAGES.NETWORK_ERROR };
  }
}

export async function signUpWithPassword(
  input: SignUpInput,
): Promise<AuthActionResult<{ verificationRequired: boolean; email: string }>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: SAFE_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
    };
  }

  try {
    const email = input.email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        data: { full_name: input.fullName.trim() },
        emailRedirectTo: `${getAppOrigin()}/auth/callback?next=${encodeURIComponent("/workspace")}`,
      },
    });
    if (error) {
      const code = mapSupabaseAuthError(error.message, error.status);
      return { ok: false, code, message: SAFE_ERROR_MESSAGES[code] };
    }
    return {
      ok: true,
      message: "Account created. Please check your inbox to verify your email.",
      data: {
        verificationRequired: !data.session,
        email,
      },
    };
  } catch {
    return { ok: false, code: "NETWORK_ERROR", message: SAFE_ERROR_MESSAGES.NETWORK_ERROR };
  }
}

/**
 * Starts the official Google OAuth PKCE flow through Supabase Auth with minimal OIDC scopes.
 * Never requests Gmail, Drive, or Contacts permissions and never fakes OAuth success.
 */
export async function startGoogleOAuth(returnTo?: string | null): Promise<AuthActionResult<void>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message:
        "Supabase Auth is not configured in this environment yet. Google OAuth cannot start.",
    };
  }

  try {
    const safeNext = sanitizeReturnPath(returnTo);
    const redirectTo = `${getAppOrigin()}/auth/callback?next=${encodeURIComponent(safeNext)}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        scopes: AUTH_MINIMAL_GOOGLE_SCOPES,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (error) {
      const code = mapSupabaseAuthError(error.message, error.status);
      return { ok: false, code, message: SAFE_ERROR_MESSAGES[code] };
    }
    return { ok: true, message: "Redirecting to Google…" };
  } catch {
    return { ok: false, code: "OAUTH_ERROR", message: SAFE_ERROR_MESSAGES.OAUTH_ERROR };
  }
}

/** Synchronous configuration check retained for callers validating redirect target construction. */
export function buildGoogleOAuthStartUrl(
  returnTo?: string | null,
): AuthActionResult<{ url: string }> {
  const status = getAuthIntegrationStatus();
  if (!status.isGoogleOAuthConfigured) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message:
        "Supabase Auth is not configured in this environment yet. Google OAuth cannot start.",
    };
  }
  const safeNext = sanitizeReturnPath(returnTo);
  return {
    ok: true,
    message: "Ready to start Google OAuth via Supabase Auth.",
    data: { url: `${getAppOrigin()}/auth/callback?next=${encodeURIComponent(safeNext)}` },
  };
}

export async function requestPasswordReset(
  input: ForgotPasswordInput,
): Promise<AuthActionResult<void>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: SAFE_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
    };
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(input.email.trim().toLowerCase(), {
      redirectTo: `${getAppOrigin()}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
    });
    if (error && error.status === 429) {
      return { ok: false, code: "RATE_LIMITED", message: SAFE_ERROR_MESSAGES.RATE_LIMITED };
    }
    // Generic message prevents account enumeration.
    return {
      ok: true,
      message:
        "If an account exists for that email address, we've sent password reset instructions.",
    };
  } catch {
    return { ok: false, code: "NETWORK_ERROR", message: SAFE_ERROR_MESSAGES.NETWORK_ERROR };
  }
}

/** Updates the password inside an active Supabase recovery session (from /auth/callback). */
export async function updateRecoveredPassword(
  input: ResetPasswordInput,
): Promise<AuthActionResult<void>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: SAFE_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
    };
  }

  try {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      return { ok: false, code: "TOKEN_INVALID", message: SAFE_ERROR_MESSAGES.TOKEN_INVALID };
    }
    const { error } = await supabase.auth.updateUser({ password: input.password });
    if (error) {
      const code = mapSupabaseAuthError(error.message, error.status);
      return { ok: false, code, message: SAFE_ERROR_MESSAGES[code] };
    }
    return { ok: true, message: "Password updated successfully." };
  } catch {
    return { ok: false, code: "NETWORK_ERROR", message: SAFE_ERROR_MESSAGES.NETWORK_ERROR };
  }
}

export async function confirmPasswordReset(
  token: string,
  input: ResetPasswordInput,
): Promise<AuthActionResult<void>> {
  if (!token.trim()) {
    return { ok: false, code: "TOKEN_INVALID", message: SAFE_ERROR_MESSAGES.TOKEN_INVALID };
  }
  return updateRecoveredPassword(input);
}

export async function verifyEmailToken(token: string): Promise<AuthActionResult<void>> {
  if (!token.trim()) {
    return { ok: false, code: "TOKEN_INVALID", message: SAFE_ERROR_MESSAGES.TOKEN_INVALID };
  }
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: SAFE_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
    };
  }
  try {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: token.trim(),
      type: "email",
    });
    if (error) {
      const code = mapSupabaseAuthError(error.message, error.status);
      return { ok: false, code, message: SAFE_ERROR_MESSAGES[code] };
    }
    return { ok: true, message: "Email verified." };
  } catch {
    return { ok: false, code: "NETWORK_ERROR", message: SAFE_ERROR_MESSAGES.NETWORK_ERROR };
  }
}

export async function resendVerificationEmail(email: string): Promise<AuthActionResult<void>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: SAFE_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
    };
  }

  try {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: `${getAppOrigin()}/auth/callback?next=${encodeURIComponent("/workspace")}`,
      },
    });
    if (error && error.status === 429) {
      return { ok: false, code: "RATE_LIMITED", message: SAFE_ERROR_MESSAGES.RATE_LIMITED };
    }
    return {
      ok: true,
      message: "If this address is pending verification, a new link has been sent.",
    };
  } catch {
    return { ok: false, code: "NETWORK_ERROR", message: SAFE_ERROR_MESSAGES.NETWORK_ERROR };
  }
}

/**
 * Calls a protected FastAPI endpoint using the verified Supabase access token strictly in memory.
 * Never persists tokens to localStorage, query strings, or logs.
 */
export async function fetchBackendAuth<T>(
  endpoint: string,
  init: RequestInit & { bodyJson?: unknown } = {},
): Promise<AuthActionResult<T>> {
  const status = getAuthIntegrationStatus();
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !status.isBackendConfigured) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: SAFE_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
    };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    return { ok: false, code: "SESSION_EXPIRED", message: SAFE_ERROR_MESSAGES.SESSION_EXPIRED };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Bearer ${accessToken}`);
    if (init.bodyJson !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${status.apiBaseUrl}${endpoint}`, {
      ...init,
      headers,
      body: init.bodyJson !== undefined ? JSON.stringify(init.bodyJson) : undefined,
      signal: controller.signal,
    });

    if (response.status === 401) {
      return { ok: false, code: "SESSION_EXPIRED", message: SAFE_ERROR_MESSAGES.SESSION_EXPIRED };
    }
    if (response.status === 501) {
      return {
        ok: false,
        code: "PROVIDER_NOT_CONFIGURED",
        message: "This backend feature is awaiting database or provider configuration.",
      };
    }
    if (!response.ok) {
      return { ok: false, code: "UNKNOWN_ERROR", message: SAFE_ERROR_MESSAGES.UNKNOWN_ERROR };
    }

    const payload = (await response.json()) as T;
    return { ok: true, message: "OK", data: payload };
  } catch {
    return { ok: false, code: "NETWORK_ERROR", message: SAFE_ERROR_MESSAGES.NETWORK_ERROR };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;
  try {
    await fetchBackendAuth(AUTH_BACKEND_ENDPOINTS.logout, { method: "POST" });
  } catch {
    // Best-effort backend audit acknowledgement must never block actual Supabase signOut.
  }
  await supabase.auth.signOut();
}

export { toAuthUser };
