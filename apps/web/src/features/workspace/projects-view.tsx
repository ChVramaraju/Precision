"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Archive, Copy, Grid2x2, List, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";
import { invalidatePrecisionWorkspaceQueries } from "@/lib/api/precision-query";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "./workspace-store";
import {
  PROJECT_LIFECYCLE_LABELS,
  PROJECT_LIFECYCLE_STATUSES,
  computeProjectProgress,
  type ProjectLifecycleStatus,
} from "./workspace-types";

export function ProjectsView() {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const projects = useWorkspaceStore((s) => s.projects);
  const duplicateProject = useWorkspaceStore((s) => s.duplicateProject);
  const archiveProject = useWorkspaceStore((s) => s.archiveProject);
  const deleteProject = useWorkspaceStore((s) => s.deleteProject);

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ProjectLifecycleStatus>("ALL");
  const [sortBy, setSortBy] = useState<"updated" | "name" | "progress">("updated");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (statusFilter === "ALL") return p.status !== "ARCHIVED";
        return p.status === statusFilter;
      })
      .filter(
        (p) => !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
      )
      .sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "progress") return computeProjectProgress(b) - computeProjectProgress(a);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [projects, search, statusFilter, sortBy]);

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal text-[var(--fg)]">My Projects</h1>
          <p className="mt-1 text-xs text-[var(--fg-secondary)] sm:text-sm">
            {dataMode === "live"
              ? "Manage active discovery projects persisted live in PostgreSQL via FastAPI."
              : "Manage active discovery workspaces, drafts, and archived records. Changes stay in this demo session until backend persistence connects."}
          </p>
        </div>
        <Link
          href="/workspace/projects/new"
          className="ws-primary-cta inline-flex min-h-10 items-center gap-2 rounded-full px-5 text-xs font-semibold"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>New Project</span>
        </Link>
      </div>

      {/* Filters & View Toggle */}
      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--status-missing-border)]/60 bg-[var(--status-missing-bg)] px-4 py-2.5 text-xs text-[var(--status-missing-fg)]"
        >
          {actionError}
        </div>
      ) : null}
      <div className="ws-card flex flex-wrap items-center gap-3 rounded-2xl p-3.5">
        <div className="relative min-w-[200px] flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--fg-muted)]"
          />
          <label htmlFor="projects-search" className="visually-hidden">
            Search projects
          </label>
          <input
            id="projects-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by project name or summary…"
            className="min-h-9 w-full rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] ps-9 pe-3 text-xs text-[var(--fg)]"
          />
        </div>

        <label htmlFor="projects-status" className="visually-hidden">
          Filter by lifecycle status
        </label>
        <select
          id="projects-status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | ProjectLifecycleStatus)}
          className="min-h-9 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
        >
          <option value="ALL">Active statuses</option>
          {PROJECT_LIFECYCLE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {PROJECT_LIFECYCLE_LABELS[st]}
            </option>
          ))}
        </select>

        <label htmlFor="projects-sort" className="visually-hidden">
          Sort projects
        </label>
        <select
          id="projects-sort"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "updated" | "name" | "progress")}
          className="min-h-9 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
        >
          <option value="updated">Sort: Recently updated</option>
          <option value="name">Sort: Name</option>
          <option value="progress">Sort: Progress</option>
        </select>

        <div className="inline-flex rounded-lg border border-[var(--ws-border)] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-label="Grid view"
            aria-pressed={viewMode === "grid"}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-md",
              viewMode === "grid"
                ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                : "text-[var(--fg-secondary)]",
            )}
          >
            <Grid2x2 className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-label="List view"
            aria-pressed={viewMode === "list"}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-md",
              viewMode === "list"
                ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                : "text-[var(--fg-secondary)]",
            )}
          >
            <List className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="ws-card rounded-2xl border-dashed p-10 text-center">
          <p className="text-sm font-medium text-[var(--fg)]">No matching projects</p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            Adjust your filter or create a new discovery project.
          </p>
        </div>
      ) : (
        <div className={cn(viewMode === "grid" ? "grid gap-4 sm:grid-cols-2" : "space-y-3")}>
          {filtered.map((project) => {
            const progress = computeProjectProgress(project);
            const openQs = project.clarifications.filter(
              (q) => q.status !== "ANSWERED" && q.status !== "RESOLVED",
            ).length;
            const isArchived = project.status === "ARCHIVED";

            return (
              <article
                key={project.id}
                className="ws-card flex flex-col justify-between gap-4 rounded-2xl p-5"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link
                      href={`/workspace/projects/${project.id}/requirements`}
                      className="font-display text-xl font-medium text-[var(--fg)] hover:text-[var(--accent)]"
                    >
                      {project.name}
                    </Link>
                    <span className="rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--fg-secondary)]">
                      {PROJECT_LIFECYCLE_LABELS[project.status]}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                    {project.description}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 font-mono text-[10px] text-[var(--fg-muted)]">
                    <span>{project.requirements.length} requirements</span>
                    <span>{openQs} open questions</span>
                    <span>Progress {progress}%</span>
                    {project.isDemoFixture ? <span>Sample fixture</span> : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ws-border)] pt-3">
                  <Link
                    href={`/workspace/projects/${project.id}/requirements`}
                    className="text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    Open workspace →
                  </Link>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title={`Duplicate ${project.name}`}
                      onClick={async () => {
                        setActionError(null);
                        if (dataMode === "live") {
                          try {
                            await precisionApi.duplicateProject(project.id);
                            invalidatePrecisionWorkspaceQueries();
                          } catch (err) {
                            setActionError(
                              err instanceof Error
                                ? `Duplicate failed: ${err.message}`
                                : "Could not duplicate project on the backend.",
                            );
                          }
                          return;
                        }
                        duplicateProject(project.id);
                      }}
                      aria-label={`Duplicate ${project.name}`}
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--ws-border)] text-[var(--fg-secondary)] hover:bg-[var(--ws-panel-subtle)]"
                    >
                      <Copy className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => archiveProject(project.id, !isArchived)}
                      aria-label={
                        isArchived ? `Restore ${project.name}` : `Archive ${project.name}`
                      }
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--ws-border)] text-[var(--fg-secondary)] hover:bg-[var(--ws-panel-subtle)]"
                    >
                      {isArchived ? (
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Archive className="size-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(project.id)}
                      aria-label={`Delete ${project.name}`}
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--status-missing-border)]/50 text-[var(--status-missing-fg)] hover:bg-[var(--status-missing-bg)]"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Explicit Delete Confirmation Modal */}
      {confirmDeleteId ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm project deletion"
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
        >
          <button
            type="button"
            aria-label="Cancel deletion"
            onClick={() => setConfirmDeleteId(null)}
            className="fixed inset-0 bg-black/60"
          />
          <div className="ws-card relative z-10 w-full max-w-md space-y-4 rounded-2xl p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-normal text-[var(--fg)]">
              {dataMode === "live" ? "Archive or delete project?" : "Delete this project?"}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
              {dataMode === "live"
                ? "PostgreSQL immutability triggers protect source requests, blueprint versions, and activity logs from hard deletion. Archive the project to preserve full traceability, or attempt a hard delete only if no immutable records exist."
                : "This removes the project from your current demo workspace session. Production server deletion will require backend authorization and retention confirmation."}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="min-h-9 rounded-full border border-[var(--ws-border-strong)] px-4 text-xs font-medium text-[var(--fg)]"
              >
                Cancel
              </button>
              {dataMode === "live" ? (
                <button
                  type="button"
                  onClick={() => {
                    archiveProject(confirmDeleteId, true);
                    setConfirmDeleteId(null);
                  }}
                  className="ws-primary-cta min-h-9 rounded-full px-4 text-xs font-semibold"
                >
                  Archive project
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  deleteProject(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="min-h-9 rounded-full border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-4 text-xs font-semibold text-[var(--status-missing-fg)]"
              >
                {dataMode === "live" ? "Attempt delete" : "Delete project"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
