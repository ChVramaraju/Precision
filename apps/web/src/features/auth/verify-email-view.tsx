"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Mail, MailCheck, RefreshCw } from "lucide-react";
import { maskEmail } from "./auth-config";
import { getSafeAuthErrorMessage, resendVerificationEmail, verifyEmailToken } from "./auth-service";
import { AuthField, AuthStatusBanner } from "./auth-primitives";

type VerificationState = "pending" | "verifying" | "verified" | "expired" | "invalid";

const RESEND_COOLDOWN_SECONDS = 60;

export function VerifyEmailView() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email")?.trim() ?? "";
  const token = searchParams.get("token")?.trim() ?? "";
  const statusParam = searchParams.get("status");

  const [email, setEmail] = useState(initialEmail);
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailDraft, setEmailDraft] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);

  const [state, setState] = useState<VerificationState>(() => {
    if (statusParam === "expired") return "expired";
    if (statusParam === "invalid") return "invalid";
    if (token) return "verifying";
    return "pending";
  });

  const [banner, setBanner] = useState<{
    tone: "info" | "warning" | "error" | "success";
    title: string;
    detail: string;
  } | null>(() => {
    if (statusParam === "expired") {
      return {
        tone: "warning",
        title: "Verification link expired",
        detail: getSafeAuthErrorMessage("TOKEN_EXPIRED"),
      };
    }
    if (statusParam === "invalid") {
      return {
        tone: "error",
        title: "Invalid verification link",
        detail: getSafeAuthErrorMessage("TOKEN_INVALID"),
      };
    }
    return null;
  });

  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Verify token only against real backend (never falsely mark verified client-side!)
  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyEmailToken(token).then((result) => {
      if (!active) return;
      if (result.ok) {
        setState("verified");
        setBanner({
          tone: "success",
          title: "Email verified",
          detail: "Your email address is confirmed. You can now sign in to Precision.",
        });
      } else if (result.code === "TOKEN_EXPIRED") {
        setState("expired");
        setBanner({
          tone: "warning",
          title: "Verification link expired",
          detail: result.message,
        });
      } else if (result.code === "PROVIDER_NOT_CONFIGURED") {
        setState("pending");
        setBanner({
          tone: "info",
          title: "Verification backend pending",
          detail:
            "Email verification endpoints are not connected in this environment yet. This account remains unverified.",
        });
      } else {
        setState("invalid");
        setBanner({
          tone: "error",
          title: "Verification failed",
          detail: result.message,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [token]);

  // Countdown timer for resend cooldown
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const handleResend = async () => {
    const targetEmail = email.trim();
    if (!targetEmail) {
      setEditingEmail(true);
      setEmailError("Enter your email address to request a verification link.");
      return;
    }

    setResending(true);
    setBanner(null);
    const result = await resendVerificationEmail(targetEmail);
    setResending(false);

    if (result.ok) {
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setBanner({
        tone: "success",
        title: "Verification email requested",
        detail: `If ${maskEmail(targetEmail)} is pending verification, a new link is on the way.`,
      });
      return;
    }

    if (result.code === "PROVIDER_NOT_CONFIGURED") {
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setBanner({
        tone: "info",
        title: "Verification delivery pending",
        detail:
          "Transactional email delivery is not configured in this environment yet. No email was sent and your address was not marked verified.",
      });
      return;
    }

    setBanner({
      tone: "error",
      title: "Unable to resend verification email",
      detail: result.message,
    });
  };

  const handleSaveEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = emailDraft.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) {
      setEmailError("Enter an email address in the format you@example.com.");
      return;
    }
    setEmailError(undefined);
    setEmail(candidate);
    setEditingEmail(false);
    setBanner({
      tone: "info",
      title: "Email display updated",
      detail:
        "Changing the email here updates this screen only until backend account updates are connected.",
    });
  };

  const statusPillMap: Record<VerificationState, { label: string; className: string }> = {
    pending: {
      label: "Verification pending",
      className:
        "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]",
    },
    verifying: {
      label: "Checking link…",
      className:
        "border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] text-[var(--status-proposed-fg)]",
    },
    verified: {
      label: "Email verified",
      className:
        "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]",
    },
    expired: {
      label: "Link expired",
      className:
        "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]",
    },
    invalid: {
      label: "Link invalid",
      className:
        "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]",
    },
  };

  const pill = statusPillMap[state];

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center space-y-2.5 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] text-[var(--accent)]">
          <MailCheck className="size-5" aria-hidden="true" />
        </span>

        <span
          className={`inline-flex items-center rounded-full border px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] ${pill.className}`}
        >
          {pill.label}
        </span>

        <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-[var(--fg)]">
          Verify Your <span className="italic text-[var(--accent)]">Email Address</span>
        </h1>
        <p className="max-w-sm text-xs leading-relaxed text-[var(--fg-secondary)] sm:text-sm">
          One quick step before you begin building with Precision.
        </p>
      </div>

      {banner ? (
        <AuthStatusBanner tone={banner.tone} title={banner.title}>
          <p>{banner.detail}</p>
        </AuthStatusBanner>
      ) : null}

      {email && !editingEmail ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] px-4 py-3 text-xs">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--fg-muted)]">
              Destination address
            </p>
            <p className="truncate font-mono text-sm font-medium text-[var(--fg)]">
              {maskEmail(email)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEmailDraft(email);
              setEditingEmail(true);
            }}
            className="shrink-0 font-medium text-[var(--accent)] underline-offset-4 hover:underline"
          >
            Change email
          </button>
        </div>
      ) : null}

      {editingEmail || (!email && state !== "verified") ? (
        <form onSubmit={handleSaveEmail} noValidate className="space-y-3">
          <AuthField
            id="verify-email-input"
            label="Email address"
            type="email"
            autoComplete="username"
            spellCheck={false}
            placeholder="you@company.com"
            value={emailDraft}
            onChange={(e) => setEmailDraft(e.target.value)}
            error={emailError}
            icon={<Mail className="size-4" />}
          />
          <button
            type="submit"
            className="flex min-h-10 w-full items-center justify-center rounded-full border border-[var(--auth-google-border)] bg-[var(--auth-google-bg)] px-5 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--auth-google-hover)]"
          >
            Update Email Address
          </button>
        </form>
      ) : null}

      {state !== "verified" ? (
        <button
          type="button"
          onClick={handleResend}
          disabled={resending || cooldown > 0 || state === "verifying"}
          className="auth-primary-button flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-65"
        >
          {resending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Requesting New Link…</span>
            </>
          ) : (
            <>
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>
                {cooldown > 0
                  ? `Resend Verification Email (${cooldown}s)`
                  : "Resend Verification Email"}
              </span>
            </>
          )}
        </button>
      ) : (
        <Link
          href="/login"
          className="auth-primary-button flex min-h-11 w-full items-center justify-center rounded-full px-6 text-sm font-semibold transition-all hover:brightness-105"
        >
          Continue to Sign In
        </Link>
      )}

      <div className="pt-1 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </div>
  );
}
