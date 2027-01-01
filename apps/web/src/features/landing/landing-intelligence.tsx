"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, HelpCircle, MessageSquareQuote, Sparkles } from "lucide-react";
import {
  analyzeSampleRequest,
  codePointRangeToUtf16,
  COLLEGE_SAMPLE_REQUEST,
} from "@/features/intro/sample-analyzer";
import { EditorialReveal, SectionHeading } from "./landing-motion";
import { cn } from "@/lib/utils";

const STATE_LEGEND = [
  {
    code: "CONFIRMED",
    label: "Confirmed",
    icon: CheckCircle2,
    border: "border-[var(--status-confirmed-border)]",
    bg: "bg-[var(--status-confirmed-bg)]",
    fg: "text-[var(--status-confirmed-fg)]",
    desc: "Explicitly supported by the original request or an authorized client decision.",
  },
  {
    code: "UNCLEAR",
    label: "Unclear",
    icon: HelpCircle,
    border: "border-dashed border-[var(--status-unclear-border)]",
    bg: "bg-[var(--status-unclear-bg)]",
    fg: "text-[var(--status-unclear-fg)]",
    desc: "Mentioned in the request, but scope, rules, or expected behavior need clarification.",
  },
  {
    code: "MISSING",
    label: "Missing",
    icon: AlertCircle,
    border: "border-[var(--status-missing-border)]",
    bg: "bg-[var(--status-missing-bg)]",
    fg: "text-[var(--status-missing-fg)]",
    desc: "Absent from the source request and decision record. Never auto-filled with guesses.",
  },
  {
    code: "PROPOSED",
    label: "Proposed (Separate)",
    icon: Sparkles,
    border: "border-dashed border-[var(--status-proposed-border)]",
    bg: "bg-[var(--status-proposed-bg)]",
    fg: "text-[var(--status-proposed-fg)]",
    desc: "AI recommendation held strictly apart from confirmed requirements until human review.",
  },
] as const;

export function LandingIntelligence() {
  const sample = analyzeSampleRequest(COLLEGE_SAMPLE_REQUEST);
  const [selectedId, setSelectedId] = useState("REQ-001");
  const active = sample.items.find((i) => i.id === selectedId) ?? sample.items[0];

  const [questionDraft, setQuestionDraft] = useState(
    "Should students be able to view their examination results online, download them, or both?",
  );
  const [questionApproved, setQuestionApproved] = useState(false);

  const highlightSpan = (() => {
    if (!active?.evidence) return null;
    const range = codePointRangeToUtf16(
      sample.rawText,
      active.evidence.startOffset,
      active.evidence.endOffset,
    );
    if (!range) return null;
    const [s, e] = range;
    if (sample.rawText.slice(s, e) !== active.evidence.exactQuote) return null;
    return { start: s, end: e, isUnclear: active.state === "UNCLEAR" };
  })();

  return (
    <>
      {/* SECTION 9: REQUIREMENT INTELLIGENCE */}
      <section className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Requirement Intelligence"
            title="Every requirement has a reason."
            accent="Every gap has a question."
            description="Precision enforces exactly three requirement states — CONFIRMED, UNCLEAR, and MISSING — while keeping AI suggestions cleanly separated as PROPOSED."
          />

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STATE_LEGEND.map((st, idx) => {
              const Icon = st.icon;
              return (
                <EditorialReveal key={st.code} delay={idx * 0.05}>
                  <article className={cn("h-full rounded-xl border p-5", st.border, st.bg)}>
                    <div
                      className={cn(
                        "flex items-center gap-2 font-mono text-xs font-semibold",
                        st.fg,
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span>{st.code}</span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[var(--fg)]">{st.label}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
                      {st.desc}
                    </p>
                  </article>
                </EditorialReveal>
              );
            })}
          </div>

          {/* Evidence-linked interactive example */}
          <EditorialReveal delay={0.1} className="mt-10">
            <div className="landing-panel-surface grid gap-6 rounded-2xl border p-6 sm:p-8 lg:grid-cols-[0.95fr_1.05fr]">
              <div className="space-y-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent)]">
                  Verbatim Original Source · Sample
                </p>
                <blockquote className="rounded-xl border border-[var(--landing-card-border-subtle)] bg-[var(--landing-input-bg)] p-5 font-display text-lg italic leading-relaxed text-[var(--fg)]">
                  &ldquo;
                  {highlightSpan ? (
                    <>
                      {sample.rawText.slice(0, highlightSpan.start)}
                      <mark
                        className={cn(
                          "rounded px-1 py-0.5 text-[var(--fg)]",
                          highlightSpan.isUnclear
                            ? "border-b-2 border-dashed border-[var(--status-unclear-border)] bg-[var(--status-unclear-hl)]"
                            : "border-b-2 border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-hl)]",
                        )}
                      >
                        {sample.rawText.slice(highlightSpan.start, highlightSpan.end)}
                      </mark>
                      {sample.rawText.slice(highlightSpan.end)}
                    </>
                  ) : (
                    sample.rawText
                  )}
                  &rdquo;
                </blockquote>
                <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
                  Select any extracted item to inspect its exact verified span. Items without a
                  source quote remain MISSING or PROPOSED — never auto-confirmed.
                </p>
              </div>

              <ul className="space-y-2.5">
                {sample.items.slice(0, 5).map((item) => {
                  const isSelected = item.id === active?.id;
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
                          isSelected
                            ? "border-[var(--focus-ring)] bg-[var(--landing-card-hover-bg)]"
                            : "border-[var(--landing-card-border-subtle)] bg-[var(--surface)]/70 hover:border-[var(--border-strong)]",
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
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* SECTION 10: CLARIFICATION INTELLIGENCE */}
      <section className="border-b border-[var(--landing-card-border-subtle)] py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:px-8">
          <SectionHeading
            eyebrow="Clarification Intelligence"
            title="Ask better questions"
            accent="before development begins."
            description="Rather than assuming answers on your client’s behalf, Precision turns each gap into a specific, editable question you can review and send."
          />

          <EditorialReveal delay={0.08}>
            <div className="landing-panel-surface rounded-2xl border p-6 sm:p-7">
              <div className="flex items-start gap-3 rounded-lg border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] p-4">
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0 text-[var(--status-missing-fg)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--status-missing-fg)]">
                    Missing Information
                  </p>
                  <p className="mt-1 text-sm font-medium text-[var(--fg)]">
                    Should students be able to access examination results through the portal?
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                <label
                  htmlFor="clarification-editor"
                  className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]"
                >
                  <MessageSquareQuote className="size-3.5" aria-hidden="true" />
                  <span>Suggested Clarification (Editable)</span>
                </label>
                <textarea
                  id="clarification-editor"
                  rows={3}
                  value={questionDraft}
                  onChange={(e) => {
                    setQuestionDraft(e.target.value);
                    setQuestionApproved(false);
                  }}
                  className="w-full resize-none rounded-lg border border-[var(--border-strong)] bg-[var(--landing-input-bg)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--fg)]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="rounded-full border border-dashed border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] px-3 py-1 font-mono text-[10px] font-semibold text-[var(--status-unclear-fg)]">
                    {questionApproved
                      ? "READY TO SEND · NO CLIENT ANSWER YET"
                      : "NEEDS REVIEW · AWAITING CLIENT"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuestionApproved((prev) => !prev)}
                    className="inline-flex min-h-9 items-center rounded-md border border-[var(--landing-panel-border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--fg)] transition-colors hover:bg-[var(--surface-elevated)]"
                  >
                    {questionApproved ? "Edit Question" : "Approve Question to Ask"}
                  </button>
                </div>
              </div>

              <p className="mt-4 text-[11px] leading-relaxed text-[var(--fg-muted)]">
                Sample UI interaction only — Precision never assumes or fabricates a client response
                automatically.
              </p>
            </div>
          </EditorialReveal>
        </div>
      </section>
    </>
  );
}
