"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, RefreshCw, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";
import type { BriefSectionKey } from "./workspace-types";

export function BriefBuilderView({ projectId }: { projectId: string }) {
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const saveSection = useWorkspaceStore((s) => s.saveBriefSection);
  const regenerate = useWorkspaceStore((s) => s.regenerateBriefPreservingEdits);

  const [activeKey, setActiveKey] = useState<BriefSectionKey>("executive_summary");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  if (!project) return <ProjectNotFoundState />;

  const activeSec =
    project.briefSections.find((s) => s.key === activeKey) ?? project.briefSections[0];
  const currentValue = activeSec ? (drafts[activeSec.key] ?? activeSec.content) : "";

  const handleSave = () => {
    if (!activeSec) return;
    saveSection(project.id, activeSec.key, currentValue);
    setSavedNotice(`Saved "${activeSec.title}" as a new version snapshot.`);
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Brief Builder (9-Section Baseline)"
        subtitle="Editorial brief editor anchored to the approved 9-section baseline. Regenerating updates untouched sections only — human-edited sections are never silently overwritten."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                regenerate(project.id);
                setDrafts({});
                setSavedNotice("Regenerated unedited sections while preserving manual edits.");
                window.setTimeout(() => setSavedNotice(null), 3500);
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-4 text-xs font-medium text-[var(--fg)]"
            >
              <RefreshCw className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Regenerate (keep edits)</span>
            </button>
            <Link
              href={`/workspace/projects/${project.id}/exports`}
              className="ws-primary-cta inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold"
            >
              Export Brief
            </Link>
          </div>
        }
      />

      {savedNotice ? (
        <div
          role="status"
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-4 py-2 text-xs font-medium text-[var(--status-confirmed-fg)]"
        >
          <CheckCircle2 className="size-4" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      ) : null}

      <div className="grid gap-4 @[780px]/ws:grid-cols-[260px_1fr]">
        {/* Section Navigator */}
        <nav aria-label="Brief sections" className="ws-card space-y-1 rounded-2xl p-3">
          {project.briefSections.map((sec) => {
            const active = sec.key === activeSec?.key;
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => setActiveKey(sec.key)}
                className={cn(
                  "flex w-full flex-col items-start gap-0.5 rounded-lg px-3 py-2 text-left text-xs transition-colors",
                  active
                    ? "ws-nav-active"
                    : "text-[var(--fg-secondary)] hover:bg-[var(--ws-panel-subtle)] hover:text-[var(--fg)]",
                )}
              >
                <span className="font-medium">{sec.title}</span>
                <span className="font-mono text-[9px] uppercase opacity-75">
                  {sec.manuallyEdited ? "Human-edited (protected)" : "Sample draft"}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Editorial Document Editor */}
        {activeSec ? (
          <section className="ws-card flex flex-col gap-4 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ws-border)] pb-3">
              <div>
                <h2 className="font-display text-2xl font-normal text-[var(--fg)]">
                  {activeSec.title}
                </h2>
                <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                  Source: {activeSec.source} · Version v{project.versions[0]?.versionNumber ?? 1}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSave}
                className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-5 text-xs font-semibold"
              >
                <Save className="size-3.5" aria-hidden="true" />
                <span>Save Section</span>
              </button>
            </div>

            <label htmlFor={`brief-editor-${activeSec.key}`} className="visually-hidden">
              Edit {activeSec.title}
            </label>
            <textarea
              id={`brief-editor-${activeSec.key}`}
              rows={13}
              value={currentValue}
              onChange={(e) => setDrafts((prev) => ({ ...prev, [activeSec.key]: e.target.value }))}
              className="w-full rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-4 text-sm leading-relaxed text-[var(--fg)]"
            />
          </section>
        ) : null}
      </div>
    </div>
  );
}
