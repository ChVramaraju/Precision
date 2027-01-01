"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Users } from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";

interface InvitationRow {
  id: string;
  email: string;
  role: "ADMIN" | "EDITOR" | "VIEWER";
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expires_at: string;
}

export function WorkspaceInvitationsPanel({
  workspaceId,
  enabled,
}: {
  workspaceId: string;
  enabled: boolean;
}) {
  const [rows, setRows] = useState<InvitationRow[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "EDITOR" | "VIEWER">("VIEWER");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "status" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!enabled || !workspaceId) return;
    let cancelled = false;
    void precisionApi
      .listWorkspaceInvitations(workspaceId)
      .then((list) => {
        if (!cancelled) setRows(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setNotice({
            tone: "error",
            text: err instanceof Error ? err.message : "Could not load invitations.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, workspaceId]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const created = await precisionApi.createWorkspaceInvitation(workspaceId, {
        email: trimmed,
        role,
        expires_days: 7,
      });
      setRows((prev) => [created, ...prev]);
      setEmail("");
      setNotice({
        tone: "status",
        text: `Invitation recorded in PostgreSQL for ${created.email} (${created.role}). Automatic email delivery awaits custom SMTP setup.`,
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not record invitation.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (invitationId: string) => {
    setNotice(null);
    try {
      await precisionApi.revokeWorkspaceInvitation(workspaceId, invitationId);
      setRows((prev) => prev.map((r) => (r.id === invitationId ? { ...r, status: "REVOKED" } : r)));
      setNotice({ tone: "status", text: "Invitation revoked." });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not revoke invitation.",
      });
    }
  };

  return (
    <section className="ws-card space-y-3 rounded-2xl p-5">
      <div className="flex items-center gap-2">
        <Users className="size-4 text-[var(--accent)]" aria-hidden="true" />
        <h2 className="font-display text-xl font-medium text-[var(--fg)]">
          Workspace Team Invitations
        </h2>
      </div>
      <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
        Invitation records persist in PostgreSQL with server-side role enforcement. Automated email
        dispatch remains disabled until custom SMTP is configured and verified.
      </p>
      {!enabled || !workspaceId ? (
        <p className="text-xs text-[var(--fg-muted)]">
          Sign in to a live workspace session to manage invitations.
        </p>
      ) : (
        <>
          <form onSubmit={handleInvite} className="flex flex-wrap gap-2">
            <label htmlFor="invite-email" className="visually-hidden">
              Invitee email
            </label>
            <input
              id="invite-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="min-h-9 min-w-[200px] flex-1 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
            />
            <select
              aria-label="Invitation role"
              value={role}
              onChange={(e) => setRole(e.target.value as "ADMIN" | "EDITOR" | "VIEWER")}
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
            >
              <option value="VIEWER">VIEWER</option>
              <option value="EDITOR">EDITOR</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <button
              type="submit"
              disabled={busy || !email.trim()}
              className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold disabled:opacity-50"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>{busy ? "Saving…" : "Record Invite"}</span>
            </button>
          </form>
          {notice ? (
            <p
              role={notice.tone === "error" ? "alert" : "status"}
              className={
                notice.tone === "error"
                  ? "rounded-xl border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3 py-2 text-xs text-[var(--status-missing-fg)]"
                  : "rounded-xl border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] px-3 py-2 text-xs text-[var(--status-proposed-fg)]"
              }
            >
              {notice.text}
            </p>
          ) : null}
          {rows.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">No invitations recorded yet.</p>
          ) : (
            <ul className="space-y-2">
              {rows.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--fg)]">{r.email}</p>
                    <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                      {r.role} · {r.status} · expires {r.expires_at.slice(0, 10)}
                    </p>
                  </div>
                  {r.status === "PENDING" ? (
                    <button
                      type="button"
                      aria-label={`Revoke invitation for ${r.email}`}
                      onClick={() => void handleRevoke(r.id)}
                      className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[var(--status-missing-border)]/40 px-2.5 text-[10.5px] font-medium text-[var(--status-missing-fg)]"
                    >
                      <Trash2 className="size-3" aria-hidden="true" />
                      <span>Revoke</span>
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
