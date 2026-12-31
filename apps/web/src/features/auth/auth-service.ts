import { AUTH_ENDPOINTS, getAuthIntegrationStatus, sanitizeReturnPath } from "./auth-config";
import type {
  ForgotPasswordInput,
  ResetPasswordInput,
  SignInInput,
  SignUpInput,
} from "./auth-schemas";

export type AuthErrorCode =
  | "PROVIDER_NOT_CONFIGURED"
  | "INVALID_CREDENTIALS"
  | "EMAIL_ALREADY_EXISTS"
  | "TOKEN_INVALID"
  | "TOKEN_EXPIRED"
  | "TOKEN_USED"
  | "RATE_LIMITED"
  | "OAUTH_CANCELLED"
  | "OAUTH_ERROR"
  | "NETWORK_ERROR"
  | "VALIDATION_ERROR"
  | "UNKNOWN_ERROR";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  provider: "password" | "google";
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

/** Maps backend error codes to non-leaking, user-friendly messages. */
const SAFE_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  PROVIDER_NOT_CONFIGURED:
    "Live authentication backend is not connected in this environment yet. No session was created.",
  INVALID_CREDENTIALS: "Invalid email or password. Please check your details and try again.",
  EMAIL_ALREADY_EXISTS:
    "An account with this email may already exist. Try signing in or resetting your password.",
  TOKEN_INVALID: "This link is invalid or incomplete. Please request a fresh link.",
  TOKEN_EXPIRED: "This link has expired. Please request a fresh link to continue.",
  TOKEN_USED: "This link has already been used. Please sign in or request a new link.",
  RATE_LIMITED: "Too many attempts right now. Please wait a moment before trying again.",
  OAUTH_CANCELLED: "Google sign-in was cancelled. You can try again whenever you're ready.",
  OAUTH_ERROR: "Google sign-in could not be completed. Please try again or use email.",
  NETWORK_ERROR: "Unable to reach the authentication service. Check your connection and retry.",
  VALIDATION_ERROR: "Please review the highlighted fields and try again.",
  UNKNOWN_ERROR: "Something went wrong while processing your request. Please try again.",
};

export function getSafeAuthErrorMessage(code: AuthErrorCode): string {
  return SAFE_ERROR_MESSAGES[code];
}

function normalizeServerErrorCode(raw: unknown, status: number): AuthErrorCode {
  if (status === 429) return "RATE_LIMITED";
  if (status === 401) return "INVALID_CREDENTIALS";
  if (status === 409) return "EMAIL_ALREADY_EXISTS";
  if (status === 422 || status === 400) return "VALIDATION_ERROR";
  if (typeof raw === "string" && raw in SAFE_ERROR_MESSAGES) {
    return raw as AuthErrorCode;
  }
  return "UNKNOWN_ERROR";
}

function readCsrfCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)precision_csrf=([^;]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

async function authFetch<T>(
  endpoint: string,
  init: RequestInit & { bodyJson?: unknown } = {},
): Promise<AuthActionResult<T>> {
  const status = getAuthIntegrationStatus();
  if (!status.isBackendConfigured) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: SAFE_ERROR_MESSAGES.PROVIDER_NOT_CONFIGURED,
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const csrf = readCsrfCookie();
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    if (init.bodyJson !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (csrf && init.method && init.method !== "GET") {
      headers.set("X-CSRF-Token", csrf);
    }

    const response = await fetch(`${status.apiBaseUrl}${endpoint}`, {
      ...init,
      headers,
      // Enforce HTTP-only cookie sessions — never persist OAuth/JWT tokens in localStorage.
      credentials: "include",
      body: init.bodyJson !== undefined ? JSON.stringify(init.bodyJson) : undefined,
      signal: controller.signal,
    });

    const payload = (await response.json().catch(() => null)) as {
      code?: string;
      data?: T;
    } | null;

    if (!response.ok) {
      const code = normalizeServerErrorCode(payload?.code, response.status);
      return { ok: false, code, message: SAFE_ERROR_MESSAGES[code] };
    }

    return {
      ok: true,
      message: "Request completed.",
      data: payload?.data,
    };
  } catch {
    return {
      ok: false,
      code: "NETWORK_ERROR",
      message: SAFE_ERROR_MESSAGES.NETWORK_ERROR,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function signInWithPassword(
  input: SignInInput,
  returnTo?: string | null,
): Promise<AuthActionResult<AuthSessionResponse>> {
  return authFetch<AuthSessionResponse>(AUTH_ENDPOINTS.signIn, {
    method: "POST",
    bodyJson: {
      email: input.email.trim().toLowerCase(),
      password: input.password,
      redirect_to: sanitizeReturnPath(returnTo),
    },
  });
}

export async function signUpWithPassword(
  input: SignUpInput,
): Promise<AuthActionResult<{ verificationRequired: boolean; email: string }>> {
  return authFetch<{ verificationRequired: boolean; email: string }>(AUTH_ENDPOINTS.signUp, {
    method: "POST",
    bodyJson: {
      full_name: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password,
      accepted_terms: input.acceptTerms,
    },
  });
}

/**
 * Initiates a genuine backend-driven Google OAuth flow with PKCE & state cookie validation.
 * Never simulates OAuth success or writes tokens into browser storage.
 */
export function buildGoogleOAuthStartUrl(
  returnTo?: string | null,
): AuthActionResult<{ url: string }> {
  const status = getAuthIntegrationStatus();
  if (!status.isGoogleOAuthConfigured) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message:
        "Google OAuth credentials and backend callback endpoints are not configured in this environment yet.",
    };
  }
  const safeRedirect = sanitizeReturnPath(returnTo);
  const url = `${status.apiBaseUrl}${AUTH_ENDPOINTS.googleOAuthStart}?redirect_to=${encodeURIComponent(safeRedirect)}`;
  return { ok: true, message: "Redirecting to Google…", data: { url } };
}

export async function requestPasswordReset(
  input: ForgotPasswordInput,
): Promise<AuthActionResult<void>> {
  const result = await authFetch<void>(AUTH_ENDPOINTS.forgotPassword, {
    method: "POST",
    bodyJson: { email: input.email.trim().toLowerCase() },
  });
  if (result.ok) {
    return {
      ok: true,
      message:
        "If an account exists for that email address, we've sent password reset instructions.",
    };
  }
  return result;
}

export async function confirmPasswordReset(
  token: string,
  input: ResetPasswordInput,
): Promise<AuthActionResult<void>> {
  if (!token.trim()) {
    return {
      ok: false,
      code: "TOKEN_INVALID",
      message: SAFE_ERROR_MESSAGES.TOKEN_INVALID,
    };
  }
  return authFetch<void>(AUTH_ENDPOINTS.resetPassword, {
    method: "POST",
    bodyJson: { token: token.trim(), password: input.password },
  });
}

export async function verifyEmailToken(token: string): Promise<AuthActionResult<void>> {
  if (!token.trim()) {
    return {
      ok: false,
      code: "TOKEN_INVALID",
      message: SAFE_ERROR_MESSAGES.TOKEN_INVALID,
    };
  }
  return authFetch<void>(AUTH_ENDPOINTS.verifyEmail, {
    method: "POST",
    bodyJson: { token: token.trim() },
  });
}

export async function resendVerificationEmail(email: string): Promise<AuthActionResult<void>> {
  return authFetch<void>(AUTH_ENDPOINTS.resendVerification, {
    method: "POST",
    bodyJson: { email: email.trim().toLowerCase() },
  });
}
