"use client";

import { useState } from "react";
import { Check, Code2, Eye, GitBranch, Layers, PencilLine, Sparkles, X } from "lucide-react";
import { ARCHITECT_NODES, PREVIEW_SCHEMA_SNIPPET } from "./landing-data";
import { EditorialReveal, SectionHeading } from "./landing-motion";
import { cn } from "@/lib/utils";

type ReviewState = "PROPOSED" | "ACCEPTED" | "EDITED" | "REJECTED";

export function LandingStudio() {
  const [nodeStates, setNodeStates] = useState<Record<string, ReviewState>>(() =>
    Object.fromEntries(ARCHITECT_NODES.map((n) => [n.id, n.defaultStatus])),
  );
  const [previewMode, setPreviewMode] = useState<"rendered" | "schema">("rendered");

  function setStatus(id: string, next: ReviewState) {
    setNodeStates((prev) => ({ ...prev, [id]: next }));
  }

  return (
    <>
      {/* SECTION 11: AI PRODUCT ARCHITECT */}
      <section className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="AI Product Architect"
            title="Turn requirements into a"
            accent="structured product architecture."
            description="Precision maps reviewed requirements to proposed roles, portals, pages, modules, features, and user journeys — with an explicit human review lifecycle."
          />

          <div className="mt-6 inline-flex flex-wrap items-center gap-2 rounded-full border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] px-4 py-1.5 font-mono text-[11px] font-medium text-[var(--status-proposed-fg)]">
            <Sparkles className="size-3.5" aria-hidden="true" />
            <span>Lifecycle: PROPOSED → ACCEPTED / EDITED / REJECTED</span>
          </div>

          {/* Connected node cards */}
          <div className="relative mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {ARCHITECT_NODES.map((node, idx) => {
              const state = nodeStates[node.id] ?? "PROPOSED";
              const stateStyle =
                state === "ACCEPTED"
                  ? "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]"
                  : state === "REJECTED"
                    ? "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]"
                    : "border-dashed border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] text-[var(--status-proposed-fg)]";
              return (
                <EditorialReveal key={node.id} delay={idx * 0.05}>
                  <article className="landing-panel-surface flex h-full flex-col justify-between rounded-xl border p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
                          <GitBranch className="size-3.5" aria-hidden="true" />
                          <span>{node.kind}</span>
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold",
                            stateStyle,
                          )}
                        >
                          {state}
                        </span>
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-[var(--fg)]">
                        {node.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
                        {node.detail}
                      </p>
                      <p className="mt-2 font-mono text-[10px] text-[var(--fg-muted)]">
                        Linked: {node.linkedReq}
                      </p>
                    </div>

                    <div
                      className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--landing-card-border-subtle)] pt-3"
                      role="group"
                      aria-label={`Review ${node.title}`}
                    >
                      <button
                        type="button"
                        onClick={() => setStatus(node.id, "ACCEPTED")}
                        className="inline-flex min-h-8 items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-medium text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
                      >
                        <Check className="size-3 text-[var(--status-confirmed-fg)]" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus(node.id, "EDITED")}
                        className="inline-flex min-h-8 items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-medium text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
                      >
                        <PencilLine className="size-3 text-[var(--status-proposed-fg)]" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus(node.id, "REJECTED")}
                        className="inline-flex min-h-8 items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-medium text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
                      >
                        <X className="size-3 text-[var(--status-missing-fg)]" />
                        Reject
                      </button>
                    </div>
                  </article>
                </EditorialReveal>
              );
            })}
          </div>
          <p className="mt-4 text-[11px] text-[var(--fg-muted)]">
            Interactive client-side sample — proposals never convert into approved scope
            automatically.
          </p>
        </div>
      </section>

      {/* SECTION 12: VISUAL PREVIEW STUDIO */}
      <section className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              eyebrow="Visual Preview Studio"
              title="See the product"
              accent="before development begins."
              description="Instead of executing arbitrary AI-generated code, Precision validates versioned JSON page specs (visual-spec-v1) and renders them strictly through an allowlisted React component registry."
            />

            <div
              className="inline-flex rounded-lg border border-[var(--landing-panel-border)] bg-[var(--surface)] p-1"
              role="group"
              aria-label="Preview Studio mode"
            >
              <button
                type="button"
                onClick={() => setPreviewMode("rendered")}
                aria-pressed={previewMode === "rendered"}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition-colors",
                  previewMode === "rendered"
                    ? "bg-[var(--landing-cta-bg)] text-[var(--landing-cta-fg)]"
                    : "text-[var(--fg-secondary)] hover:text-[var(--fg)]",
                )}
              >
                <Eye className="size-3.5" aria-hidden="true" />
                <span>Allowlisted Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("schema")}
                aria-pressed={previewMode === "schema"}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition-colors",
                  previewMode === "schema"
                    ? "bg-[var(--landing-cta-bg)] text-[var(--landing-cta-fg)]"
                    : "text-[var(--fg-secondary)] hover:text-[var(--fg)]",
                )}
              >
                <Code2 className="size-3.5" aria-hidden="true" />
                <span>JSON Spec</span>
              </button>
            </div>
          </div>

          <EditorialReveal delay={0.08} className="mt-10">
            <div className="landing-panel-surface overflow-hidden rounded-2xl border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--landing-card-border-subtle)] bg-[var(--landing-panel-chrome)] px-5 py-3">
                <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--accent)]">
                  <Layers className="size-3.5" aria-hidden="true" />
                  <span>visual-spec-v1 · 1 root page + 23 nested allowlisted types</span>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                  No arbitrary code execution
                </span>
              </div>

              {previewMode === "rendered" ? (
                <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[200px_1fr]">
                  {/* Mock allowlisted sidebar */}
                  <div className="space-y-2 rounded-xl border border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/75 p-4 text-xs">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
                      Student Portal
                    </p>
                    <div className="rounded-md bg-[var(--accent-soft)] px-3 py-2 font-medium text-[var(--fg)]">
                      Overview
                    </div>
                    <div className="rounded-md px-3 py-2 text-[var(--fg-secondary)]">
                      Attendance
                    </div>
                    <div className="rounded-md px-3 py-2 text-[var(--fg-secondary)]">Marks</div>
                    <div className="rounded-md border border-dashed border-[var(--status-unclear-border)] px-3 py-2 text-[var(--status-unclear-fg)]">
                      Reports (TBC)
                    </div>
                  </div>

                  {/* Mock allowlisted main workspace */}
                  <div className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/80 p-4">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                          stat_card · Attendance
                        </p>
                        <p className="mt-2 font-display text-2xl text-[var(--fg)]">
                          Sample Metric Slot
                        </p>
                        <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                          Bound to confirmed requirement REQ-001
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/80 p-4">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                          stat_card · Marks
                        </p>
                        <p className="mt-2 font-display text-2xl text-[var(--fg)]">
                          Sample Metric Slot
                        </p>
                        <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                          Bound to confirmed requirement REQ-002
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/80 p-4">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                        table · Course Attendance Breakdown
                      </p>
                      <div className="mt-3 grid grid-cols-4 gap-2 border-b border-[var(--border)] pb-2 font-mono text-[10px] text-[var(--fg-muted)]">
                        <span>Course</span>
                        <span>Present</span>
                        <span>Total</span>
                        <span>Status</span>
                      </div>
                      <div className="mt-2 space-y-2 text-xs text-[var(--fg-secondary)]">
                        <div className="grid grid-cols-4 gap-2 rounded bg-[var(--surface-elevated)]/60 px-2 py-2">
                          <span>Placeholder Row A</span>
                          <span>—</span>
                          <span>—</span>
                          <span>To be confirmed</span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 rounded bg-[var(--surface-elevated)]/60 px-2 py-2">
                          <span>Placeholder Row B</span>
                          <span>—</span>
                          <span>—</span>
                          <span>To be confirmed</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <pre
                  tabIndex={0}
                  aria-label="Sample visual-spec-v1 JSON specification"
                  className="overflow-x-auto bg-[var(--landing-input-bg)] p-6 font-mono text-xs leading-relaxed text-[var(--fg)]"
                >
                  <code>{PREVIEW_SCHEMA_SNIPPET}</code>
                </pre>
              )}
            </div>
          </EditorialReveal>
        </div>
      </section>
    </>
  );
}
