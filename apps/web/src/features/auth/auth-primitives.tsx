"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { evaluatePasswordStrength } from "./auth-schemas";

/** Official 4-color Google "G" mark following Google Identity Services branding guidelines. */
export function GoogleGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-[18px] shrink-0", className)} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

interface GoogleAuthButtonProps {
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}

export function GoogleAuthButton({
  onClick,
  loading = false,
  disabled = false,
  label = "Continue with Google",
}: GoogleAuthButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(
        "flex min-h-11 w-full items-center justify-center gap-3 rounded-full border border-[var(--auth-google-border)] bg-[var(--auth-google-bg)] px-5 text-sm font-medium text-[var(--fg)] transition-all",
        "hover:bg-[var(--auth-google-hover)] hover:border-[var(--auth-input-border-hover)]",
        "disabled:cursor-not-allowed disabled:opacity-65",
      )}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
      ) : (
        <GoogleGlyph />
      )}
      <span>{loading ? "Connecting to Google…" : label}</span>
    </button>
  );
}

export function AuthDivider() {
  return (
    <div className="relative flex items-center gap-3 py-1" aria-hidden="true">
      <span className="h-px flex-1 bg-[var(--auth-divider)]" />
      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--fg-muted)]">
        or
      </span>
      <span className="h-px flex-1 bg-[var(--auth-divider)]" />
    </div>
  );
}

interface AuthTabsProps {
  active: "login" | "signup";
}

/** Route-backed mode switcher so Sign In and Create Account remain bookmarkable URLs. */
export function AuthTabs({ active }: AuthTabsProps) {
  return (
    <nav
      aria-label="Authentication mode"
      className="grid grid-cols-2 gap-1.5 rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-tab-track)] p-1"
    >
      <Link
        href="/login"
        aria-current={active === "login" ? "page" : undefined}
        className={cn(
          "flex min-h-9 items-center justify-center rounded-full border text-xs font-semibold transition-all sm:text-[13px]",
          active === "login"
            ? "border-[var(--auth-tab-active-border)] bg-[var(--auth-tab-active-bg)] text-[var(--fg)] shadow-sm"
            : "border-transparent text-[var(--fg-secondary)] hover:text-[var(--fg)]",
        )}
      >
        Sign In
      </Link>
      <Link
        href="/signup"
        aria-current={active === "signup" ? "page" : undefined}
        className={cn(
          "flex min-h-9 items-center justify-center rounded-full border text-xs font-semibold transition-all sm:text-[13px]",
          active === "signup"
            ? "border-[var(--auth-tab-active-border)] bg-[var(--auth-tab-active-bg)] text-[var(--fg)] shadow-sm"
            : "border-transparent text-[var(--fg-secondary)] hover:text-[var(--fg)]",
        )}
      >
        Create Account
      </Link>
    </nav>
  );
}

interface AuthFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: string;
  icon: ReactNode;
  hint?: ReactNode;
  error?: string;
  isPassword?: boolean;
  /** Optional control aligned with label (e.g. "Forgot password?"). */
  labelTrailing?: ReactNode;
}

export function AuthField({
  id,
  label,
  icon,
  hint,
  error,
  isPassword = false,
  labelTrailing,
  type = "text",
  className,
  ...inputProps
}: AuthFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  // Modern Web Guidance: list errorId in aria-describedby ONLY when error is actively rendered.
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const resolvedType = isPassword ? (revealed ? "text" : "password") : type;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-[var(--fg)]">
          {label}
        </label>
        {labelTrailing}
      </div>

      {/* Hints stay above the input so autocomplete popovers & mobile keyboards never obscure them */}
      {hint ? (
        <div id={hintId} className="text-[11px] leading-snug text-[var(--fg-muted)]">
          {hint}
        </div>
      ) : null}

      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]"
        >
          {icon}
        </span>
        <input
          id={id}
          type={resolvedType}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            "auth-input min-h-11 w-full rounded-lg border border-[var(--auth-input-border)] bg-[var(--auth-input-bg)] py-2.5 ps-10 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] transition-colors",
            "hover:border-[var(--auth-input-border-hover)]",
            isPassword ? "pe-11" : "pe-3.5",
            className,
          )}
          {...inputProps}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={revealed}
            className="absolute end-1.5 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
          >
            {revealed ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-1.5 text-xs leading-snug text-[var(--status-missing-fg)]"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

interface PasswordStrengthMeterProps {
  password: string;
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const result = evaluatePasswordStrength(password);

  const barColors = [
    "bg-[var(--border)]",
    "bg-[var(--status-missing-border)]",
    "bg-[var(--status-unclear-border)]",
    "bg-[var(--accent)]",
    "bg-[var(--status-confirmed-border)]",
  ];

  return (
    <div className="space-y-2 rounded-lg border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)]/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--fg-muted)]">
          Password strength
        </span>
        <span
          className={cn(
            "font-mono text-[10px] font-semibold uppercase tracking-[0.1em]",
            result.score === 0 && "text-[var(--fg-muted)]",
            result.score === 1 && "text-[var(--status-missing-fg)]",
            result.score === 2 && "text-[var(--status-unclear-fg)]",
            result.score === 3 && "text-[var(--accent)]",
            result.score === 4 && "text-[var(--status-confirmed-fg)]",
          )}
        >
          {result.label}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              result.score >= segment ? barColors[result.score] : "bg-[var(--border)]",
            )}
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 gap-1 pt-0.5 text-[11px] sm:grid-cols-2">
        {result.rules.map((rule) => (
          <li
            key={rule.id}
            className={cn(
              "inline-flex items-center gap-1.5",
              rule.met ? "text-[var(--status-confirmed-fg)]" : "text-[var(--fg-muted)]",
            )}
          >
            <CheckCircle2
              className={cn("size-3 shrink-0", rule.met ? "opacity-100" : "opacity-40")}
              aria-hidden="true"
            />
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface AuthStatusBannerProps {
  tone: "info" | "warning" | "error" | "success";
  title: string;
  children: ReactNode;
}

export function AuthStatusBanner({ tone, title, children }: AuthStatusBannerProps) {
  const toneClasses = {
    info: "border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] text-[var(--status-proposed-fg)]",
    warning:
      "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]",
    error:
      "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]",
    success:
      "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]",
  };

  const Icon = tone === "error" ? AlertCircle : tone === "success" ? CheckCircle2 : Info;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-relaxed",
        toneClasses[tone],
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 space-y-1">
        <p className="font-semibold">{title}</p>
        <div className="text-[var(--fg-secondary)]">{children}</div>
      </div>
    </div>
  );
}
