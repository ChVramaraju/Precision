import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/auth-shell";
import { VerifyEmailView } from "@/features/auth/verify-email-view";

export const metadata: Metadata = {
  title: "Verify Email",
  description: "Confirm your email address before beginning discovery work inside Precision.",
};

export default function VerifyEmailPage() {
  return (
    <AuthShell mobileEyebrow="Email Verification">
      <Suspense fallback={<div className="min-h-[340px]" aria-busy="true" />}>
        <VerifyEmailView />
      </Suspense>
    </AuthShell>
  );
}
