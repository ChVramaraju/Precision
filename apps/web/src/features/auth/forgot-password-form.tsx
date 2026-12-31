"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, KeyRound, Loader2, Mail } from "lucide-react";
import { forgotPasswordSchema, type ForgotPasswordInput } from "./auth-schemas";
import { requestPasswordReset } from "./auth-service";
import { AuthField, AuthStatusBanner } from "./auth-primitives";

export function ForgotPasswordForm() {
  const [banner, setBanner] = useState<{
    tone: "info" | "warning" | "error" | "success";
    title: string;
    detail: string;
  } | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    setBanner(null);
    const result = await requestPasswordReset(values);

    if (result.ok) {
      setSubmitted(true);
      setBanner({
        tone: "success",
        title: "Check your inbox",
        detail: result.message,
      });
      return;
    }

    if (result.code === "PROVIDER_NOT_CONFIGURED") {
      setBanner({
        tone: "info",
        title: "Recovery email service pending",
        detail:
          "Password recovery API and transactional email delivery are not configured in this environment yet. No email was sent.",
      });
      return;
    }

    setBanner({
      tone: "error",
      title: "Unable to send reset link",
      detail: result.message,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center space-y-2.5 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] text-[var(--accent)]">
          <KeyRound className="size-5" aria-hidden="true" />
        </span>
        <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-[var(--fg)]">
          Forgot Your <span className="italic text-[var(--accent)]">Password?</span>
        </h1>
        <p className="max-w-sm text-xs leading-relaxed text-[var(--fg-secondary)] sm:text-sm">
          Enter your registered email address and we&apos;ll help you regain access to Precision.
        </p>
      </div>

      {banner ? (
        <AuthStatusBanner tone={banner.tone} title={banner.title}>
          <p>{banner.detail}</p>
        </AuthStatusBanner>
      ) : null}

      <form
        onSubmit={handleSubmit(onSubmit, () => setFocus("email"))}
        noValidate
        className="space-y-4"
      >
        <AuthField
          id="forgot-email"
          label="Registered email address"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="done"
          placeholder="you@company.com"
          required
          hint="For privacy, recovery responses never reveal whether an email is registered."
          icon={<Mail className="size-4" />}
          error={errors.email?.message}
          {...register("email")}
        />

        <button
          type="submit"
          disabled={isSubmitting || submitted}
          className="auth-primary-button flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Sending Reset Link…</span>
            </>
          ) : (
            <>
              <span>{submitted ? "Reset Link Requested" : "Send Reset Link"}</span>
              {submitted ? null : <ArrowRight className="size-4" aria-hidden="true" />}
            </>
          )}
        </button>
      </form>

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
