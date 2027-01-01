"use client";

import { Briefcase, Code2, GraduationCap, Rocket } from "lucide-react";
import { USE_CASES } from "./landing-data";
import { EditorialReveal, SectionHeading } from "./landing-motion";

const USE_CASE_ICONS = [GraduationCap, Code2, Briefcase, Rocket] as const;

export function LandingUseCases() {
  return (
    <section
      id="use-cases"
      className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Who Is Precision For?"
          title="A smarter start for"
          accent="every project."
          description="Built for anyone who turns imperfect requests into scoped engineering work — without inventing fake metrics or testimonials."
          align="center"
        />

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((uc, idx) => {
            const Icon = USE_CASE_ICONS[idx]!;
            return (
              <EditorialReveal key={uc.id} delay={idx * 0.06}>
                <article className="landing-panel-surface flex h-full flex-col rounded-2xl border p-6 transition-transform duration-300 hover:-translate-y-1">
                  <span className="inline-flex size-11 items-center justify-center rounded-xl border border-[var(--landing-pill-border)] bg-[var(--landing-pill-bg)] text-[var(--accent)]">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-medium text-[var(--fg)]">
                    {uc.title}
                  </h3>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--accent)]">
                    {uc.subtitle}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                    {uc.body}
                  </p>
                </article>
              </EditorialReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
