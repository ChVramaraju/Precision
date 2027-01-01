"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import { AUTH_REQUIRED_ENV_VARS, getAuthIntegrationStatus } from "./auth-config";
import { signInSchema, type SignInInput } from "./auth-schemas";
import { getSafeAuthErrorMessage, signInWithPassword, startGoogleOAuth } from "./auth-service";
import {
  AuthDivider,
  AuthField,
  AuthStatusBanner,
  AuthTabs,
  GoogleAuthButton,
} from "./auth-primitives";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo");
  const oauthErrorParam = searchParams.get("error");

  const integration = getAuthIntegrationStatus();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "info" | "warning" | "error" | "success";
    title: string;
    detail: string;
    showEnvHint?: boolean;
  } | null>(() => {
    if (oauthErrorParam === "oauth_cancelled") {
      return {
        tone: "warning",
        title: "Google sign-in cancelled",
        detail: getSafeAuthErrorMessage("OAUTH_CANCELLED"),
      };
    }
    if (oauthErrorParam === "oauth_error") {
      return {
        tone: "error",
        title: "Google sign-in failed",
        detail: getSafeAuthErrorMessage("OAUTH_ERROR"),
      };
    }
    if (oauthErrorParam === "auth_not_configured") {
      return {
        tone: "info",
        title: "Supabase Auth awaiting configuration",
        detail: getSafeAuthErrorMessage("PROVIDER_NOT_CONFIGURED"),
        showEnvHint: true,
      };
    }
    if (oauthErrorParam === "session_expired") {
      return {
        tone: "warning",
        title: "Session expired",
        detail: getSafeAuthErrorMessage("SESSION_EXPIRED"),
      };
    }
    return null;
  });

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    mode: "onTouched",
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: SignInInput) => {
    setBanner(null);
    const result = await signInWithPassword(values, returnTo);

    if (result.ok && result.data) {
      setBanner({
        tone: "success",
        title: "Signed in",
        detail: "Redirecting to your Precision workspace…",
      });
      router.push(result.data.redirectTo);
      return;
    }

    if (result.code === "PROVIDER_NOT_CONFIGURED") {
      setBanner({
        tone: "info",
        title: "Backend authentication pending",
        detail: result.message,
        showEnvHint: true,
      });
      return;
    }

    setBanner({
      tone: "error",
      title: "Unable to sign in",
      detail: result.message,
    });
  };

  const onInvalid = () => {
    const firstField = (Object.keys(errors)[0] as keyof SignInInput | undefined) ?? "email";
    setFocus(firstField);
  };

  const handleGoogleSignIn = async () => {
    setBanner(null);
    setGoogleLoading(true);
    const result = await startGoogleOAuth(returnTo);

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
    <div className="space-y-5">
      <div className="space-y-1.5 text-center">
        <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-[var(--fg)] sm:text-[34px]">
          Welcome Back to <span className="italic text-[var(--accent)]">Precision</span>
        </h1>
        <p className="text-xs text-[var(--fg-secondary)] sm:text-sm">
          Sign in to continue building with clarity.
        </p>
      </div>

      <AuthTabs active="login" />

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
        onClick={handleGoogleSignIn}
        loading={googleLoading}
        disabled={isSubmitting}
      />

      <AuthDivider />

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-4">
        <AuthField
          id="login-email"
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

        <AuthField
          id="login-password"
          label="Password"
          isPassword
          autoComplete="current-password"
          enterKeyHint="done"
          placeholder="Enter your password"
          required
          icon={<Lock className="size-4" />}
          labelTrailing={
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[var(--accent)] underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          }
          error={errors.password?.message}
          {...register("password")}
        />

        <button
          type="submit"
          disabled={isSubmitting || googleLoading}
          className="auth-primary-button flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>Signing In…</span>
            </>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="space-y-2.5 pt-1 text-center">
        <p className="text-xs text-[var(--fg-secondary)]">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
          >
            Create one
          </Link>
        </p>

        {!integration.isBackendConfigured ? (
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--fg-muted)]">
            {integration.modeLabel} · No fake sessions
          </p>
        ) : null}
      </div>
    </div>
  );
}
