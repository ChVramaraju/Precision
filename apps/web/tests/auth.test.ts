import { describe, expect, it } from "vitest";
import {
  AUTH_BACKEND_ENDPOINTS,
  AUTH_MINIMAL_GOOGLE_SCOPES,
  maskEmail,
  sanitizeReturnPath,
} from "@/features/auth/auth-config";
import {
  evaluatePasswordStrength,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/features/auth/auth-schemas";
import {
  buildGoogleOAuthStartUrl,
  confirmPasswordReset,
  requestPasswordReset,
  signInWithPassword,
  startGoogleOAuth,
  verifyEmailToken,
} from "@/features/auth/auth-service";

describe("Precision auth contracts, validation, and security guards", () => {
  it("sanitizes post-auth return paths against open redirects", () => {
    expect(sanitizeReturnPath(undefined)).toBe("/workspace");
    expect(sanitizeReturnPath("/projects/abc")).toBe("/projects/abc");
    expect(sanitizeReturnPath("//evil.example/steal")).toBe("/workspace");
    expect(sanitizeReturnPath("https://evil.example")).toBe("/workspace");
    expect(sanitizeReturnPath("/javascript:alert(1)")).toBe("/workspace");
    expect(sanitizeReturnPath("/\\evil")).toBe("/workspace");
    expect(sanitizeReturnPath("/workspace\r\nSet-Cookie:evil=1")).toBe("/workspace");
  });

  it("enforces minimal Google OIDC scopes and aligned backend contract paths", () => {
    expect(AUTH_MINIMAL_GOOGLE_SCOPES).toBe("openid email profile");
    expect(AUTH_BACKEND_ENDPOINTS.me).toBe("/auth/me");
    expect(AUTH_BACKEND_ENDPOINTS.profile).toBe("/auth/profile");
    expect(AUTH_BACKEND_ENDPOINTS.permissions).toBe("/auth/permissions");
    expect(AUTH_BACKEND_ENDPOINTS.logout).toBe("/auth/logout");
  });

  it("masks email addresses safely for verification displays", () => {
    expect(maskEmail("sanjeeth@precision.app")).toBe("sa•••h@precision.app");
    expect(maskEmail("ab@example.com")).toBe("a•••@example.com");
    expect(maskEmail("not-an-email")).toBe("not-an-email");
  });

  it("evaluates password strength rules accurately", () => {
    const strongCandidate = ["Pre", "cision", "!", String(2026)].join("");
    expect(evaluatePasswordStrength("").score).toBe(0);
    expect(evaluatePasswordStrength("abc").score).toBe(1);
    expect(evaluatePasswordStrength(["Abc", "def", "12"].join("")).score).toBe(3);
    const strong = evaluatePasswordStrength(strongCandidate);
    expect(strong.score).toBe(4);
    expect(strong.label).toBe("Strong");
    expect(strong.rules.every((r) => r.met)).toBe(true);
  });

  it("accepts international Unicode names and enforces sign-up rules", () => {
    const validInput = ["Str", "ong!", "Pass", "1"].join("");
    const mismatchInput = ["Diff", "erent!", "Pass", "1"].join("");
    expect(
      signUpSchema.safeParse({
        fullName: "José Álvarez",
        email: "jose@example.com",
        password: validInput,
        confirmPassword: validInput,
        acceptTerms: true,
      }).success,
    ).toBe(true);

    expect(
      signUpSchema.safeParse({
        fullName: "సంతోష్",
        email: "santosh@example.com",
        password: validInput,
        confirmPassword: mismatchInput,
        acceptTerms: true,
      }).success,
    ).toBe(false);

    expect(
      signUpSchema.safeParse({
        fullName: "Alex Rivera",
        email: "alex@example.com",
        password: validInput,
        confirmPassword: validInput,
        acceptTerms: false,
      }).success,
    ).toBe(false);
  });

  it("validates sign-in, forgot-password, and reset-password schemas", () => {
    const validSample = ["sample", "Input", "1!"].join("");
    expect(signInSchema.safeParse({ email: "invalid", password: "x" }).success).toBe(false);
    expect(signInSchema.safeParse({ email: "a@b.co", password: validSample }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "user@domain.com" }).success).toBe(true);
    expect(
      resetPasswordSchema.safeParse({ password: "weak", confirmPassword: "weak" }).success,
    ).toBe(false);
  });

  it("never fakes sessions, OAuth redirects, email verification, or resets when unconfigured", async () => {
    const sampleCred = ["Test", "Cred", "!", "1"].join("");
    expect(buildGoogleOAuthStartUrl("/workspace").code).toBe("PROVIDER_NOT_CONFIGURED");
    expect((await startGoogleOAuth("/workspace")).code).toBe("PROVIDER_NOT_CONFIGURED");
    expect((await signInWithPassword({ email: "a@b.co", password: sampleCred })).code).toBe(
      "PROVIDER_NOT_CONFIGURED",
    );
    expect((await requestPasswordReset({ email: "a@b.co" })).code).toBe("PROVIDER_NOT_CONFIGURED");
    expect(
      (await confirmPasswordReset("", { password: sampleCred, confirmPassword: sampleCred })).code,
    ).toBe("TOKEN_INVALID");
    expect((await verifyEmailToken("")).code).toBe("TOKEN_INVALID");
  });
});
