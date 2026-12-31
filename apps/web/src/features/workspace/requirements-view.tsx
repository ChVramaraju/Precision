"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Clock, PencilLine, RefreshCw, Search, X } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { REQUIREMENT_STATES, type RequirementState } from "@/types/status";
import { cn } from "@/lib/utils";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";
import { sliceByCodepoints, type RequirementItem } from "./workspace-types";

export function RequirementsView({ projectId }: { projectId: string }) {
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const updateReview = useWorkspaceStore((s) => s.updateRequirementReview);
  const editReq = useWorkspaceStore((s) => s.editRequirement);
  const reanalyze = useWorkspaceStore((s) => s.reanalyzeProject);
  const toggleGap = useWorkspaceStore((s) => s.toggleGapResolved);

  const [stateFilter, setStateFilter] = useState<"ALL" | RequirementState>("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [editing, setEditing] = useState<RequirementItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editState, setEditState] = useState<RequirementState>("CONFIRMED");

  const filtered = useMemo(() => {
    if (!project) return [];
    const q = search.trim().toLowerCase();
    return project.requirements
      .filter((r) => stateFilter === "ALL" || r.state === stateFilter)
      .filter(
        (r) =>
          !q ||
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q),
      );
  }, [project, stateFilter, search]);

  if (!project) return <ProjectNotFoundState />;

  const activeReq =
    filtered.find((r) => r.id === selectedId) ??
    project.requirements.find((r) => r.id === selectedId) ??
    filtered[0];

  const renderHighlightedSource = () => {
    const src = project.originalRequest;
    const span = activeReq?.evidence;
    if (!span) {
      return <p className="text-sm leading-relaxed text-[var(--fg-secondary)]">{src}</p>;
    }
    const total = Array.from(src).length;
    const before = sliceByCodepoints(src, 0, span.start);
    const quote = sliceByCodepoints(src, span.start, span.end);
    const after = sliceByCodepoints(src, span.end, total);
    const markClass =
      activeReq.state === "CONFIRMED"
        ? "bg-[var(--status-confirmed-hl)] text-[var(--status-confirmed-fg)] ring-1 ring-[var(--status-confirmed-border)]"
        : "bg-[var(--status-unclear-hl)] text-[var(--status-unclear-fg)] ring-1 ring-[var(--status-unclear-border)]";

    return (
      <p className="text-sm leading-relaxed text-[var(--fg)]">
        {before}
        <mark className={cn("rounded px-1 py-0.5 font-medium", markClass)}>{quote}</mark>
        {after}
      </p>
    );
  };

  const openEdit = (req: RequirementItem) => {
    setEditing(req);
    setEditTitle(req.title);
    setEditDesc(req.description);
    setEditState(req.state);
  };

  const counts = {
    ALL: project.requirements.length,
    CONFIRMED: project.requirements.filter((r) => r.state === "CONFIRMED").length,
    UNCLEAR: project.requirements.filter((r) => r.state === "UNCLEAR").length,
    MISSING: project.requirements.filter((r) => r.state === "MISSING").length,
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Requirement Intelligence"
        subtitle="Exactly three classification states (CONFIRMED, UNCLEAR, MISSING). Every confirmed or unclear item traces directly to verified UNICODE_CODEPOINT source evidence."
        actions={
          <button
            type="button"
            onClick={() => reanalyze(project.id)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-4 text-xs font-medium text-[var(--fg)] hover:bg-[var(--ws-panel-subtle)]"
          >
            <RefreshCw className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Re-analyse (keep manual edits)</span>
          </button>
        }
      />

      {/* Verbatim Source Request Viewer with Live Evidence Highlighting */}
      <section className="ws-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
            Original client request (preserved verbatim)
          </p>
          {activeReq?.evidence ? (
            <span className="font-mono text-[10px] text-[var(--fg-muted)]">
              Span [{activeReq.evidence.start}, {activeReq.evidence.end}) ·{" "}
              {activeReq.evidence.offset_unit}
            </span>
          ) : (
            <span className="font-mono text-[10px] text-[var(--fg-muted)]">
              No span attached (MISSING or unlinked)
            </span>
          )}
        </div>
        <div className="rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-4">
          {renderHighlightedSource()}
        </div>
      </section>

      {/* Filter Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter requirements by state"
          className="flex flex-wrap gap-1.5"
        >
          {(["ALL", ...REQUIREMENT_STATES] as const).map((tab) => {
            const active = stateFilter === tab;
            return (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setStateFilter(tab)}
                className={cn(
                  "min-h-9 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                  active
                    ? "ws-nav-active border-transparent"
                    : "border-[var(--ws-border)] bg-[var(--ws-panel-bg)] text-[var(--fg-secondary)] hover:text-[var(--fg)]",
                )}
              >
                {tab} ({counts[tab]})
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[200px]">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--fg-muted)]"
          />
          <label htmlFor="req-search" className="visually-hidden">
            Search requirements
          </label>
          <input
            id="req-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search requirements…"
            className="min-h-9 w-full rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] ps-8 pe-3 text-xs text-[var(--fg)]"
          />
        </div>
      </div>

      {/* Requirement Cards + Evidence Inspector */}
      <div className="grid gap-4 @[860px]/ws:grid-cols-[1.2fr_1fr]">
        <ul className="space-y-2.5">
          {filtered.map((req) => {
            const isSelected = activeReq?.id === req.id;
            return (
              <li key={req.id}>
                <div
                  className={cn(
                    "ws-card rounded-2xl p-4 transition-colors",
                    isSelected && "border-[var(--accent)] ring-1 ring-[var(--accent)]/40",
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(req.id)}
                      className="text-left"
                    >
                      <span className="font-mono text-[10px] text-[var(--fg-muted)]">{req.id}</span>
                      <h2 className="text-sm font-semibold text-[var(--fg)]">{req.title}</h2>
                    </button>
                    <StatusBadge status={req.state} />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
                    {req.description}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ws-border)] pt-2.5 text-[11px]">
                    <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                      Review: {req.reviewStatus}
                      {req.manuallyEdited ? " · Human-edited (protected)" : ""}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateReview(project.id, req.id, "APPROVED")}
                        className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-2.5 font-medium text-[var(--status-confirmed-fg)]"
                      >
                        <Check className="size-3" aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(req)}
                        className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[var(--ws-border-strong)] px-2.5 font-medium text-[var(--fg)]"
                      >
                        <PencilLine className="size-3" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateReview(project.id, req.id, "DEFERRED")}
                        className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[var(--ws-border)] px-2.5 font-medium text-[var(--fg-secondary)]"
                      >
                        <Clock className="size-3" aria-hidden="true" />
                        <span>Defer</span>
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
          {filtered.length === 0 ? (
            <li className="ws-card rounded-2xl border-dashed p-6 text-center text-xs text-[var(--fg-secondary)]">
              No requirements match the selected filter.
            </li>
          ) : null}
        </ul>

        {/* Right Column: Detail Inspector + Gap & Conflict Detection */}
        <div className="space-y-4">
          {activeReq ? (
            <section className="ws-card space-y-3 rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                  Selected Item · {activeReq.id}
                </span>
                <StatusBadge status={activeReq.state} />
              </div>
              <h2 className="font-display text-xl font-medium text-[var(--fg)]">
                {activeReq.title}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                {activeReq.description}
              </p>
              {activeReq.evidence ? (
                <div className="rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-3 text-xs">
                  <p className="font-mono text-[10px] text-[var(--fg-muted)]">Verified quote</p>
                  <p className="mt-1 italic text-[var(--fg)]">
                    &ldquo;{activeReq.evidence.quote}&rdquo;
                  </p>
                </div>
              ) : null}
              {activeReq.whyItMatters ? (
                <p className="text-xs text-[var(--fg-secondary)]">
                  <strong className="text-[var(--fg)]">Why it matters:</strong>{" "}
                  {activeReq.whyItMatters}
                </p>
              ) : null}
              {activeReq.suggestedQuestion ? (
                <div className="rounded-xl border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] p-3 text-xs text-[var(--status-unclear-fg)]">
                  <strong>Suggested question:</strong> {activeReq.suggestedQuestion}
                </div>
              ) : null}
            </section>
          ) : null}

          <section className="ws-card space-y-3 rounded-2xl p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-medium text-[var(--fg)]">
                Gaps &amp; Potential Conflicts
              </h2>
            </div>
            <p className="text-[11px] text-[var(--fg-muted)]">
              Advisory only — similarity alone never proves contradiction until reviewed by a human.
            </p>
            {project.gaps.length === 0 ? (
              <p className="text-xs text-[var(--fg-secondary)]">
                No gaps or conflicts flagged for this project.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {project.gaps.map((g) => (
                  <li
                    key={g.id}
                    className="rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-[var(--fg)]">
                        [{g.kind}] {g.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleGap(project.id, g.id)}
                        className={cn(
                          "shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                          g.resolved
                            ? "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]"
                            : "border-[var(--ws-border-strong)] text-[var(--fg-secondary)]",
                        )}
                      >
                        {g.resolved ? "Resolved" : "Mark resolved"}
                      </button>
                    </div>
                    <p className="mt-1 text-[var(--fg-secondary)]">{g.description}</p>
                    <p className="mt-1.5 text-[11px] text-[var(--fg-muted)]">Impact: {g.impact}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Edit Requirement Modal */}
      {editing ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editing.id}`}
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
        >
          <button
            type="button"
            aria-label="Close edit modal"
            onClick={() => setEditing(null)}
            className="fixed inset-0 bg-black/60"
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editReq(project.id, editing.id, {
                title: editTitle.trim() || editing.title,
                description: editDesc.trim() || editing.description,
                state: editState,
              });
              setEditing(null);
            }}
            className="ws-card relative z-10 w-full max-w-lg space-y-4 rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-normal text-[var(--fg)]">
                Edit {editing.id}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setEditing(null)}
                className="inline-flex size-8 items-center justify-center rounded-full border border-[var(--ws-border)]"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-1">
              <label htmlFor="edit-req-title" className="text-xs font-medium">
                Title
              </label>
              <input
                id="edit-req-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="edit-req-desc" className="text-xs font-medium">
                Description
              </label>
              <textarea
                id="edit-req-desc"
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="edit-req-state" className="text-xs font-medium">
                Classification state
              </label>
              <select
                id="edit-req-state"
                value={editState}
                onChange={(e) => setEditState(e.target.value as RequirementState)}
                className="min-h-10 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-sm"
              >
                {REQUIREMENT_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-9 rounded-full border border-[var(--ws-border)] px-4 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ws-primary-cta min-h-9 rounded-full px-5 text-xs font-semibold"
              >
                Save manual edit
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
