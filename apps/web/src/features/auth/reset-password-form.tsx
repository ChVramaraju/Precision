"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Loader2, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "./auth-provider";
import { resetPasswordSchema, type ResetPasswordInput } from "./auth-schemas";
import { getSafeAuthErrorMessage, updateRecoveredPassword } from "./auth-service";
import { AuthField, AuthStatusBanner, PasswordStrengthMeter } from "./auth-primitives";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();
  const token = searchParams.get("token")?.trim() ?? "";
  const linkStatus = searchParams.get("status");
  const hasRecoveryContext = Boolean(user) || Boolean(token);

  const [completed, setCompleted] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "info" | "warning" | "error" | "success";
    title: string;
    detail: string;
  } | null>(() => {
    if (linkStatus === "expired") {
      return {
        tone: "warning",
        title: "Reset link expired",
        detail: getSafeAuthErrorMessage("TOKEN_EXPIRED"),
      };
    }
    if (linkStatus === "used") {
      return {
        tone: "warning",
        title: "Reset link already used",
        detail: getSafeAuthErrorMessage("TOKEN_USED"),
      };
    }
    if (linkStatus === "invalid") {
      return {
        tone: "error",
        title: "Invalid reset link",
        detail: getSafeAuthErrorMessage("TOKEN_INVALID"),
      };
    }
    if (!token && !user) {
      return {
        tone: "warning",
        title: "Reset token required",
        detail:
          "Open this page from a valid password reset link sent to your email. Client-only password resets are intentionally disabled.",
      };
    }
    return null;
  });

  const isTokenBlocked =
    loading ||
    !hasRecoveryContext ||
    linkStatus === "expired" ||
    linkStatus === "used" ||
    linkStatus === "invalid";

  const {
    register,
    handleSubmit,
    control,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onTouched",
    defaultValues: { password: "", confirmPassword: "" },
  });

  const passwordValue = useWatch({ control, name: "password", defaultValue: "" });

  const onSubmit = async (values: ResetPasswordInput) => {
    setBanner(null);
    const result = await updateRecoveredPassword(values);

    if (result.ok) {
      setCompleted(true);
      setBanner({
        tone: "success",
        title: "Password updated",
        detail: "Your password has been updated securely. Sign in with your new password.",
      });
      return;
    }

    if (result.code === "PROVIDER_NOT_CONFIGURED") {
      setBanner({
        tone: "info",
        title: "Password reset backend pending",
        detail:
          "Reset token verification and password hashing endpoints are not connected in this environment yet. No password was changed.",
      });
      return;
    }

    setBanner({
      tone: "error",
      title: "Unable to reset password",
      detail: result.message,
    });
  };

  const onInvalid = () => {
    if (errors.password) setFocus("password");
    else if (errors.confirmPassword) setFocus("confirmPassword");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center space-y-2.5 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] text-[var(--accent)]">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </span>
        <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-[var(--fg)]">
          Set a New <span className="italic text-[var(--accent)]">Password</span>
        </h1>
        <p className="max-w-sm text-xs leading-relaxed text-[var(--fg-secondary)] sm:text-sm">
          Choose a strong, unique password verified against your secure recovery link.
        </p>
      </div>

      {banner ? (
        <AuthStatusBanner tone={banner.tone} title={banner.title}>
          <p>{banner.detail}</p>
        </AuthStatusBanner>
      ) : null}

      {!completed ? (
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-4">
          <div className="space-y-2">
            <AuthField
              id="reset-password"
              label="New password"
              isPassword
              autoComplete="new-password"
              enterKeyHint="next"
              placeholder="Create a new strong password"
              disabled={isTokenBlocked}
              required
              icon={<Lock className="size-4" />}
              error={errors.password?.message}
              {...register("password")}
            />
            <PasswordStrengthMeter password={passwordValue} />
          </div>

          <AuthField
            id="reset-confirm-password"
            label="Confirm new password"
            isPassword
            autoComplete="new-password"
            enterKeyHint="done"
            placeholder="Re-enter your new password"
            disabled={isTokenBlocked}
            required
            icon={<Lock className="size-4" />}
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />

          <button
            type="submit"
            disabled={isSubmitting || isTokenBlocked}
            className="auth-primary-button flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Resetting Password…</span>
              </>
            ) : (
              <>
                <span>Reset Password</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      ) : (
        <Link
          href="/login"
          className="auth-primary-button flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all hover:brightness-105"
        >
          <span>Continue to Sign In</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}

      <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-center text-xs">
        <Link
          href="/forgot-password"
          className="font-medium text-[var(--accent)] underline-offset-4 hover:underline"
        >
          Request a new link
        </Link>
        <span aria-hidden="true" className="text-[var(--fg-muted)]">
          ·
        </span>
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-secondary)] underline-offset-4 hover:text-[var(--fg)] hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </div>
  );
}
