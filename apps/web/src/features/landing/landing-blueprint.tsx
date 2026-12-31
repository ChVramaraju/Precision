"use client";

import { useState } from "react";
import { Check, Copy, Download, History, Layers, RotateCcw } from "lucide-react";
import {
  BLUEPRINT_ENTITIES,
  buildBriefJson,
  buildBriefMarkdown,
  SAMPLE_BRIEF_SECTIONS,
  SAMPLE_VERSION_HISTORY,
} from "./landing-data";
import { EditorialReveal, SectionHeading } from "./landing-motion";
import { cn } from "@/lib/utils";

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function LandingBlueprint() {
  const [copied, setCopied] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState<string | null>(null);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(buildBriefMarkdown());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      {/* SECTION 13: UNIFIED PROJECT BLUEPRINT */}
      <section className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Unified Project Blueprint"
            title="One blueprint."
            accent="Every important decision connected."
            description="No scattered docs, chat threads, or orphan spreadsheets. One living aggregate links the original request straight through to deliverables and version history."
            align="center"
          />

          <EditorialReveal delay={0.08} className="mt-12">
            <div className="landing-panel-surface mx-auto max-w-5xl rounded-2xl border p-6 sm:p-10">
              <div className="flex flex-col items-center gap-6">
                <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--landing-pill-border)] bg-[var(--landing-pill-bg)] px-5 py-2.5 font-display text-lg font-medium italic text-[var(--fg)] shadow-sm">
                  <Layers className="size-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>Unified Project Blueprint</span>
                </div>

                <div className="grid w-full gap-3 sm:grid-cols-2 md:grid-cols-5">
                  {BLUEPRINT_ENTITIES.map((entity, idx) => (
                    <div
                      key={entity}
                      className="flex flex-col items-center justify-center rounded-lg border border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/75 px-3 py-3.5 text-center"
                    >
                      <span className="font-mono text-[10px] text-[var(--accent)]">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="mt-1 text-xs font-medium leading-snug text-[var(--fg)]">
                        {entity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* SECTION 14: PROFESSIONAL BRIEF BUILDER (EXACT 9-SECTION BASELINE) */}
      <section className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              eyebrow="Brief Builder · 9-Section Baseline"
              title="From scattered information to a"
              accent="professional project brief."
              description="Review, edit, and export a clean handoff document. Unknowns remain transparently marked “To be confirmed” rather than filled with speculation."
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[var(--landing-panel-border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
              >
                {copied ? (
                  <Check
                    className="size-3.5 text-[var(--status-confirmed-fg)]"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                )}
                <span>{copied ? "Copied!" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    "precision-sample-brief.md",
                    buildBriefMarkdown(),
                    "text/markdown;charset=utf-8",
                  )
                }
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[var(--landing-panel-border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
              >
                <Download className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Markdown</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    "precision-sample-brief.json",
                    buildBriefJson(),
                    "application/json;charset=utf-8",
                  )
                }
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-[var(--landing-cta-bg)] px-3.5 text-xs font-semibold text-[var(--landing-cta-fg)] hover:bg-[var(--landing-cta-hover)]"
              >
                <Download className="size-3.5" aria-hidden="true" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          <EditorialReveal delay={0.08} className="mt-10">
            <div className="landing-panel-surface grid gap-4 rounded-2xl border p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
              {SAMPLE_BRIEF_SECTIONS.map((sec) => {
                const badge =
                  sec.status === "CONFIRMED"
                    ? "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]"
                    : sec.status === "UNCLEAR"
                      ? "border-dashed border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]"
                      : sec.status === "MISSING"
                        ? "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]"
                        : "border-dashed border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] text-[var(--status-proposed-fg)]";
                return (
                  <article
                    key={sec.index}
                    className="flex flex-col rounded-xl border border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/75 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[var(--accent)]">
                        {sec.index}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold",
                          badge,
                        )}
                      >
                        {sec.status}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-medium text-[var(--fg)]">
                      {sec.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
                      {sec.body}
                    </p>
                  </article>
                );
              })}
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* SECTION 15: VERSION HISTORY & DECISION CONTROL */}
      <section className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl items-start gap-12 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
          <div className="space-y-4">
            <SectionHeading
              eyebrow="Version History & Decisions"
              title="Every important change"
              accent="has context."
              description="Historical snapshots remain strictly read-only. Every accepted change captures actor, role, timestamp, rationale, and affected entity IDs. Restoring an earlier version creates a new snapshot."
            />
            {restoredNotice ? (
              <p
                role="status"
                className="rounded-lg border border-[var(--landing-pill-border)] bg-[var(--landing-pill-bg)] px-4 py-3 text-xs text-[var(--fg)]"
              >
                {restoredNotice}
              </p>
            ) : null}
          </div>

          <ol className="relative space-y-4 border-l border-[var(--landing-panel-border)] pl-6">
            {SAMPLE_VERSION_HISTORY.map((rec) => (
              <li key={rec.version} className="relative">
                <EditorialReveal>
                  <div className="landing-panel-surface relative rounded-xl border p-5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -left-[31px] top-6 size-3 rounded-full border-2 border-[var(--bg)]",
                        rec.isCurrent ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]",
                      )}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <History className="size-4 text-[var(--accent)]" aria-hidden="true" />
                        <span className="font-mono text-sm font-semibold text-[var(--fg)]">
                          {rec.version}
                        </span>
                        <span className="text-xs text-[var(--fg-muted)]">{rec.timestamp}</span>
                      </div>
                      {!rec.isCurrent ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRestoredNotice(
                              `Demo preview: restoring ${rec.version} would preserve ${rec.version} read-only and create a new v1.3 snapshot.`,
                            )
                          }
                          className="inline-flex min-h-8 items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-medium text-[var(--fg)] hover:bg-[var(--surface-elevated)]"
                        >
                          <RotateCcw className="size-3 text-[var(--accent)]" aria-hidden="true" />
                          <span>Restore as New Version</span>
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm font-medium text-[var(--fg)]">{rec.summary}</p>
                    <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                      <strong className="font-medium text-[var(--fg)]">
                        {rec.actor} ({rec.role}):
                      </strong>{" "}
                      {rec.rationale}
                    </p>
                    <p className="mt-2 font-mono text-[10px] text-[var(--fg-muted)]">
                      Affected: {rec.entities.join(" · ")}
                    </p>
                  </div>
                </EditorialReveal>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
