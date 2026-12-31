"use client";

import { useState } from "react";
import Link from "next/link";
import { HelpCircle, ShieldCheck, Users } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export function SettingsView() {
  const [locale, setLocale] = useState("en");
  const [notice, setNotice] = useState<string | null>(null);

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
          role="status"
          className="rounded-xl border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] px-4 py-2.5 text-xs text-[var(--status-proposed-fg)]"
        >
          {notice}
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
              disabled
              defaultValue="Sample Workspace Reviewer"
              className="mt-1 min-h-10 w-full rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 text-[var(--fg-muted)]"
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
              defaultValue="Unauthenticated demo session"
              className="mt-1 min-h-10 w-full rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 text-[var(--fg-muted)]"
            />
          </div>
        </div>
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
            onChange={(e) => setLocale(e.target.value)}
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
          No consent records are invented in this demo session. Once backend storage connects, this
          panel will surface recorded consent history, export requests, and verified deletion flows.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setNotice(
                "Backend data export API is not configured yet. Use per-project Export Center for immediate Markdown/JSON downloads.",
              )
            }
            className="min-h-9 rounded-full border border-[var(--ws-border-strong)] px-4 text-xs font-medium text-[var(--fg)]"
          >
            Request account data export
          </button>
          <button
            type="button"
            onClick={() =>
              setNotice(
                "Account deletion requires live authentication and server verification — no account was deleted.",
              )
            }
            className="min-h-9 rounded-full border border-[var(--status-missing-border)]/50 px-4 text-xs font-medium text-[var(--status-missing-fg)]"
          >
            Request account deletion
          </button>
        </div>
      </section>

      <section className="ws-card space-y-2 rounded-2xl border-dashed p-5">
        <div className="flex items-center gap-2">
          <Users className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-xl font-medium text-[var(--fg)]">
            Collaboration &amp; Sharing (Planned)
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
          Team invitations, comments, client review approvals, and shared brief links are kept
          outside the initial MVP. No fake invitations or real-time threads are displayed.
        </p>
      </section>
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
