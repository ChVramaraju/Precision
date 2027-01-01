"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, FileCode2, GitFork, Layers, MessageSquareMore, Shield } from "lucide-react";
import { PRECISION_FLOW_STAGES } from "./landing-data";
import { EditorialReveal, SectionHeading } from "./landing-motion";
import { cn } from "@/lib/utils";

const STAGE_ICONS = [MessageSquareMore, Layers, GitFork, FileCode2] as const;

export function LandingFlow() {
  const [activeIndex, setActiveIndex] = useState(0);
  const stageRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const userLockedRef = useRef(false);

  // Scroll-progressive activation until the visitor explicitly selects a stage
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (userLockedRef.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.stageIndex);
            if (!Number.isNaN(idx)) setActiveIndex(idx);
          }
        }
      },
      { threshold: 0.55, rootMargin: "-15% 0px -30% 0px" },
    );
    for (const el of stageRefs.current) {
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const current = PRECISION_FLOW_STAGES[activeIndex]!;

  return (
    <section
      id="how-it-works"
      className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="The Precision Flow"
          title="From a simple request to a"
          accent="complete project blueprint."
          description="Four connected stages turn raw words into structured, reviewable clarity. Select any stage to inspect its outputs and guardrails."
          align="center"
        />

        {/* Connected horizontal stage rail */}
        <div className="relative mt-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-9 hidden h-px bg-[var(--landing-card-border-subtle)] lg:block"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-10 top-9 hidden h-[2px] rounded-full bg-gradient-to-r from-[#E845C4] via-[#FFAE42] to-[#FFD88A] transition-all duration-500 lg:block"
            style={{ width: `calc(${(activeIndex / 3) * 100}% - 2.5rem)` }}
          />

          <div
            role="tablist"
            aria-label="Precision 4-stage workflow"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5"
          >
            {PRECISION_FLOW_STAGES.map((stage, idx) => {
              const Icon = STAGE_ICONS[idx]!;
              const isActive = idx === activeIndex;
              const isPassed = idx < activeIndex;
              return (
                <button
                  key={stage.id}
                  ref={(el) => {
                    stageRefs.current[idx] = el;
                  }}
                  data-stage-index={idx}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`flow-panel-${stage.id}`}
                  onClick={() => {
                    userLockedRef.current = true;
                    setActiveIndex(idx);
                  }}
                  className={cn(
                    "relative flex flex-col items-start rounded-xl border p-5 text-left transition-all",
                    isActive
                      ? "border-[var(--focus-ring)] bg-[var(--landing-panel-bg)] shadow-md"
                      : "border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/55 hover:border-[var(--border-strong)]",
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={cn(
                        "inline-flex size-10 items-center justify-center rounded-lg border",
                        isActive || isPassed
                          ? "border-[var(--landing-pill-border)] bg-[var(--landing-pill-bg)] text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--fg-muted)]",
                      )}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs text-[var(--fg-muted)]">{stage.num}</span>
                  </div>
                  <p className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                    {stage.label}
                  </p>
                  <p className="mt-1.5 text-sm font-medium leading-snug text-[var(--fg)]">
                    {stage.headline}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Stage Detail Panel */}
        <EditorialReveal className="mt-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              id={`flow-panel-${current.id}`}
              role="tabpanel"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="landing-panel-surface grid gap-8 rounded-2xl border p-6 sm:p-8 lg:grid-cols-[1.15fr_0.85fr]"
            >
              <div className="space-y-4">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent)]">
                  Stage {current.num} · {current.label}
                </p>
                <h3 className="font-display text-2xl font-normal text-[var(--fg)] sm:text-3xl">
                  {current.headline}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--fg-secondary)] sm:text-base">
                  {current.summary}
                </p>
                <div className="inline-flex items-start gap-2.5 rounded-lg border border-[var(--landing-card-border-subtle)] bg-[var(--surface-elevated)]/80 px-4 py-3 text-xs text-[var(--fg-secondary)]">
                  <Shield
                    className="mt-0.5 size-4 shrink-0 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  <span>{current.guardrail}</span>
                </div>
              </div>

              <div className="space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--fg-muted)]">
                  Key Outputs
                </p>
                <ul className="space-y-2.5">
                  {current.outputs.map((out) => (
                    <li
                      key={out}
                      className="flex items-start gap-2.5 rounded-lg border border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/70 px-4 py-3 text-sm text-[var(--fg)]"
                    >
                      <CheckCircle2
                        className="mt-0.5 size-4 shrink-0 text-[var(--status-confirmed-fg)]"
                        aria-hidden="true"
                      />
                      <span>{out}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </AnimatePresence>
        </EditorialReveal>
      </div>
    </section>
  );
}
