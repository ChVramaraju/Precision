"use client";

import { History, RotateCcw } from "lucide-react";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";

export function HistoryView({ projectId }: { projectId: string }) {
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const restore = useWorkspaceStore((s) => s.restoreVersion);

  if (!project) return <ProjectNotFoundState />;

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Version History"
        subtitle="Historical snapshots are strictly read-only. Restoring an older version always appends a new version — history is never overwritten."
      />

      <ol className="space-y-3">
        {project.versions.map((ver, index) => (
          <li
            key={ver.id}
            className="ws-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5"
          >
            <div className="flex items-start gap-3.5">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] font-mono text-xs font-semibold text-[var(--accent)]">
                v{ver.versionNumber}
              </span>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-[var(--fg)]">{ver.summary}</h2>
                  {index === 0 ? (
                    <span className="rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--status-confirmed-fg)]">
                      CURRENT
                    </span>
                  ) : (
                    <span className="rounded-full border border-[var(--ws-border)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--fg-muted)]">
                      READ-ONLY
                    </span>
                  )}
                </div>
                <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                  Area: {ver.area} · Author: {ver.author} ·{" "}
                  {ver.createdAt.slice(0, 16).replace("T", " ")} UTC
                </p>
              </div>
            </div>

            {index > 0 ? (
              <button
                type="button"
                onClick={() => restore(project.id, ver.id)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-4 text-xs font-medium text-[var(--fg)] hover:bg-[var(--ws-panel-bg)]"
              >
                <RotateCcw className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>Restore as new version</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--fg-muted)]">
                <History className="size-3.5" aria-hidden="true" />
                <span>Latest</span>
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
