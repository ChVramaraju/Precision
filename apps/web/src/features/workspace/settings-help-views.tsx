"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HelpCircle, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { AUTH_BACKEND_ENDPOINTS } from "@/features/auth/auth-config";
import { useAuth } from "@/features/auth/auth-provider";
import { fetchBackendAuth, type BackendProfileResponse } from "@/features/auth/auth-service";
import { precisionApi } from "@/lib/api/precision-api";
import { IntegrationsStatusPanel } from "./integrations-status-panel";
import { WorkspaceInvitationsPanel } from "./workspace-invitations-panel";
import { useWorkspaceStore } from "./workspace-store";

export function SettingsView() {
  const { user, backendMe, profile, setProfile } = useAuth();
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const [displayNameDraft, setDisplayNameDraft] = useState<string | null>(null);
  const [localeDraft, setLocaleDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "status" | "error"; text: string } | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [privacyRequests, setPrivacyRequests] = useState<
    Array<{ id: string; request_type: string; status: string; requested_at: string }>
  >([]);

  const profileBacked = Boolean(user && backendMe?.persistence_backed && profile);
  const displayName =
    displayNameDraft ?? profile?.display_name ?? user?.fullName ?? "Sample Workspace Reviewer";
  const locale = localeDraft ?? profile?.preferences.locale ?? "en";

  useEffect(() => {
    if (!profileBacked) return;
    let active = true;
    void precisionApi
      .listPrivacyRequests()
      .then((rows) => {
        if (active) setPrivacyRequests(rows);
      })
      .catch(() => {
        // Non-blocking audit history read.
      });
    return () => {
      active = false;
    };
  }, [profileBacked]);

  const handleSaveProfile = async () => {
    setSaving(true);
    setNotice(null);
    const res = await fetchBackendAuth<BackendProfileResponse>(AUTH_BACKEND_ENDPOINTS.profile, {
      method: "PATCH",
      bodyJson: { display_name: displayName.trim(), locale },
    });
    setSaving(false);
    if (res.ok && res.data) {
      setProfile(res.data);
      setDisplayNameDraft(res.data.display_name);
      setLocaleDraft(res.data.preferences.locale);
      setNotice({ tone: "status", text: "Profile updated and saved via FastAPI." });
    } else {
      setNotice({ tone: "error", text: res.message });
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-3xl font-normal text-[var(--fg)]">
          Account Settings &amp; Privacy
        </h1>
        <p className="mt-1 text-xs text-[var(--fg-secondary)] sm:text-sm">
          Manage local preferences and review privacy controls. Profile edits, consent persistence,
          and account deletion require live backend services.
        </p>
      </div>

      {notice ? (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={
            notice.tone === "error"
              ? "rounded-xl border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-4 py-2.5 text-xs text-[var(--status-missing-fg)]"
              : "rounded-xl border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-4 py-2.5 text-xs text-[var(--status-confirmed-fg)]"
          }
        >
          {notice.text}
        </p>
      ) : null}

      <section className="ws-card space-y-4 rounded-2xl p-5">
        <h2 className="font-display text-xl font-medium text-[var(--fg)]">Account Profile</h2>
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div>
            <label htmlFor="set-name" className="font-medium text-[var(--fg)]">
              Full name
            </label>
            <input
              id="set-name"
              type="text"
              disabled={!user || !profileBacked}
              value={displayName}
              onChange={(e) => setDisplayNameDraft(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 text-[var(--fg)] disabled:text-[var(--fg-muted)]"
            />
          </div>
          <div>
            <label htmlFor="set-email" className="font-medium text-[var(--fg)]">
              Email address
            </label>
            <input
              id="set-email"
              type="email"
              disabled
              value={user?.email ?? "Unauthenticated demo session"}
              className="mt-1 min-h-10 w-full rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 text-[var(--fg-muted)]"
            />
          </div>
        </div>
        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="font-mono text-[10px] text-[var(--fg-muted)]">
              Provider: {user.provider} · Verified: {user.emailVerified ? "yes" : "no"} ·
              Workspaces: {backendMe?.workspaces.length ?? 0}
            </p>
            <button
              type="button"
              disabled={!profileBacked || saving || !displayName.trim()}
              onClick={handleSaveProfile}
              className="ws-primary-cta inline-flex min-h-9 items-center rounded-full px-4 font-semibold disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save profile"}
            </button>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ws-border)] pt-3 text-xs">
          <div>
            <p className="font-medium text-[var(--fg)]">Appearance</p>
            <p className="text-[var(--fg-secondary)]">
              Switch between Deep Aubergine &amp; Warm Porcelain.
            </p>
          </div>
          <ThemeToggle className="min-h-9 rounded-full" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ws-border)] pt-3 text-xs">
          <div>
            <label htmlFor="set-locale" className="font-medium text-[var(--fg)]">
              Language (v1 baseline: English)
            </label>
            <p className="text-[var(--fg-secondary)]">
              Architecture stays extensible for future locales.
            </p>
          </div>
          <select
            id="set-locale"
            value={locale}
            onChange={(e) => setLocaleDraft(e.target.value)}
            className="min-h-9 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 text-xs"
          >
            <option value="en">English (v1)</option>
          </select>
        </div>
      </section>

      <section className="ws-card space-y-3 rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-xl font-medium text-[var(--fg)]">
            Privacy &amp; Consent
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
          {profileBacked
            ? "Data export and account deletion requests are audited in PostgreSQL. Immutable source requests, blueprint snapshots, and audit trails are preserved per retention policy."
            : "No consent records are invented in this demo session. Sign in to a PostgreSQL-backed session to generate audited exports or deletion requests."}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={privacyBusy}
            onClick={async () => {
              if (!profileBacked) {
                setNotice({
                  tone: "error",
                  text: "Sign in to a PostgreSQL-backed session to generate a personal data export.",
                });
                return;
              }
              setPrivacyBusy(true);
              try {
                const res = await precisionApi.requestPrivacyExport();
                const blob = new Blob([JSON.stringify(res.export_data, null, 2)], {
                  type: "application/json;charset=utf-8",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "precision-personal-data-export.json";
                a.click();
                URL.revokeObjectURL(url);
                setPrivacyRequests((prev) => [
                  {
                    id: res.request.id,
                    request_type: "EXPORT",
                    status: res.request.status,
                    requested_at: new Date().toISOString(),
                  },
                  ...prev,
                ]);
                setNotice({
                  tone: "status",
                  text: `Personal data export recorded (SHA-256 ${(res.request.export_payload_sha256 ?? "").slice(0, 12)}…) and downloaded.`,
                });
              } catch (err) {
                setNotice({
                  tone: "error",
                  text: err instanceof Error ? err.message : "Privacy export failed.",
                });
              } finally {
                setPrivacyBusy(false);
              }
            }}
            className="min-h-9 rounded-full border border-[var(--ws-border-strong)] px-4 text-xs font-medium text-[var(--fg)] disabled:opacity-50"
          >
            Request account data export
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmPhrase("");
              setDeleteModalOpen(true);
            }}
            className="min-h-9 rounded-full border border-[var(--status-missing-border)]/50 px-4 text-xs font-medium text-[var(--status-missing-fg)]"
          >
            Request account deletion
          </button>
        </div>
        {deleteModalOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm account deletion request"
            className="space-y-3 rounded-xl border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] p-4 text-xs"
          >
            <p className="font-semibold text-[var(--status-missing-fg)]">
              Type DELETE MY ACCOUNT to record an audited deletion request
            </p>
            <p className="text-[var(--fg-secondary)]">
              Immutable source requests, blueprint snapshots, and audit trails are preserved per
              retention policy — no records are destructively erased automatically.
            </p>
            <input
              type="text"
              aria-label="Confirmation phrase"
              value={confirmPhrase}
              onChange={(e) => setConfirmPhrase(e.target.value)}
              placeholder="DELETE MY ACCOUNT"
              className="min-h-9 w-full rounded-lg border border-[var(--status-missing-border)] bg-[var(--ws-panel-bg)] px-3 font-mono text-xs text-[var(--fg)]"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={
                  privacyBusy || !profileBacked || confirmPhrase.trim() !== "DELETE MY ACCOUNT"
                }
                onClick={async () => {
                  setPrivacyBusy(true);
                  try {
                    const req = await precisionApi.requestAccountDeletion(confirmPhrase.trim());
                    setPrivacyRequests((prev) => [
                      {
                        id: req.id,
                        request_type: "ACCOUNT_DELETION",
                        status: req.status,
                        requested_at: new Date().toISOString(),
                      },
                      ...prev,
                    ]);
                    setNotice({
                      tone: "status",
                      text: `Deletion request recorded with status: ${req.status}.`,
                    });
                    setDeleteModalOpen(false);
                  } catch (err) {
                    setNotice({
                      tone: "error",
                      text: err instanceof Error ? err.message : "Deletion request failed.",
                    });
                  } finally {
                    setPrivacyBusy(false);
                  }
                }}
                className="min-h-8 rounded-full border border-[var(--status-missing-border)] bg-[var(--ws-panel-bg)] px-4 text-xs font-semibold text-[var(--status-missing-fg)] disabled:opacity-50"
              >
                Submit Deletion Request
              </button>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="min-h-8 rounded-full border border-[var(--ws-border-strong)] px-3 text-xs text-[var(--fg)]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
        {profileBacked && privacyRequests.length > 0 ? (
          <div className="space-y-1.5 border-t border-[var(--ws-border)] pt-3 text-[11px]">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--fg-muted)]">
              Recorded Privacy Requests
            </p>
            <ul className="space-y-1">
              {privacyRequests.slice(0, 5).map((pr) => (
                <li
                  key={pr.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 py-1.5 font-mono text-[10px]"
                >
                  <span>
                    {pr.request_type} · {pr.status} · {pr.requested_at.slice(0, 10)}
                  </span>
                  {pr.request_type === "ACCOUNT_DELETION" && pr.status === "PENDING" ? (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const cancelled = await precisionApi.cancelAccountDeletion(pr.id);
                          setPrivacyRequests((prev) =>
                            prev.map((row) =>
                              row.id === pr.id ? { ...row, status: cancelled.status } : row,
                            ),
                          );
                          setNotice({ tone: "status", text: "Deletion request cancelled." });
                        } catch (err) {
                          setNotice({
                            tone: "error",
                            text: err instanceof Error ? err.message : "Could not cancel request.",
                          });
                        }
                      }}
                      className="underline text-[var(--accent)]"
                    >
                      Cancel
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <IntegrationsStatusPanel enabled={profileBacked} />

      <WorkspaceInvitationsPanel
        workspaceId={activeWorkspaceId || backendMe?.workspaces[0]?.workspace_id || ""}
        enabled={profileBacked}
      />
    </div>
  );
}

export function HelpView() {
  const faqs = [
    {
      q: "Why does Precision use only CONFIRMED, UNCLEAR, and MISSING?",
      a: "Separating explicit client facts from ambiguity and omissions prevents silent assumptions from entering development scope.",
    },
    {
      q: "Why are AI proposals kept separate from official scope?",
      a: "Recommendations from AI Product Architect and Priya remain PROPOSED until an authorized human explicitly accepts, edits, or rejects them.",
    },
    {
      q: "How do keyboard shortcuts work?",
      a: "Press Ctrl+K (or Cmd+K) anywhere in the workspace to open quick search, and Escape to close open dialogs or drawers.",
    },
    {
      q: "What happens when I restore an older brief version?",
      a: "Historical snapshots stay read-only. Restoring always appends a new version so your project history is never overwritten.",
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-3xl font-normal text-[var(--fg)]">Help &amp; Support</h1>
        <p className="mt-1 text-xs text-[var(--fg-secondary)] sm:text-sm">
          Quick reference for the Precision discovery workflow. Direct support contact details will
          be published at launch.
        </p>
      </div>

      <div className="space-y-3">
        {faqs.map((item) => (
          <details
            key={item.q}
            className="ws-card group rounded-2xl p-5 open:border-[var(--ws-border-strong)]"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-[var(--fg)]">
              <span className="inline-flex items-center gap-2">
                <HelpCircle className="size-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>{item.q}</span>
              </span>
            </summary>
            <p className="mt-2.5 ps-6 text-xs leading-relaxed text-[var(--fg-secondary)]">
              {item.a}
            </p>
          </details>
        ))}
      </div>

      <div className="ws-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5 text-xs">
        <p className="text-[var(--fg-secondary)]">
          Want to start right away with a realistic example request?
        </p>
        <Link
          href="/workspace/projects/new"
          className="ws-primary-cta inline-flex min-h-9 items-center rounded-full px-4 font-semibold"
        >
          Create New Project
        </Link>
      </div>
    </div>
  );
}
