"use client";

import { useState } from "react";
import { CheckCircle2, PencilLine, Plus, RotateCcw, Send, Sparkles, Trash2 } from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";
import { invalidatePrecisionProjectQueries } from "@/lib/api/precision-query";
import { cn } from "@/lib/utils";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";
import { QUESTION_STATUS_LABELS, type QuestionStatus } from "./workspace-types";

export function ClarificationsView({ projectId }: { projectId: string }) {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const addQuestion = useWorkspaceStore((s) => s.addCustomQuestion);
  const updateQuestion = useWorkspaceStore((s) => s.updateQuestion);
  const removeQuestion = useWorkspaceStore((s) => s.removeQuestion);

  const [newQ, setNewQ] = useState("");
  const [newReason, setNewReason] = useState("");
  const [newPriority, setNewPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("HIGH");
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [notice, setNotice] = useState<{ tone: "status" | "error"; text: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQ, setEditQ] = useState("");
  const [editReason, setEditReason] = useState("");
  const [editPriority, setEditPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("MEDIUM");

  if (!project) return <ProjectNotFoundState />;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQ.trim()) return;
    setNotice(null);
    if (dataMode === "live") {
      try {
        const extKey = `Q-${String(project.clarifications.length + 1).padStart(2, "0")}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
        await precisionApi.createClarification(project.id, {
          external_key: extKey,
          question_text: newQ.trim(),
          reason: newReason.trim() || "Custom question added by reviewer.",
          priority: newPriority,
          origin: "USER_CUSTOM",
        });
        await invalidatePrecisionProjectQueries(project.id);
        setNewQ("");
        setNewReason("");
        setNotice({ tone: "status", text: `Saved question ${extKey} to PostgreSQL.` });
      } catch (err) {
        setNotice({
          tone: "error",
          text: err instanceof Error ? err.message : "Could not save question.",
        });
      }
      return;
    }
    addQuestion(project.id, {
      question: newQ,
      relatedId: project.requirements[0]?.id ?? "CUSTOM",
      reason: newReason,
      priority: newPriority,
    });
    setNewQ("");
    setNewReason("");
  };

  const handleStatusChange = async (qId: string, hasAnswer: boolean, st: QuestionStatus) => {
    setNotice(null);
    if (st === "RESOLVED" && !hasAnswer) {
      setNotice({
        tone: "error",
        text: "Record a verbatim client answer before marking a clarification question Resolved.",
      });
      return;
    }
    if (dataMode === "live") {
      try {
        await precisionApi.updateClarification(project.id, qId, { status: st });
        await invalidatePrecisionProjectQueries(project.id);
        setNotice({
          tone: "status",
          text: `Updated question status to ${QUESTION_STATUS_LABELS[st]}.`,
        });
      } catch (err) {
        setNotice({
          tone: "error",
          text: err instanceof Error ? err.message : "Could not update question status.",
        });
      }
      return;
    }
    updateQuestion(project.id, qId, { status: st });
  };

  const handleRecordAnswer = async (qId: string, rawAnswer: string) => {
    const trimmed = rawAnswer.trim();
    if (!trimmed) {
      setNotice({
        tone: "error",
        text: "Enter the client's response text before recording an answer.",
      });
      return;
    }
    setNotice(null);
    if (dataMode === "live") {
      try {
        await precisionApi.updateClarification(project.id, qId, {
          status: "ANSWERED",
          client_answer: trimmed,
          answer_actor: project.owner || "Workspace Member",
          answer_role: "OWNER",
        });
        await invalidatePrecisionProjectQueries(project.id);
        setNotice({ tone: "status", text: "Client answer persisted to PostgreSQL." });
      } catch (err) {
        setNotice({
          tone: "error",
          text: err instanceof Error ? err.message : "Could not record answer.",
        });
      }
      return;
    }
    updateQuestion(project.id, qId, { clientAnswer: trimmed, status: "ANSWERED" });
  };

  const handleSaveEdit = async (qId: string) => {
    if (!editQ.trim()) return;
    setNotice(null);
    if (dataMode === "live") {
      try {
        await precisionApi.updateClarification(project.id, qId, {
          question_text: editQ.trim(),
          reason: editReason.trim(),
          priority: editPriority,
        });
        await invalidatePrecisionProjectQueries(project.id);
        setEditingId(null);
        setNotice({ tone: "status", text: "Question updated in PostgreSQL." });
      } catch (err) {
        setNotice({
          tone: "error",
          text: err instanceof Error ? err.message : "Could not edit question.",
        });
      }
      return;
    }
    updateQuestion(project.id, qId, {
      question: editQ.trim(),
      reason: editReason.trim(),
      priority: editPriority,
    });
    setEditingId(null);
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Client Clarification Center"
        subtitle="Review drafted questions before sending. Never fabricates client answers — unanswered questions cannot be marked Resolved, and marking Sent records manual status only (email delivery blocked pending SMTP)."
        actions={
          dataMode === "live" ? (
            <button
              type="button"
              disabled={isGenerating}
              onClick={async () => {
                if (isGenerating) return;
                setIsGenerating(true);
                setNotice(null);
                try {
                  const res = await precisionApi.generateClarificationsAi(project.id);
                  await invalidatePrecisionProjectQueries(project.id);
                  setNotice({
                    tone: "status",
                    text: `Generated ${res.persisted_count} clarification question(s) via ${res.provider} (${res.model}) for human review.`,
                  });
                } catch (err) {
                  setNotice({
                    tone: "error",
                    text: err instanceof Error ? err.message : "Could not generate clarifications.",
                  });
                } finally {
                  setIsGenerating(false);
                }
              }}
              className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold disabled:opacity-50"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>{isGenerating ? "Generating…" : "Generate Questions (AI)"}</span>
            </button>
          ) : undefined
        }
      />

      {notice ? (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={cn(
            "rounded-xl border px-4 py-2 text-xs",
            notice.tone === "error"
              ? "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]"
              : "border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] text-[var(--status-proposed-fg)]",
          )}
        >
          {notice.text}
        </p>
      ) : null}

      {/* Add Custom Question */}
      <form onSubmit={(e) => void handleAdd(e)} className="ws-card space-y-3 rounded-2xl p-5">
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
          const hasSavedAnswer = q.clientAnswer.trim().length > 0;
          return (
            <li key={q.id} className="ws-card space-y-3 rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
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
                  {editingId === q.id ? (
                    <div className="space-y-2 pt-2">
                      <input
                        type="text"
                        aria-label="Edit question text"
                        value={editQ}
                        onChange={(e) => setEditQ(e.target.value)}
                        className="min-h-9 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
                      />
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          aria-label="Edit question reason"
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          placeholder="Reason for asking"
                          className="min-h-9 min-w-[200px] flex-1 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
                        />
                        <select
                          aria-label="Edit question priority"
                          value={editPriority}
                          onChange={(e) =>
                            setEditPriority(e.target.value as "HIGH" | "MEDIUM" | "LOW")
                          }
                          className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
                        >
                          <option value="HIGH">High</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="LOW">Low</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(q.id)}
                          className="ws-primary-cta min-h-9 rounded-full px-4 text-xs font-semibold"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-9 rounded-full border border-[var(--ws-border)] px-3 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h2 className="text-sm font-semibold text-[var(--fg)]">{q.question}</h2>
                      <p className="text-xs text-[var(--fg-secondary)]">{q.reason}</p>
                    </>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(q.id);
                      setEditQ(q.question);
                      setEditReason(q.reason);
                      setEditPriority(q.priority);
                    }}
                    aria-label={`Edit ${q.id}`}
                    className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--ws-border)] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
                  >
                    <PencilLine className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeQuestion(project.id, q.id)}
                    aria-label={`Remove ${q.id}`}
                    className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--status-missing-border)]/40 text-[var(--status-missing-fg)] hover:bg-[var(--status-missing-bg)]"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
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
                  {(["READY_TO_SEND", "SENT", "RESOLVED"] as QuestionStatus[]).map((st) => {
                    const blocked = st === "RESOLVED" && !hasSavedAnswer;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={blocked}
                        title={
                          blocked
                            ? "Record a client answer first — unanswered questions cannot be marked Resolved"
                            : undefined
                        }
                        onClick={() => void handleStatusChange(q.id, hasSavedAnswer, st)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border-strong)] px-3 text-[11px] font-medium text-[var(--fg)] hover:bg-[var(--ws-panel-subtle)] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {st === "SENT" ? (
                          <Send className="size-3 text-[var(--accent)]" aria-hidden="true" />
                        ) : (
                          <CheckCircle2
                            className="size-3 text-[var(--accent)]"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {st === "SENT"
                            ? "Mark Sent (manual)"
                            : `Mark ${QUESTION_STATUS_LABELS[st]}`}
                        </span>
                      </button>
                    );
                  })}
                  {q.status === "RESOLVED" || q.status === "ANSWERED" ? (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(q.id, hasSavedAnswer, "READY_TO_SEND")}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border)] px-3 text-[11px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]"
                    >
                      <RotateCcw className="size-3" aria-hidden="true" />
                      <span>Reopen</span>
                    </button>
                  ) : null}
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
                    disabled={!answerVal.trim()}
                    onClick={() => void handleRecordAnswer(q.id, answerVal)}
                    className="ws-primary-cta min-h-9 rounded-full px-4 text-xs font-semibold disabled:opacity-50"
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
