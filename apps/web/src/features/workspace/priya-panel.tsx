"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AudioLines, Mic, MicOff, Send, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "./workspace-store";
import type { WorkspaceProject } from "./workspace-types";

type VoiceState =
  | "idle"
  | "listening"
  | "processing"
  | "speaking"
  | "muted"
  | "permission-denied"
  | "connection-error";

interface PriyaPanelProps {
  activeProject: WorkspaceProject | undefined;
  pathname: string;
  onClose?: () => void;
  className?: string;
}

/**
 * Renders inline **bold** and `code` emphasis declaratively in React (zero dangerouslySetInnerHTML).
 */
function renderInlineEmphasis(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--fg)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-1 py-0.5 font-mono text-[12px] text-[var(--accent)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

/**
 * Lightweight structured message formatter supporting paragraphs, bulleted lists,
 * numbered lists, and **bold** emphasis for comfortable long-form assistant replies.
 */
export function FormattedPriyaMessage({ content, isUser }: { content: string; isUser?: boolean }) {
  if (isUser) {
    return <p className="whitespace-pre-wrap break-words">{content}</p>;
  }

  const blocks = content.split(/\n{2,}/).filter((b) => b.trim().length > 0);
  return (
    <div className="space-y-2.5">
      {blocks.map((block, bIdx) => {
        const lines = block.split("\n").map((l) => l.trim());
        const isBullet = lines.every((l) => l.startsWith("- ") || l.startsWith("• "));
        const isOrdered = lines.every((l) => /^\d+\.\s/.test(l));

        if (isBullet) {
          return (
            <ul key={bIdx} className="list-disc space-y-1.5 ps-5">
              {lines.map((line, i) => (
                <li key={i} className="break-words">
                  {renderInlineEmphasis(line.replace(/^[-•]\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }

        if (isOrdered) {
          return (
            <ol key={bIdx} className="list-decimal space-y-1.5 ps-5">
              {lines.map((line, i) => (
                <li key={i} className="break-words">
                  {renderInlineEmphasis(line.replace(/^\d+\.\s+/, ""))}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={bIdx} className="whitespace-pre-wrap break-words">
            {renderInlineEmphasis(block)}
          </p>
        );
      })}
    </div>
  );
}

export function buildContextualPriyaReply(
  prompt: string,
  project: WorkspaceProject | undefined,
  pathname: string,
): string {
  const lower = prompt.toLowerCase();
  if (!project) {
    return [
      "You don't have an active project selected yet.",
      "Click **Create New Project** to paste a verbatim client request and generate traceable requirements.",
      "(Interactive demo — live AI backend pending.)",
    ].join("\n\n");
  }

  const confirmed = project.requirements.filter((r) => r.state === "CONFIRMED");
  const unclear = project.requirements.filter((r) => r.state === "UNCLEAR");
  const missing = project.requirements.filter((r) => r.state === "MISSING");
  const openQs = project.clarifications.filter(
    (q) => q.status !== "ANSWERED" && q.status !== "RESOLVED",
  );
  const proposedArch = project.architecture.filter((a) => a.status === "PROPOSED");
  const editedBrief = project.briefSections.filter((s) => s.manuallyEdited).length;

  if (lower.includes("missing") || lower.includes("gap")) {
    const items = missing.map((r) => `- **${r.id} — ${r.title}:** ${r.description}`);
    return [
      `**${project.name}** currently has **${missing.length} MISSING** requirement(s) that were not specified in the original client request.`,
      items.length > 0 ? items.join("\n") : "- No missing items are currently flagged.",
      "**Recommended next steps:**\n1. Open **Requirements** to review downstream impact.\n2. Approve or edit matching questions in **Clarifications**.\n3. Record verified client answers before promoting anything into official scope.",
      "(Interactive demo — live LLM pending.)",
    ].join("\n\n");
  }

  if (lower.includes("question") || lower.includes("clarif")) {
    const items = openQs.slice(0, 4).map((q) => `- **${q.id} (${q.priority}):** ${q.question}`);
    return [
      `There are **${openQs.length} open clarification question(s)** and **${unclear.length} UNCLEAR requirement(s)** in **${project.name}**.`,
      items.length > 0 ? items.join("\n") : "- All questions are answered or resolved.",
      "Remember: drafted questions are never marked sent automatically, and client answers are never fabricated.",
      "(Interactive demo — email delivery & live LLM pending.)",
    ].join("\n\n");
  }

  if (lower.includes("arch") || lower.includes("module") || lower.includes("portal")) {
    const items = proposedArch.map((a) => `- **${a.kind} — ${a.name}:** ${a.summary}`);
    return [
      `**${project.name}** has **${proposedArch.length} proposed architecture item(s)** held strictly separate from confirmed scope:`,
      items.length > 0 ? items.join("\n") : "- No unreviewed architecture proposals remain.",
      "Open **Architecture** to Accept, Mark Edited, or Reject each proposal individually, or inspect sample wireframes inside **Preview Studio**.",
      "(Interactive demo — live LLM pending.)",
    ].join("\n\n");
  }

  if (lower.includes("brief") || lower.includes("export")) {
    return [
      `The **9-section brief baseline** for **${project.name}** tracks **${editedBrief}** manually edited section(s) protected from silent overwrite.`,
      "- **Brief Builder:** Edit and save any section to append a new version snapshot.\n- **Deliverables:** Official checklist includes approved items only.\n- **Export Center:** Copy Markdown or download `.md` / `.json` directly.",
      "(Interactive demo — PDF/DOCX deferred to a later phase.)",
    ].join("\n\n");
  }

  const routeLabel = pathname.split("/").pop() || "overview";
  return [
    `Here is a full snapshot for **${project.name}** (viewing **${routeLabel}**):`,
    `- **CONFIRMED (${confirmed.length}):** Grounded in verified UNICODE_CODEPOINT source spans.\n- **UNCLEAR (${unclear.length}):** Mentioned in the request but needing stakeholder detail.\n- **MISSING (${missing.length}):** Important omissions not yet specified.\n- **Open Clarifications (${openQs.length}):** Draft or ready-to-send questions.`,
    `**Proposed architecture:** ${proposedArch.length} item(s) await explicit Accept / Edit / Reject review before becoming official scope.`,
    "**Suggested next actions:**\n1. Review flagged gaps in **Requirements**.\n2. Finalize stakeholder questions in **Clarifications**.\n3. Verify traceability in **Blueprint**, then export your brief.",
    "(Interactive demo — live AI & voice backend pending.)",
  ].join("\n\n");
}

/**
 * Official Priya AI Assistant panel.
 * Uses the EXACT canonical portrait (`/images/priya-portrait.jpg`) in a compact identity
 * header so the conversation thread owns the majority of vertical panel space with
 * comfortable 14.5px typography, rich multi-paragraph formatting, and smooth scrolling.
 */
export function PriyaPanel({ activeProject, pathname, onClose, className }: PriyaPanelProps) {
  const messages = useWorkspaceStore((s) => s.priyaMessages);
  const addMessage = useWorkspaceStore((s) => s.addPriyaMessage);
  const inputId = useId();

  const [draft, setDraft] = useState("");
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [muted, setMuted] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const nearBottomRef = useRef(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 96;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages.length]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const stopMic = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const handleVoicePress = async () => {
    if (muted) {
      setVoiceState("muted");
      return;
    }
    if (voiceState === "listening") {
      stopMic();
      setVoiceState("processing");
      window.setTimeout(() => {
        nearBottomRef.current = true;
        addMessage(
          "assistant",
          "Microphone capture stopped cleanly.\n\nLive speech-to-text and Priya voice synthesis are not connected in this environment yet — you can type any question below for structured, project-aware guidance.",
        );
        setVoiceState("connection-error");
      }, 650);
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setVoiceState("connection-error");
      nearBottomRef.current = true;
      addMessage(
        "assistant",
        "Voice microphone API is unavailable in this browser context. You can continue chatting with Priya using the text composer below.",
      );
      return;
    }

    try {
      setVoiceState("listening");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
    } catch {
      setVoiceState("permission-denied");
      nearBottomRef.current = true;
      addMessage(
        "assistant",
        "Microphone permission was denied or no audio input device was found. Allow microphone access in your browser settings, or continue in text mode below.",
      );
    }
  };

  const sendMessage = (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    setDraft("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    nearBottomRef.current = true;
    addMessage("user", text);
    const reply = buildContextualPriyaReply(text, activeProject, pathname);
    window.setTimeout(() => {
      addMessage("assistant", reply);
    }, 160);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(draft);
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      // IME-safe enter submission (also catches Safari out-of-order keyCode 229)
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      sendMessage(draft);
    }
  };

  const voiceLabels: Record<VoiceState, string> = {
    idle: "Idle · Tap to talk",
    listening: "Listening… tap to finish",
    processing: "Processing audio…",
    speaking: "Priya is speaking…",
    muted: "Microphone muted",
    "permission-denied": "Mic access denied",
    "connection-error": "Voice backend pending",
  };

  const voiceToneClass: Record<VoiceState, string> = {
    idle: "text-[var(--fg-secondary)]",
    listening: "text-[#e845c4] font-semibold",
    processing: "text-[var(--accent)] font-medium",
    speaking: "text-[var(--status-confirmed-fg)] font-medium",
    muted: "text-[var(--status-missing-fg)] font-medium",
    "permission-denied": "text-[var(--status-missing-fg)] font-medium",
    "connection-error": "text-[var(--status-unclear-fg)] font-medium",
  };

  return (
    <aside
      aria-label="Priya AI Assistant"
      className={cn(
        "flex h-full min-h-0 flex-col border-s border-[var(--ws-border)] bg-[var(--ws-priya-bg)] backdrop-blur-md",
        className,
      )}
    >
      {/* 1. Compact Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--ws-border)] px-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fg)]">
          <AudioLines className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <span>Precision Assistant</span>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Minimize Priya assistant"
            className="inline-flex size-8 items-center justify-center rounded-full border border-[var(--ws-border)] text-[var(--fg-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--fg)]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* 2. Compact Priya Identity Card (preserves exact canonical portrait while maximizing chat space) */}
      <div className="flex shrink-0 items-center gap-3.5 border-b border-[var(--ws-border)] px-4 py-3.5">
        <div className="relative h-[82px] w-[72px] shrink-0 overflow-hidden rounded-2xl border border-[var(--ws-border-strong)] bg-[#1b051e]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/priya-portrait.jpg"
            alt="Priya — Official Precision AI Assistant"
            className="h-full w-full object-cover object-top"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-xl font-medium leading-none text-[var(--fg)]">
              Priya
            </span>
            <Sparkles className="size-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          </div>
          <p className="text-xs text-[var(--fg-secondary)]">Your Precision Assistant</p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-[var(--status-unclear-border)]"
            />
            <span>Demo · AI &amp; voice pending</span>
          </span>
        </div>
      </div>

      {/* 3. Spacious Conversation Thread (owns majority of vertical panel height!) */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        data-testid="priya-conversation"
        role="region"
        tabIndex={0}
        aria-live="polite"
        aria-label="Conversation history with Priya"
        className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-4 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)]"
      >
        {messages.map((m) => (
          <article
            key={m.id}
            data-role={m.role}
            className={cn(
              "rounded-2xl px-4 py-3.5 text-[14.5px] leading-[1.64]",
              m.role === "assistant"
                ? "border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] text-[var(--fg)] shadow-sm"
                : "ms-7 bg-[var(--primary)] text-[var(--primary-fg)]",
            )}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-medium opacity-75">
              <span>{m.role === "assistant" ? "Priya" : "You"}</span>
              <span className="font-mono text-[10px]">{m.timestamp}</span>
            </div>
            <FormattedPriyaMessage content={m.content} isUser={m.role === "user"} />
          </article>
        ))}
      </div>

      {/* 4. Compact Voice Interaction Strip */}
      <div className="shrink-0 border-t border-[var(--ws-border)] bg-[var(--ws-panel-subtle)]/60 px-4 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={handleVoicePress}
              aria-label={voiceLabels[voiceState]}
              aria-pressed={voiceState === "listening"}
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full border transition-all",
                voiceState === "listening"
                  ? "border-[#ffd27a] bg-gradient-to-br from-[#e845c4] to-[#ffae42] text-[#fff6e2] shadow-[0_0_18px_rgba(232,69,196,0.5)]"
                  : voiceState === "muted" || voiceState === "permission-denied"
                    ? "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]"
                    : "border-[#ffd27a]/65 bg-gradient-to-br from-[#6d1f66] to-[#301434] text-[#fff6e2] hover:brightness-110",
              )}
            >
              {muted ? (
                <MicOff className="size-4" aria-hidden="true" />
              ) : (
                <Mic className="size-4" aria-hidden="true" />
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <div className="flex h-3.5 items-center gap-0.5" aria-hidden="true">
                  {[0.4, 0.8, 1, 0.65].map((h, i) => (
                    <span
                      key={i}
                      className={cn(
                        "w-0.5 rounded-full bg-[var(--accent)]",
                        voiceState === "listening" ||
                          voiceState === "processing" ||
                          voiceState === "speaking"
                          ? "priya-eq-bar opacity-90"
                          : "opacity-40",
                      )}
                      style={{
                        height: `${Math.round(h * 14)}px`,
                        animationDelay: `${i * 0.12}s`,
                      }}
                    />
                  ))}
                </div>
                <span className={cn("truncate text-xs", voiceToneClass[voiceState])}>
                  {voiceLabels[voiceState]}
                </span>
              </div>
              <p className="font-mono text-[9.5px] text-[var(--fg-muted)]">Voice controls</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (next) {
                stopMic();
                setVoiceState("muted");
              } else {
                setVoiceState("idle");
              }
            }}
            aria-label={muted ? "Unmute microphone" : "Mute microphone"}
            aria-pressed={muted}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] px-2.5 text-[11px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]"
          >
            {muted ? (
              <MicOff className="size-3.5 text-[var(--status-missing-fg)]" aria-hidden="true" />
            ) : (
              <Mic className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
            )}
            <span>{muted ? "Muted" : "Mute"}</span>
          </button>
        </div>
      </div>

      {/* 5. Always-Visible Comfortable Multiline Text Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 space-y-1.5 border-t border-[var(--ws-border)] p-3.5"
      >
        <div className="flex items-end gap-2">
          <label htmlFor={inputId} className="visually-hidden">
            Ask Priya about your active project
          </label>
          <textarea
            ref={textareaRef}
            id={inputId}
            rows={2}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              e.currentTarget.style.height = "auto";
              e.currentTarget.style.height = `${Math.min(120, e.currentTarget.scrollHeight)}px`;
            }}
            onKeyDown={handleComposerKeyDown}
            placeholder="Ask Priya about missing items, questions, or briefs…"
            className="max-h-[120px] min-h-[48px] flex-1 resize-none rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-3.5 py-2.5 text-[14px] leading-snug text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message to Priya"
            className="ws-primary-cta inline-flex size-11 shrink-0 items-center justify-center rounded-xl transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="px-1 text-[10.5px] text-[var(--fg-muted)]">
          Press{" "}
          <kbd className="rounded border border-[var(--ws-border)] px-1 font-mono text-[9.5px]">
            Enter
          </kbd>{" "}
          to send ·{" "}
          <kbd className="rounded border border-[var(--ws-border)] px-1 font-mono text-[9.5px]">
            Shift+Enter
          </kbd>{" "}
          for new line
        </p>
      </form>
    </aside>
  );
}
