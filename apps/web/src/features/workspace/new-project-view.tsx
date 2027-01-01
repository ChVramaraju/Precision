"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, FileText, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "./workspace-store";
import { PROCESSING_JOB_STATES, type ProcessingJobState } from "./workspace-types";

const EXAMPLE_REQUEST =
  "I need a college management system with student registration, faculty management, attendance, examinations and reports, and parents should receive updates.";

export function NewProjectView() {
  const router = useRouter();
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const createProject = useWorkspaceStore((s) => s.createProject);
  const createProjectLive = useWorkspaceStore((s) => s.createProjectLive);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [requestText, setRequestText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [jobState, setJobState] = useState<ProcessingJobState | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !requestText.trim()) {
      setError("Enter both a project name and the verbatim client request.");
      return;
    }
    setError(null);
    setJobState("QUEUED");

    if (dataMode === "live") {
      try {
        const newId = await createProjectLive({
          name: name.trim(),
          description: description.trim() || "Client request captured verbatim in PostgreSQL.",
          originalRequest: requestText.trim(),
        });
        setJobState("COMPLETED");
        router.push(`/workspace/projects/${newId}/requirements`);
      } catch (err) {
        setJobState("FAILED");
        setError(err instanceof Error ? err.message : "Failed to save project in PostgreSQL.");
      }
      return;
    }

    window.setTimeout(() => {
      setJobState("PROCESSING");
      window.setTimeout(() => {
        const newId = createProject({
          name: name.trim(),
          description:
            description.trim() || "Client request captured verbatim for discovery analysis.",
          originalRequest: requestText.trim(),
        });
        setJobState("NEEDS_REVIEW");
        router.push(`/workspace/projects/${newId}/requirements`);
      }, 420);
    }, 320);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
          <FileText className="size-3.5" aria-hidden="true" />
          <span>
            {dataMode === "live"
              ? "Pasted Text Intake · Live PostgreSQL"
              : "Pasted Text Intake · Demo Analyzer"}
          </span>
        </span>
        <h1 className="mt-3 font-display text-3xl font-normal text-[var(--fg)] sm:text-4xl">
          Create New <span className="italic text-[var(--accent)]">Project</span>
        </h1>
        <p className="mt-1.5 text-sm text-[var(--fg-secondary)]">
          {dataMode === "live"
            ? "Your original client request is preserved verbatim in PostgreSQL. Private document uploads (PDF, DOCX, TXT, MD, images) are also available inside Requirements."
            : "Your original client request is preserved verbatim. Production document uploads require an authenticated PostgreSQL workspace session."}
        </p>
      </div>

      {/* Canonical ProcessingJobState indicator when running */}
      {jobState ? (
        <div
          role="status"
          className="ws-card flex flex-wrap items-center gap-3 rounded-2xl p-4 text-xs"
        >
          <Loader2 className="size-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
          <span className="font-semibold text-[var(--fg)]">Job state: {jobState}</span>
          <div className="flex flex-wrap gap-1.5">
            {PROCESSING_JOB_STATES.map((st) => (
              <span
                key={st}
                className={cn(
                  "rounded-full border px-2 py-0.5 font-mono text-[9.5px]",
                  st === jobState
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--ws-border)] text-[var(--fg-muted)]",
                )}
              >
                {st}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="ws-card space-y-5 rounded-2xl p-6">
        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-4 py-2.5 text-xs font-medium text-[var(--status-missing-fg)]"
          >
            {error}
          </p>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="new-proj-name" className="text-xs font-semibold text-[var(--fg)]">
            Project name
          </label>
          <input
            id="new-proj-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Clinic Appointment & Billing Portal"
            className="min-h-11 w-full rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="new-proj-desc" className="text-xs font-semibold text-[var(--fg)]">
            Short description <span className="font-normal text-[var(--fg-muted)]">(optional)</span>
          </label>
          <input
            id="new-proj-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="One-line summary for your project list"
            className="min-h-11 w-full rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-4 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)]"
          />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="new-proj-request" className="text-xs font-semibold text-[var(--fg)]">
              Client request (preserved verbatim)
            </label>
            <button
              type="button"
              onClick={() => {
                if (!name) setName("Campus Discovery Sample");
                if (!description) {
                  setDescription("Students, faculty, attendance, examinations & parent updates.");
                }
                setRequestText(EXAMPLE_REQUEST);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>Load example request</span>
            </button>
          </div>
          <textarea
            id="new-proj-request"
            required
            rows={7}
            value={requestText}
            onChange={(e) => setRequestText(e.target.value)}
            placeholder="Describe the project idea, client requirements or problem you want to solve..."
            className="w-full rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-4 text-sm leading-relaxed text-[var(--fg)] placeholder:text-[var(--fg-muted)]"
          />
          <p className="font-mono text-[10px] text-[var(--fg-muted)]">
            {Array.from(requestText).length} Unicode codepoints captured · Original wording is never
            silently rewritten.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ws-border)] pt-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--fg-secondary)]">
            <CheckCircle2
              className="size-3.5 text-[var(--status-confirmed-fg)]"
              aria-hidden="true"
            />
            <span>
              {dataMode === "live"
                ? "Saves verbatim to PostgreSQL (ready for live AI analysis)"
                : "Runs deterministic sample analysis (live LLM pending)"}
            </span>
          </span>
          <button
            type="submit"
            disabled={jobState === "QUEUED" || jobState === "PROCESSING"}
            className="ws-primary-cta inline-flex min-h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold disabled:opacity-70"
          >
            <span>{dataMode === "live" ? "Create & Save Request" : "Create & Analyse"}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
