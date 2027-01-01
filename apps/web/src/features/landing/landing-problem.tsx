"use client";

import { ArrowRight, AlertTriangle } from "lucide-react";
import { PROBLEM_SIGNALS } from "./landing-data";
import { EditorialReveal, SectionHeading } from "./landing-motion";

export function LandingProblem() {
  return (
    <section
      id="features"
      className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="space-y-6 lg:sticky lg:top-24">
            <SectionHeading
              eyebrow="Why Precision Exists"
              title="Great projects begin with"
              accent="clear understanding."
              description="Most project delays start long before the first commit — buried inside ambiguous messages, unstated roles, and unspoken assumptions."
            />

            <EditorialReveal delay={0.08}>
              <div className="rounded-xl border border-[var(--landing-pill-border)] bg-[var(--landing-pill-bg)] p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
                  The Precision Answer
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--fg)]">
                  Instead of guessing what a client meant, Precision separates verified facts from
                  ambiguity, exposes missing decisions, and helps teams align before building.
                </p>
                <a
                  href="#how-it-works"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
                >
                  <span>See the 4-stage discovery flow</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </EditorialReveal>
          </div>

          <ol className="divide-y divide-[var(--landing-card-border-subtle)] border-y border-[var(--landing-card-border-subtle)]">
            {PROBLEM_SIGNALS.map((signal, idx) => (
              <li key={signal.title}>
                <EditorialReveal
                  delay={idx * 0.04}
                  className="flex items-start gap-4 py-5 sm:gap-6"
                >
                  <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] font-mono text-[11px] font-semibold text-[var(--status-unclear-fg)]">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-[var(--fg)]">{signal.title}</h3>
                      <AlertTriangle
                        className="size-3.5 shrink-0 text-[var(--status-unclear-fg)] opacity-75"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--fg-secondary)]">
                      {signal.detail}
                    </p>
                  </div>
                </EditorialReveal>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
