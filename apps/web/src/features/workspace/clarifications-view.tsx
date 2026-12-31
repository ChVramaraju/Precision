"use client";

import { useState } from "react";
import { CheckCircle2, Plus, Send, Trash2 } from "lucide-react";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";
import { QUESTION_STATUS_LABELS, type QuestionStatus } from "./workspace-types";

export function ClarificationsView({ projectId }: { projectId: string }) {
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const addQuestion = useWorkspaceStore((s) => s.addCustomQuestion);
  const updateQuestion = useWorkspaceStore((s) => s.updateQuestion);
  const removeQuestion = useWorkspaceStore((s) => s.removeQuestion);

  const [newQ, setNewQ] = useState("");
  const [newReason, setNewReason] = useState("");
  const [newPriority, setNewPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("HIGH");
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});

  if (!project) return <ProjectNotFoundState />;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQ.trim()) return;
    addQuestion(project.id, {
      question: newQ,
      relatedId: project.requirements[0]?.id ?? "CUSTOM",
      reason: newReason,
      priority: newPriority,
    });
    setNewQ("");
    setNewReason("");
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Client Clarification Center"
        subtitle="Review drafted questions before sending. Never fabricates client answers — marking a question sent records manual status only (email delivery pending)."
      />

      {/* Add Custom Question */}
      <form onSubmit={handleAdd} className="ws-card space-y-3 rounded-2xl p-5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
          Add custom clarification question
        </p>
        <div className="grid gap-3 @[720px]/ws:grid-cols-[1.6fr_1fr_auto]">
          <div>
            <label htmlFor="custom-q" className="visually-hidden">
              Question text
            </label>
            <input
              id="custom-q"
              type="text"
              value={newQ}
              onChange={(e) => setNewQ(e.target.value)}
              placeholder="Write a clear question for the client…"
              className="min-h-10 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
            />
          </div>
          <div>
            <label htmlFor="custom-reason" className="visually-hidden">
              Reason for asking
            </label>
            <input
              id="custom-reason"
              type="text"
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              placeholder="Why it matters (optional)"
              className="min-h-10 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
            />
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Priority"
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as "HIGH" | "MEDIUM" | "LOW")}
              className="min-h-10 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
            >
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
            <button
              type="submit"
              className="ws-primary-cta inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </form>

      {/* Questions List */}
      <ul className="space-y-3">
        {project.clarifications.map((q) => {
          const answerVal = answerDrafts[q.id] ?? q.clientAnswer;
          return (
            <li key={q.id} className="ws-card space-y-3 rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    <span className="font-semibold text-[var(--accent)]">{q.id}</span>
                    <span className="text-[var(--fg-muted)]">Related: {q.relatedId}</span>
                    <span className="rounded border border-[var(--ws-border)] px-1.5 py-0.5 text-[var(--fg-secondary)]">
                      {q.priority}
                    </span>
                    <span className="rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2 py-0.5 text-[var(--fg)]">
                      {QUESTION_STATUS_LABELS[q.status]}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-[var(--fg)]">{q.question}</h2>
                  <p className="text-xs text-[var(--fg-secondary)]">{q.reason}</p>
                </div>

                <button
                  type="button"
                  onClick={() => removeQuestion(project.id, q.id)}
                  aria-label={`Remove ${q.id}`}
                  className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--status-missing-border)]/40 text-[var(--status-missing-fg)] hover:bg-[var(--status-missing-bg)]"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </div>

              {q.suggestedOptions.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {q.suggestedOptions.map((opt) => (
                    <span
                      key={opt}
                      className="rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--fg-secondary)]"
                    >
                      Option: {opt}
                    </span>
                  ))}
                </div>
              ) : null}

              {/* Lifecycle actions + Client Answer recording */}
              <div className="space-y-2.5 border-t border-[var(--ws-border)] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(["READY_TO_SEND", "SENT", "RESOLVED"] as QuestionStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateQuestion(project.id, q.id, { status: st })}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border-strong)] px-3 text-[11px] font-medium text-[var(--fg)] hover:bg-[var(--ws-panel-subtle)]"
                    >
                      {st === "SENT" ? (
                        <Send className="size-3 text-[var(--accent)]" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="size-3 text-[var(--accent)]" aria-hidden="true" />
                      )}
                      <span>
                        {st === "SENT"
                          ? "Mark Sent (manual)"
                          : `Mark ${QUESTION_STATUS_LABELS[st]}`}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <label htmlFor={`answer-${q.id}`} className="visually-hidden">
                    Record client answer for {q.id}
                  </label>
                  <input
                    id={`answer-${q.id}`}
                    type="text"
                    value={answerVal}
                    onChange={(e) =>
                      setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Record verbatim client response when received…"
                    className="min-h-9 min-w-[220px] flex-1 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateQuestion(project.id, q.id, {
                        clientAnswer: answerVal,
                        status: answerVal.trim() ? "ANSWERED" : q.status,
                      })
                    }
                    className="ws-primary-cta min-h-9 rounded-full px-4 text-xs font-semibold"
                  >
                    Record Answer
                  </button>
                </div>
              </div>
            </li>
          );
        })}
        {project.clarifications.length === 0 ? (
          <li className="ws-card rounded-2xl border-dashed p-8 text-center text-xs text-[var(--fg-secondary)]">
            No open clarification questions yet.
          </li>
        ) : null}
      </ul>
    </div>
  );
}
