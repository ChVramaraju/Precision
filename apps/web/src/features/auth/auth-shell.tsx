"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, FileCode2, GitBranch, Layers, MessageSquareText } from "lucide-react";
import { PrecisionEmblem, PrecisionWordmark } from "@/components/brand/precision-mark";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { AuthAmbientCanvas } from "./auth-ambient";

const CAPABILITIES = [
  { id: "understand", label: "Understand", icon: MessageSquareText },
  { id: "clarify", label: "Clarify", icon: Layers },
  { id: "structure", label: "Structure", icon: GitBranch },
  { id: "blueprint", label: "Blueprint", icon: FileCode2 },
] as const;

interface AuthShellProps {
  children: ReactNode;
  /** Compact heading shown under the brand mark on mobile/tablet (< lg). */
  mobileEyebrow?: string;
}

/**
 * Shared split-layout Precision authentication shell:
 * - Subtle dual-mode flowing particle universe around the viewport edges
 * - Slim utility bar (Back to Precision + ThemeToggle)
 * - Framed glass showcase card with Precision brand storytelling on the left
 *   and elevated authentication card on the right
 * - Dedicated compact mobile/tablet composition (no shrunk desktop layout)
 */
export function AuthShell({
  children,
  mobileEyebrow = "From Complexity to Clarity",
}: AuthShellProps) {
  return (
    <div className="precision-auth-shell relative flex min-h-dvh flex-col overflow-x-clip">
      <AuthAmbientCanvas />

      {/* Minimal distraction-free top utility bar */}
      <header className="relative z-20 mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] px-3.5 text-xs font-medium text-[var(--fg-secondary)] backdrop-blur-md transition-colors hover:text-[var(--fg)]"
        >
          <ArrowLeft className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
          <span>Back to Precision</span>
        </Link>

        <ThemeToggle className="min-h-9 rounded-full border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] backdrop-blur-md" />
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 mx-auto flex w-full max-w-[1060px] flex-1 flex-col items-center justify-center px-4 pb-10 pt-3 sm:px-6 sm:pb-14 sm:pt-5 lg:px-8"
      >
        {/* Dedicated compact branding header on mobile & tablet */}
        <div className="mb-5 flex flex-col items-center gap-1.5 text-center lg:hidden">
          <Link href="/" aria-label="Precision home" className="inline-flex items-center">
            <PrecisionWordmark size="md" tone="auto" />
          </Link>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent)]">
            {mobileEyebrow}
          </p>
        </div>

        {/* Framed split showcase card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="auth-showcase-frame grid w-full overflow-hidden rounded-[24px] lg:grid-cols-[1.04fr_0.96fr]"
        >
          {/* Left brand experience panel (desktop only) */}
          <section
            aria-label="About Precision"
            className="relative hidden flex-col justify-between p-9 lg:flex xl:p-11"
          >
            <div className="space-y-2.5">
              <Link href="/" aria-label="Precision home" className="inline-flex items-center">
                <PrecisionWordmark size="md" tone="auto" />
              </Link>
              <div className="flex items-center gap-3 pt-1">
                <span
                  className="h-px w-8 bg-[var(--champagne-decor)] opacity-80"
                  aria-hidden="true"
                />
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--accent)]">
                  From Complexity to Clarity.
                </span>
              </div>
            </div>

            <div className="my-6 flex flex-col items-center text-center">
              <div className="relative flex items-center justify-center py-2">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 rounded-full bg-[var(--champagne-decor)]/12 blur-3xl"
                />
                <PrecisionEmblem size={216} showMonogram className="relative z-10" />
              </div>

              <h2 className="mt-4 max-w-sm font-display text-[28px] font-normal leading-[1.18] tracking-[-0.02em] text-[var(--fg)]">
                Turn Project Requests{" "}
                <span className="block italic text-[var(--accent)]">
                  into Clear, Actionable Briefs.
                </span>
              </h2>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-[var(--fg-secondary)]">
                Understand requirements, resolve uncertainty and bring every project idea into a
                structured blueprint.
              </p>
            </div>

            <ul
              aria-label="Core workflow stages"
              className="grid grid-cols-4 divide-x divide-[var(--auth-divider-soft)] border-t border-[var(--auth-divider-soft)] pt-5"
            >
              {CAPABILITIES.map(({ id, label, icon: Icon }) => (
                <li key={id} className="flex flex-col items-center gap-2 px-2 text-center">
                  <Icon className="size-4 text-[var(--accent)]" aria-hidden="true" />
                  <span className="text-[11px] font-medium text-[var(--fg-secondary)]">
                    {label}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Right elevated authentication card */}
          <div className="p-3 sm:p-5 lg:py-6 lg:pe-6 lg:ps-2">
            <div className="auth-form-card flex h-full flex-col justify-center rounded-[18px] px-5 py-7 sm:px-8 sm:py-8">
              {children}
            </div>
          </div>
        </motion.div>

        <p className="mt-5 text-center font-mono text-[10px] tracking-[0.12em] text-[var(--fg-muted)]">
          Evidence-first discovery · Secure cookie session architecture · Provider-ready auth
          boundary
        </p>
      </main>
    </div>
  );
}
