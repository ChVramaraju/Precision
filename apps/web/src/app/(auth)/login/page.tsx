import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/auth-shell";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to Precision to turn project requests into clear, evidence-backed briefs.",
};

export default function LoginPage() {
  return (
    <AuthShell>
      <Suspense fallback={<div className="min-h-[420px]" aria-busy="true" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
