"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowRight, Loader2, Lock, Mail, User } from "lucide-react";
import { AUTH_REQUIRED_ENV_VARS, getAuthIntegrationStatus } from "./auth-config";
import { signUpSchema, type SignUpInput } from "./auth-schemas";
import { signUpWithPassword, startGoogleOAuth } from "./auth-service";
import {
  AuthDivider,
  AuthField,
  AuthStatusBanner,
  AuthTabs,
  GoogleAuthButton,
  PasswordStrengthMeter,
} from "./auth-primitives";

export function SignUpForm() {
  const router = useRouter();
  const integration = getAuthIntegrationStatus();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "info" | "warning" | "error" | "success";
    title: string;
    detail: string;
    showEnvHint?: boolean;
  } | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
  });

  const passwordValue = useWatch({ control, name: "password", defaultValue: "" });

  const onSubmit = async (values: SignUpInput) => {
    setBanner(null);
    const result = await signUpWithPassword(values);

    if (result.ok) {
      const targetEmail = result.data?.email ?? values.email;
      setBanner({
        tone: "success",
        title: "Account created",
        detail: "Redirecting to email verification…",
      });
      router.push(`/verify-email?email=${encodeURIComponent(targetEmail)}`);
      return;
    }

    if (result.code === "PROVIDER_NOT_CONFIGURED") {
      setBanner({
        tone: "info",
        title: "Registration backend pending",
        detail: result.message,
        showEnvHint: true,
      });
      return;
    }

    setBanner({
      tone: "error",
      title: "Unable to create account",
      detail: result.message,
    });
  };

  const onInvalid = () => {
    const order: (keyof SignUpInput)[] = [
      "fullName",
      "email",
      "password",
      "confirmPassword",
      "acceptTerms",
    ];
    const first = order.find((key) => errors[key]);
    if (first) setFocus(first);
  };

  const handleGoogleSignUp = async () => {
    setBanner(null);
    setGoogleLoading(true);
    const result = await startGoogleOAuth();

    if (result.ok) {
      return;
    }

    setGoogleLoading(false);
    setBanner({
      tone: result.code === "PROVIDER_NOT_CONFIGURED" ? "info" : "error",
      title:
        result.code === "PROVIDER_NOT_CONFIGURED"
          ? "Google OAuth awaiting configuration"
          : "Google sign-in failed",
      detail: result.message,
      showEnvHint: result.code === "PROVIDER_NOT_CONFIGURED",
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1 text-center">
        <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-[var(--fg)] sm:text-[32px]">
          Create Your <span className="italic text-[var(--accent)]">Precision</span> Account
        </h1>
        <p className="text-xs text-[var(--fg-secondary)] sm:text-sm">
          Start turning complex project ideas into clear, actionable plans.
        </p>
      </div>

      <AuthTabs active="signup" />

      {banner ? (
        <AuthStatusBanner tone={banner.tone} title={banner.title}>
          <p>{banner.detail}</p>
          {banner.showEnvHint ? (
            <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-[var(--fg-muted)]">
              Required: {AUTH_REQUIRED_ENV_VARS.join(" · ")}
            </p>
          ) : null}
        </AuthStatusBanner>
      ) : null}

      <GoogleAuthButton
        onClick={handleGoogleSignUp}
        loading={googleLoading}
        disabled={isSubmitting}
      />

      <AuthDivider />

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-3.5">
        <AuthField
          id="signup-fullname"
          label="Full name"
          type="text"
          autoComplete="name"
          enterKeyHint="next"
          placeholder="Your full name"
          required
          icon={<User className="size-4" />}
          error={errors.fullName?.message}
          {...register("fullName")}
        />

        <AuthField
          id="signup-email"
          label="Email address"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="you@company.com"
          required
          icon={<Mail className="size-4" />}
          error={errors.email?.message}
          {...register("email")}
        />

        <div className="space-y-2">
          <AuthField
            id="signup-password"
            label="Password"
            isPassword
            autoComplete="new-password"
            enterKeyHint="next"
            placeholder="Create a strong password"
            required
            icon={<Lock className="size-4" />}
            error={errors.password?.message}
            {...register("password")}
          />
          <PasswordStrengthMeter password={passwordValue} />
        </div>

        <AuthField
          id="signup-confirm-password"
          label="Confirm password"
          isPassword
          autoComplete="new-password"
          enterKeyHint="done"
          placeholder="Re-enter your password"
          required
          icon={<Lock className="size-4" />}
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        <div className="space-y-1.5 pt-0.5">
          <label
            htmlFor="signup-terms"
            className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[var(--fg-secondary)]"
          >
            <input
              id="signup-terms"
              type="checkbox"
              aria-invalid={Boolean(errors.acceptTerms)}
              aria-describedby={errors.acceptTerms ? "signup-terms-error" : undefined}
              className="mt-0.5 size-4 shrink-0 rounded border-[var(--auth-input-border)] accent-[var(--primary)]"
              {...register("acceptTerms")}
            />
            <span>
              I agree to the Precision Terms of Service and Privacy Notice{" "}
              <span className="text-[var(--fg-muted)]">(legal pages pending public launch).</span>
            </span>
          </label>
          {errors.acceptTerms?.message ? (
            <p
              id="signup-terms-error"
              role="alert"
              className="flex items-start gap-1.5 text-xs text-[var(--status-missing-fg)]"
            >
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.acceptTerms.message}</span>
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || googleLoading}
          className="auth-primary-button flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Creating Account…</span>
            </>
          ) : (
            <>
              <span>Create Account</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="space-y-2 pt-0.5 text-center">
        <p className="text-xs text-[var(--fg-secondary)]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
          >
            Sign In
          </Link>
        </p>

        {!integration.isBackendConfigured ? (
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--fg-muted)]">
            {integration.modeLabel} · No auto-verification
          </p>
        ) : null}
      </div>
    </div>
  );
}
