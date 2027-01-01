import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/auth-shell";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Request a secure password recovery link for your Precision account.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell mobileEyebrow="Account Recovery">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
