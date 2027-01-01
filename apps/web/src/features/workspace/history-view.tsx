"use client";

import { useState } from "react";
import { GitCompare, History, RotateCcw } from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";
import { invalidatePrecisionProjectQueries } from "@/lib/api/precision-query";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";

export function HistoryView({ projectId }: { projectId: string }) {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const restore = useWorkspaceStore((s) => s.restoreVersion);

  const [leftId, setLeftId] = useState("");
  const [rightId, setRightId] = useState("");
  const [compareResult, setCompareResult] = useState<{
    leftVer: number;
    rightVer: number;
    changedKeys: string[];
    leftSnapshot: Record<string, unknown>;
    rightSnapshot: Record<string, unknown>;
  } | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [restoreNotice, setRestoreNotice] = useState<string | null>(null);

  if (!project) return <ProjectNotFoundState />;

  const effectiveLeft = leftId || project.versions[1]?.id || project.versions[0]?.id || "";
  const effectiveRight = rightId || project.versions[0]?.id || "";

  const handleCompare = async () => {
    setCompareError(null);
    if (!effectiveLeft || !effectiveRight) return;
    if (dataMode === "live") {
      try {
        const res = await precisionApi.compareVersions(project.id, effectiveLeft, effectiveRight);
        setCompareResult({
          leftVer: res.left_version_number,
          rightVer: res.right_version_number,
          changedKeys: res.changed_keys,
          leftSnapshot: res.left_snapshot,
          rightSnapshot: res.right_snapshot,
        });
      } catch (err) {
        setCompareError(err instanceof Error ? err.message : "Version comparison failed.");
      }
      return;
    }
    const leftSnap = project.versions.find((v) => v.id === effectiveLeft);
    const rightSnap = project.versions.find((v) => v.id === effectiveRight);
    if (!leftSnap || !rightSnap) return;
    const changed = rightSnap.briefSnapshot
      .filter((s) => leftSnap.briefSnapshot.find((l) => l.key === s.key)?.content !== s.content)
      .map((s) => s.key);
    setCompareResult({
      leftVer: leftSnap.versionNumber,
      rightVer: rightSnap.versionNumber,
      changedKeys: changed,
      leftSnapshot: { area: leftSnap.area, summary: leftSnap.summary },
      rightSnapshot: { area: rightSnap.area, summary: rightSnap.summary },
    });
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Version History"
        subtitle="Historical snapshots are strictly read-only. Restoring an older version always appends a new version — history is never overwritten."
      />

      {restoreNotice ? (
        <p
          role="status"
          className="rounded-xl border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] px-4 py-2 text-xs text-[var(--status-proposed-fg)]"
        >
          {restoreNotice}
        </p>
      ) : null}

      {project.versions.length >= 2 ? (
        <section className="ws-card space-y-3 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitCompare className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-medium text-[var(--fg)]">
                Compare Versions
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="Left version"
                value={effectiveLeft}
                onChange={(e) => setLeftId(e.target.value)}
                className="min-h-8 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5"
              >
                {project.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.versionNumber}
                  </option>
                ))}
              </select>
              <span className="text-[var(--fg-muted)]">vs</span>
              <select
                aria-label="Right version"
                value={effectiveRight}
                onChange={(e) => setRightId(e.target.value)}
                className="min-h-8 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5"
              >
                {project.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.versionNumber}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleCompare}
                className="ws-primary-cta min-h-8 rounded-full px-3.5 text-xs font-semibold"
              >
                Compare
              </button>
            </div>
          </div>
          {compareError ? (
            <p role="alert" className="text-xs text-[var(--status-missing-fg)]">
              {compareError}
            </p>
          ) : null}
          {compareResult ? (
            <div className="space-y-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-4 text-xs">
              <p className="font-mono text-[10.5px] text-[var(--accent)]">
                v{compareResult.leftVer} → v{compareResult.rightVer} · Changed keys:{" "}
                {compareResult.changedKeys.join(", ") || "None (identical snapshots)"}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <pre className="max-h-48 overflow-auto rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] p-3 font-mono text-[10px]">
                  {JSON.stringify(compareResult.leftSnapshot, null, 2)}
                </pre>
                <pre className="max-h-48 overflow-auto rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] p-3 font-mono text-[10px]">
                  {JSON.stringify(compareResult.rightSnapshot, null, 2)}
                </pre>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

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
                onClick={async () => {
                  setRestoreNotice(null);
                  if (dataMode === "live") {
                    try {
                      const created = await precisionApi.restoreBlueprintVersion(
                        project.id,
                        ver.id,
                        {
                          change_summary: `Restored snapshot from v${ver.versionNumber}.`,
                          change_reason: "User-initiated append-only restore.",
                          actor_name: project.owner || "Workspace Member",
                        },
                      );
                      await invalidatePrecisionProjectQueries(project.id);
                      setRestoreNotice(
                        `Restored v${ver.versionNumber} as new version v${created.version_number} in PostgreSQL.`,
                      );
                    } catch (err) {
                      setRestoreNotice(
                        err instanceof Error ? err.message : "Could not restore snapshot.",
                      );
                    }
                    return;
                  }
                  restore(project.id, ver.id);
                  setRestoreNotice(`Restored v${ver.versionNumber} as a new version snapshot.`);
                }}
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
