import { publicEnv } from "@/lib/env";

/**
 * Planned backend authentication API routes owned by `apps/api`.
 * Kept in one contract map so frontend requests and future backend OpenAPI stay aligned.
 */
export const AUTH_ENDPOINTS = {
  signIn: "/auth/login",
  signUp: "/auth/signup",
  signOut: "/auth/logout",
  session: "/auth/session",
  forgotPassword: "/auth/forgot-password",
  resetPassword: "/auth/reset-password",
  verifyEmail: "/auth/verify-email",
  resendVerification: "/auth/resend-verification",
  googleOAuthStart: "/auth/oauth/google/start",
  googleOAuthCallback: "/auth/oauth/google/callback",
} as const;

export const AUTH_DEFAULT_REDIRECT = "/workspace";

export const AUTH_REQUIRED_ENV_VARS = [
  "NEXT_PUBLIC_API_BASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "GOOGLE_OAUTH_CLIENT_ID (backend only)",
  "GOOGLE_OAUTH_CLIENT_SECRET (backend only)",
] as const;

export interface AuthIntegrationStatus {
  /** True only when live backend auth endpoints are explicitly enabled via public config. */
  isBackendConfigured: boolean;
  /** True only when a Supabase/OAuth provider origin is also configured for Google OAuth. */
  isGoogleOAuthConfigured: boolean;
  apiBaseUrl: string;
  modeLabel: "Backend integration pending" | "Live authentication configured";
}

/**
 * Checks public runtime config only — never inspects or exposes server secrets.
 * Because `apps/api` and OAuth credentials are not connected in this milestone,
 * this intentionally returns `false` unless explicitly configured.
 */
export function getAuthIntegrationStatus(): AuthIntegrationStatus {
  const hasExplicitLiveFlag = process.env.NEXT_PUBLIC_AUTH_LIVE === "true";
  const hasSupabaseUrl = Boolean(publicEnv.NEXT_PUBLIC_SUPABASE_URL);
  const hasSupabaseKey = Boolean(publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const isBackendConfigured = hasExplicitLiveFlag;
  const isGoogleOAuthConfigured = hasExplicitLiveFlag && hasSupabaseUrl && hasSupabaseKey;

  return {
    isBackendConfigured,
    isGoogleOAuthConfigured,
    apiBaseUrl: publicEnv.NEXT_PUBLIC_API_BASE_URL.replace(/\/+$/, ""),
    modeLabel: isBackendConfigured
      ? "Live authentication configured"
      : "Backend integration pending",
  };
}

/**
 * Guards post-authentication redirects against open-redirect vulnerabilities.
 * Allows only same-origin relative paths starting with a single "/".
 */
export function sanitizeReturnPath(raw: string | null | undefined): string {
  if (!raw) return AUTH_DEFAULT_REDIRECT;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return AUTH_DEFAULT_REDIRECT;
  }
  if (/^\/[a-z]+:/i.test(trimmed)) {
    return AUTH_DEFAULT_REDIRECT;
  }
  return trimmed;
}

/** Masks an email address for display on verification screens (e.g. "sa•••@example.com"). */
export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return trimmed;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (local.length <= 2) return `${local[0] ?? "•"}•••@${domain}`;
  return `${local.slice(0, 2)}•••${local.slice(-1)}@${domain}`;
}
