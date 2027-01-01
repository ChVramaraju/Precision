"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, MessageSquare, PencilLine, RotateCcw, Send, Trash2 } from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";
import { cn } from "@/lib/utils";

interface CommentRow {
  id: string;
  entity_type: string;
  author_name: string;
  body: string;
  status: "OPEN" | "RESOLVED";
  created_at: string;
}

export function ProjectCommentsPanel({
  projectId,
  enabled,
}: {
  projectId: string;
  enabled: boolean;
}) {
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void precisionApi
      .listProjectComments(projectId)
      .then((rows) => {
        if (!cancelled) {
          setComments(rows);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load review comments.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, projectId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const created = await precisionApi.createProjectComment(projectId, {
        entity_type: "BLUEPRINT",
        body: text,
      });
      setComments((prev) => [created, ...prev]);
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post review comment.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    const text = editDraft.trim();
    if (!text) return;
    setError(null);
    try {
      const updated = await precisionApi.updateProjectComment(projectId, commentId, { body: text });
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
      setEditingId(null);
      setEditDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update comment.");
    }
  };

  const handleToggleStatus = async (comment: CommentRow) => {
    setError(null);
    const nextStatus = comment.status === "OPEN" ? "RESOLVED" : "OPEN";
    try {
      const updated = await precisionApi.updateProjectComment(projectId, comment.id, {
        status: nextStatus,
      });
      setComments((prev) => prev.map((c) => (c.id === comment.id ? updated : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update comment status.");
    }
  };

  const handleDelete = async (commentId: string) => {
    setError(null);
    try {
      await precisionApi.deleteProjectComment(projectId, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete comment.");
    }
  };

  return (
    <section className="ws-card space-y-3 rounded-2xl p-5">
      <div className="flex items-center gap-2">
        <MessageSquare className="size-4 text-[var(--accent)]" aria-hidden="true" />
        <h2 className="font-display text-xl font-medium text-[var(--fg)]">
          Blueprint Review Comments
        </h2>
      </div>
      {!enabled ? (
        <p className="text-xs text-[var(--fg-secondary)]">
          Sign in to a PostgreSQL-backed workspace session to post persisted review comments.
        </p>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
            <label htmlFor={`bp-comment-${projectId}`} className="visually-hidden">
              Add review comment
            </label>
            <input
              id={`bp-comment-${projectId}`}
              type="text"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Record a blueprint review note or approval caveat…"
              className="min-h-9 min-w-[220px] flex-1 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
            />
            <button
              type="submit"
              disabled={busy || !body.trim()}
              className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold disabled:opacity-50"
            >
              <Send className="size-3.5" aria-hidden="true" />
              <span>{busy ? "Posting…" : "Post Comment"}</span>
            </button>
          </form>
          {error ? (
            <p role="alert" className="text-xs text-[var(--status-missing-fg)]">
              {error}
            </p>
          ) : null}
          {comments.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">
              No persisted review comments on this project yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {comments.map((c) => (
                <li
                  key={c.id}
                  className="space-y-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[var(--fg-muted)]">
                      <span>
                        {c.author_name} · {c.entity_type} ·{" "}
                        {c.created_at.slice(0, 16).replace("T", " ")} UTC
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[9px] font-semibold",
                          c.status === "RESOLVED"
                            ? "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]"
                            : "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]",
                        )}
                      >
                        {c.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={c.status === "OPEN" ? "Resolve comment" : "Reopen comment"}
                        onClick={() => void handleToggleStatus(c)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--ws-border)] px-2 text-[10.5px] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
                      >
                        {c.status === "OPEN" ? (
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                        ) : (
                          <RotateCcw className="size-3" aria-hidden="true" />
                        )}
                        <span>{c.status === "OPEN" ? "Resolve" : "Reopen"}</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Edit review comment"
                        onClick={() => {
                          setEditingId(c.id);
                          setEditDraft(c.body);
                        }}
                        className="inline-flex size-7 items-center justify-center rounded-lg border border-[var(--ws-border)] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
                      >
                        <PencilLine className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete review comment"
                        onClick={() => void handleDelete(c.id)}
                        className="inline-flex size-7 items-center justify-center rounded-lg border border-[var(--status-missing-border)]/40 text-[var(--status-missing-fg)] hover:bg-[var(--status-missing-bg)]"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {editingId === c.id ? (
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        aria-label="Edit comment text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="min-h-8 min-w-[200px] flex-1 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-2.5 text-xs text-[var(--fg)]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(c.id)}
                        className="ws-primary-cta min-h-8 rounded-full px-3 text-[11px] font-semibold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-8 rounded-full border border-[var(--ws-border)] px-3 text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap break-words text-[var(--fg)]">{c.body}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
