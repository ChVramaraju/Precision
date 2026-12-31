"use client";

import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import { PrecisionWordmark } from "@/components/brand/precision-mark";
import { EditorialReveal } from "./landing-motion";

interface LandingCtaFooterProps {
  onReplayIntro: () => void;
}

export function LandingCtaFooter({ onReplayIntro }: LandingCtaFooterProps) {
  return (
    <>
      {/* SECTION 18: FINAL CALL TO ACTION */}
      <section className="relative overflow-hidden border-b border-[var(--landing-card-border-subtle)] py-24 sm:py-32">
        <EditorialReveal className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--accent)]">
            From Complexity to Clarity
          </p>
          <h2 className="mt-4 font-display text-4xl font-normal leading-[1.1] tracking-[-0.02em] text-[var(--fg)] sm:text-5xl lg:text-[56px]">
            Your next great project deserves a{" "}
            <span className="italic text-[var(--accent)]">clear beginning.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[var(--fg-secondary)] sm:text-lg">
            Bring your idea. Understand what&apos;s missing. Build with clarity.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center gap-2 rounded-md bg-[var(--landing-cta-bg)] px-6 text-sm font-semibold text-[var(--landing-cta-fg)] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[var(--landing-cta-hover)]"
            >
              <span>Get Started with Precision</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-12 items-center gap-2 rounded-md border border-[var(--landing-panel-border)] bg-[var(--surface)]/85 px-6 text-sm font-medium text-[var(--fg)] transition-colors hover:bg-[var(--surface-elevated)]"
            >
              <span>Explore the Workflow</span>
            </a>
          </div>
        </EditorialReveal>
      </section>

      {/* SECTION 19: FOOTER (honest links — zero invented addresses, socials, or legal claims) */}
      <footer className="bg-[var(--landing-footer-bg)] backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
            <div className="space-y-4">
              <PrecisionWordmark size="sm" tone="auto" />
              <p className="max-w-sm text-sm leading-relaxed text-[var(--fg-secondary)]">
                Precision turns vague project requests into clear, evidence-backed,
                development-ready briefs — separating confirmed facts from gaps and AI proposals.
              </p>
              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] underline-offset-4 hover:underline"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Replay Intro Experience</span>
              </button>
            </div>

            <div>
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fg)]">
                Product
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--fg-secondary)]">
                <li>
                  <a href="#features" className="hover:text-[var(--fg)]">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[var(--fg)]">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#product-preview" className="hover:text-[var(--fg)]">
                    Product Preview
                  </a>
                </li>
                <li>
                  <a href="#use-cases" className="hover:text-[var(--fg)]">
                    Use Cases
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fg)]">
                Status &amp; Access
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--fg-secondary)]">
                <li>
                  <Link href="/login" className="hover:text-[var(--fg)]">
                    Sign In / Create Account
                  </Link>
                </li>
                <li>
                  <span className="text-[var(--fg-muted)]">
                    Support — to be published at launch
                  </span>
                </li>
                <li>
                  <span className="text-[var(--fg-muted)]">
                    Privacy &amp; Terms — pending legal publication
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-2 border-t border-[var(--landing-card-border-subtle)] pt-6 text-xs text-[var(--fg-muted)] sm:flex-row sm:items-center sm:justify-between">
            <p>Precision — From Complexity to Clarity.</p>
            <p>Public landing page milestone · Client-side interactive sample only</p>
          </div>
        </div>
      </footer>
    </>
  );
}
