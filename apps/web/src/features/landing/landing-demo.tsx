"use client";

import { useMemo, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { PrecisionGlyph } from "@/components/brand/precision-mark";
import {
  analyzeSampleRequest,
  codePointRangeToUtf16,
  COLLEGE_SAMPLE_REQUEST,
  type SampleItem,
} from "@/features/intro/sample-analyzer";
import { EditorialReveal, SectionHeading } from "./landing-motion";
import { cn } from "@/lib/utils";

type DemoTab = "source" | "classifications" | "questions" | "blueprint";

function HighlightedQuote({ text, active }: { text: string; active: SampleItem | undefined }) {
  if (!active?.evidence) return <span>{text}</span>;
  const range = codePointRangeToUtf16(text, active.evidence.startOffset, active.evidence.endOffset);
  if (!range) return <span>{text}</span>;
  const [start, end] = range;
  if (text.slice(start, end) !== active.evidence.exactQuote) return <span>{text}</span>;
  const isUnclear = active.state === "UNCLEAR";
  return (
    <>
      {text.slice(0, start)}
      <mark
        className={cn(
          "rounded px-1 py-0.5 text-[var(--fg)]",
          isUnclear
            ? "border-b-2 border-dashed border-[var(--status-unclear-border)] bg-[var(--status-unclear-hl)]"
            : "border-b-2 border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-hl)]",
        )}
      >
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}

export function LandingDemo() {
  const [draft, setDraft] = useState(COLLEGE_SAMPLE_REQUEST);
  const [submitted, setSubmitted] = useState(COLLEGE_SAMPLE_REQUEST);
  const [activeTab, setActiveTab] = useState<DemoTab>("classifications");
  const [selectedId, setSelectedId] = useState("REQ-001");

  const result = useMemo(() => analyzeSampleRequest(submitted), [submitted]);
  const activeItem = result.items.find((i) => i.id === selectedId) ?? result.items[0];

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSubmitted(trimmed);
    const next = analyzeSampleRequest(trimmed);
    setSelectedId(next.items[0]?.id ?? "");
    setActiveTab("classifications");
  }

  return (
    <section
      id="product-preview"
      className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Interactive Product Demonstration"
          title="Test the workflow on a"
          accent="live sample request."
          description="Edit or paste any project request below to explore deterministic client-side classification, verified source spans, missing decisions, and structured output."
          align="center"
        />

        <EditorialReveal delay={0.08} className="mt-10">
          <div className="landing-panel-surface overflow-hidden rounded-2xl border shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--landing-card-border-subtle)] bg-[var(--landing-panel-chrome)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <PrecisionGlyph size={16} tone="auto" />
                <span className="font-display text-base font-medium italic text-[var(--fg)]">
                  Precision Interactive Sample
                </span>
              </div>
              <span className="rounded-full border border-[var(--landing-pill-border)] bg-[var(--landing-pill-bg)] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--accent)]">
                Client-side demo · No live LLM connected
              </span>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-3 border-b border-[var(--landing-card-border-subtle)] p-5 sm:p-6"
            >
              <label
                htmlFor="idea-input"
                className="block text-xs font-medium text-[var(--fg-secondary)]"
              >
                Describe your project idea or paste a client request
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <textarea
                  id="idea-input"
                  rows={3}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Describe your project idea..."
                  className="w-full resize-none rounded-lg border border-[var(--border-strong)] bg-[var(--landing-input-bg)] px-3.5 py-2.5 text-sm leading-snug text-[var(--fg)] placeholder:text-[var(--fg-muted)]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#431C4A] px-5 text-xs font-semibold text-[#FCF9F5] transition-colors hover:bg-[#5B2464] disabled:opacity-50 sm:self-end"
                >
                  <Send className="size-3.5 text-[#FFD27A]" aria-hidden="true" />
                  <span>Analyze Sample</span>
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                Original source preserved verbatim:{" "}
                <span className="text-[var(--fg)]">
                  &ldquo;
                  <HighlightedQuote text={result.rawText} active={activeItem} />
                  &rdquo;
                </span>
              </p>
            </form>

            {/* Tabs */}
            <div
              role="tablist"
              aria-label="Sample output views"
              className="flex flex-wrap gap-1 border-b border-[var(--landing-card-border-subtle)] px-5 pt-3"
            >
              {(
                [
                  { id: "source", label: "Original Source" },
                  { id: "classifications", label: "Classifications" },
                  { id: "questions", label: "Missing & Questions" },
                  { id: "blueprint", label: "Blueprint Output" },
                ] as const
              ).map((tab) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "border-b-2 px-3.5 py-2.5 text-xs font-medium transition-colors",
                      isSelected
                        ? "border-[var(--accent)] text-[var(--fg)]"
                        : "border-transparent text-[var(--fg-secondary)] hover:text-[var(--fg)]",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="p-5 sm:p-6">
              {activeTab === "source" ? (
                <div className="rounded-xl border border-[var(--landing-card-border-subtle)] bg-[var(--landing-input-bg)] p-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
                    Immutable Verbatim Record
                  </p>
                  <p className="mt-2 font-display text-lg italic leading-relaxed text-[var(--fg)]">
                    &ldquo;{result.rawText}&rdquo;
                  </p>
                  <p className="mt-3 font-mono text-[11px] text-[var(--fg-muted)]">
                    Length: {Array.from(result.rawText).length} Unicode codepoints · Unmodified
                  </p>
                </div>
              ) : activeTab === "classifications" ? (
                <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
                  <ul className="space-y-2.5">
                    {result.items.map((item) => {
                      const active = item.id === activeItem?.id;
                      const badge =
                        item.state === "CONFIRMED"
                          ? "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]"
                          : item.state === "UNCLEAR"
                            ? "border-dashed border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]"
                            : "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]";
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            className={cn(
                              "w-full rounded-lg border px-4 py-3 text-left transition-colors",
                              active
                                ? "border-[var(--focus-ring)] bg-[var(--landing-card-hover-bg)]"
                                : "border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/75 hover:border-[var(--border-strong)]",
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[var(--fg)] sm:text-sm">
                                {item.title}
                              </span>
                              <span
                                className={cn(
                                  "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold",
                                  badge,
                                )}
                              >
                                {item.state}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[var(--fg-secondary)]">{item.detail}</p>
                            {item.evidence ? (
                              <p className="mt-1 font-mono text-[10px] text-[var(--accent)]">
                                [{item.evidence.startOffset}, {item.evidence.endOffset}){" "}
                                {item.evidence.offsetUnit}
                              </p>
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="rounded-xl border border-dashed border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] p-4">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--status-proposed-fg)]">
                      PROPOSED (Separate from Scope)
                    </p>
                    <ul className="mt-3 space-y-2.5 text-xs text-[var(--fg-secondary)]">
                      {result.proposals.map((prop) => (
                        <li key={prop.id} className="flex items-start gap-2">
                          <Sparkles
                            className="mt-0.5 size-3.5 shrink-0 text-[var(--status-proposed-fg)]"
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="font-semibold text-[var(--fg)]">
                              {prop.title}:
                            </strong>{" "}
                            {prop.rationale}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : activeTab === "questions" ? (
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="space-y-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--status-missing-fg)]">
                      Missing Dimensions
                    </p>
                    {result.items
                      .filter((i) => i.state === "MISSING")
                      .map((m) => (
                        <div
                          key={m.id}
                          className="rounded-lg border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] p-3.5"
                        >
                          <p className="text-xs font-semibold text-[var(--fg)]">{m.title}</p>
                          <p className="mt-1 text-xs text-[var(--fg-secondary)]">{m.detail}</p>
                        </div>
                      ))}
                  </div>
                  <div className="space-y-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
                      Prioritized Client Questions
                    </p>
                    <ol className="space-y-2">
                      {result.questions.map((q, idx) => (
                        <li
                          key={q}
                          className="flex gap-2.5 rounded-lg border border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/75 p-3.5 text-xs text-[var(--fg)]"
                        >
                          <span className="font-mono font-semibold text-[var(--accent)]">
                            {idx + 1}.
                          </span>
                          <span>{q}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              ) : (
                <pre
                  tabIndex={0}
                  aria-label="Sample Blueprint JSON output"
                  className="overflow-x-auto rounded-xl border border-[var(--landing-card-border-subtle)] bg-[var(--landing-input-bg)] p-5 font-mono text-xs leading-relaxed text-[var(--fg)]"
                >
                  <code>
                    {JSON.stringify(
                      {
                        mode: "client-side-deterministic-sample",
                        confirmed: result.items.filter((i) => i.state === "CONFIRMED"),
                        unclear: result.items.filter((i) => i.state === "UNCLEAR"),
                        missing: result.items.filter((i) => i.state === "MISSING"),
                        proposals_held_separate: result.proposals,
                        clarification_questions: result.questions,
                      },
                      null,
                      2,
                    )}
                  </code>
                </pre>
              )}
            </div>
          </div>
        </EditorialReveal>
      </div>
    </section>
  );
}
