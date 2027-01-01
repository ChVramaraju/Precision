import { publicEnv } from "@/lib/env";

/**
 * FastAPI backend application authorization endpoints (Supabase Auth is the identity authority).
 * Kept aligned with packages/contracts/openapi/precision-api-v1.openapi.json.
 */
export const AUTH_BACKEND_ENDPOINTS = {
  status: "/auth/status",
  me: "/auth/me",
  session: "/auth/session",
  profile: "/auth/profile",
  permissions: "/auth/permissions",
  logout: "/auth/logout",
} as const;

export const AUTH_DEFAULT_REDIRECT = "/workspace";

/** Minimal Google OIDC scopes requested through Supabase Auth (never Gmail/Drive/Contacts). */
export const AUTH_MINIMAL_GOOGLE_SCOPES = "openid email profile" as const;

export const AUTH_REQUIRED_ENV_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_API_BASE_URL",
] as const;

export interface AuthIntegrationStatus {
  /** True only when both public Supabase URL and publishable/anon key are configured. */
  isBackendConfigured: boolean;
  /** True when Supabase Auth is configured (Google provider itself must also be enabled in Supabase). */
  isGoogleOAuthConfigured: boolean;
  apiBaseUrl: string;
  modeLabel: "Supabase Auth pending configuration" | "Supabase Auth configured";
}

/**
 * Checks public runtime config only — never inspects or exposes server secrets.
 */
export function getAuthIntegrationStatus(): AuthIntegrationStatus {
  const hasSupabaseUrl = Boolean(publicEnv.NEXT_PUBLIC_SUPABASE_URL.trim());
  const hasSupabaseKey = Boolean(publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY.trim());
  const isConfigured = hasSupabaseUrl && hasSupabaseKey;

  return {
    isBackendConfigured: isConfigured,
    isGoogleOAuthConfigured: isConfigured,
    apiBaseUrl: publicEnv.NEXT_PUBLIC_API_BASE_URL.replace(/\/+$/, ""),
    modeLabel: isConfigured ? "Supabase Auth configured" : "Supabase Auth pending configuration",
  };
}

/**
 * Guards post-authentication redirects against open-redirect vulnerabilities.
 * Allows only same-origin relative paths starting with a single "/".
 */
export function sanitizeReturnPath(raw: string | null | undefined): string {
  if (!raw) return AUTH_DEFAULT_REDIRECT;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n\x00]/.test(trimmed)
  ) {
    return AUTH_DEFAULT_REDIRECT;
  }
  if (/^\/[a-z]+:/i.test(trimmed)) {
    return AUTH_DEFAULT_REDIRECT;
  }
  return trimmed;
}

/** Masks an email address for display on verification screens (e.g. "sa•••h@example.com"). */
export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return trimmed;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (local.length <= 2) return `${local[0] ?? "•"}•••@${domain}`;
  return `${local.slice(0, 2)}•••${local.slice(-1)}@${domain}`;
}
