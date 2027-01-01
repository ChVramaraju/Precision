import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/auth-shell";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Set a new password using your verified Precision recovery link.",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell mobileEyebrow="Password Reset">
      <Suspense fallback={<div className="min-h-[380px]" aria-busy="true" />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
