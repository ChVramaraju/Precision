"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowDownRight, ArrowRight, CheckCircle2, HelpCircle, MinusCircle } from "lucide-react";
import { PrecisionEmblem, PrecisionGlyph } from "@/components/brand/precision-mark";

export function LandingHero() {
  return (
    <section
      id="home"
      className="relative overflow-hidden border-b border-[var(--landing-card-border-subtle)] pb-20 pt-14 sm:pb-24 sm:pt-20 lg:pb-28 lg:pt-24"
    >
      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.06fr_0.94fr] lg:gap-14 lg:px-8">
        {/* Left Editorial Headline & CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--landing-pill-border)] bg-[var(--landing-pill-bg)] px-3.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
            <PrecisionGlyph size={14} tone="auto" />
            <span>From Complexity to Clarity</span>
          </div>

          <h1
            id="main-content"
            tabIndex={-1}
            className="font-display text-4xl font-normal leading-[1.05] tracking-[-0.025em] text-[var(--fg)] sm:text-5xl lg:text-[62px]"
          >
            From vague ideas to{" "}
            <span className="block italic text-[var(--accent)]">development-ready briefs.</span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[var(--fg-secondary)] sm:text-lg">
            Turn incomplete project requests into clear requirements, meaningful questions and
            structured, development-ready briefs — with every fact linked to source evidence and
            every AI suggestion kept visibly separate from approved scope.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center gap-2 rounded-md bg-[var(--landing-cta-bg)] px-6 text-sm font-semibold text-[var(--landing-cta-fg)] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[var(--landing-cta-hover)]"
            >
              <span>Try Precision Now</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-12 items-center gap-2 rounded-md border border-[var(--landing-panel-border)] bg-[var(--surface)]/80 px-6 text-sm font-medium text-[var(--fg)] transition-colors hover:bg-[var(--surface-elevated)]"
            >
              <span>Explore How It Works</span>
              <ArrowDownRight className="size-4 text-[var(--accent)]" aria-hidden="true" />
            </a>
          </div>

          <p className="font-mono text-[11px] text-[var(--fg-muted)]">
            Evidence-first workflow · 3-state classification · Human-approved scope
          </p>
        </motion.div>

        {/* Right Bespoke Layered Product Composition */}
        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.72, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-lg"
        >
          {/* Subtle orbital halo ring */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-[2rem] border border-[var(--landing-pill-border)] opacity-35"
            style={{ transform: "rotate(-3deg)" }}
          />

          <div className="landing-panel-surface relative overflow-hidden rounded-2xl border p-6 shadow-[0_24px_70px_-26px_rgba(22,6,26,0.62)] sm:p-7">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--landing-card-border-subtle)] pb-4">
              <div className="flex items-center gap-2">
                <PrecisionGlyph size={16} tone="auto" />
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                  Project Blueprint · Sample
                </span>
              </div>
              <span className="rounded-full border border-[var(--landing-pill-border)] bg-[var(--landing-pill-bg)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--accent)]">
                v1.2 Preview
              </span>
            </div>

            <div className="my-4 flex items-center gap-5">
              <div className="shrink-0">
                <PrecisionEmblem size={108} showMonogram />
              </div>
              <div className="min-w-0 space-y-1.5">
                <p className="font-display text-xl font-medium leading-tight text-[var(--fg)]">
                  College Management System
                </p>
                <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                  Original source preserved verbatim. Requirements classified strictly by verified
                  evidence.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-3.5 py-2.5">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--status-confirmed-fg)]">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  <span>Student attendance &amp; marks views</span>
                </span>
                <span className="font-mono text-[10px] font-semibold text-[var(--status-confirmed-fg)]">
                  CONFIRMED
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] px-3.5 py-2.5">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--status-unclear-fg)]">
                  <HelpCircle className="size-4 shrink-0" aria-hidden="true" />
                  <span>Parent notification channel</span>
                </span>
                <span className="font-mono text-[10px] font-semibold text-[var(--status-unclear-fg)]">
                  UNCLEAR
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3.5 py-2.5">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--status-missing-fg)]">
                  <MinusCircle className="size-4 shrink-0" aria-hidden="true" />
                  <span>Authentication &amp; SSO rules</span>
                </span>
                <span className="font-mono text-[10px] font-semibold text-[var(--status-missing-fg)]">
                  MISSING
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--landing-card-border-subtle)] pt-3.5 font-mono text-[10px] text-[var(--fg-muted)]">
              <span>2 proposals held separate for review</span>
              <a
                href="#product-preview"
                className="font-medium text-[var(--accent)] underline-offset-4 hover:underline"
              >
                Inspect live sample →
              </a>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
