import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/auth-shell";
import { SignUpForm } from "@/features/auth/signup-form";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create your Precision account and start turning complex project ideas into clear blueprints.",
};

export default function SignUpPage() {
  return (
    <AuthShell>
      <SignUpForm />
    </AuthShell>
  );
}
