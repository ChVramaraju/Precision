"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, PencilLine, Plus, Scale, Sparkles } from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";
import { invalidatePrecisionProjectQueries } from "@/lib/api/precision-query";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";
import type { DeliverableItem } from "./workspace-types";

export function DeliverablesView({ projectId }: { projectId: string }) {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const toggleComplete = useWorkspaceStore((s) => s.toggleDeliverableComplete);
  const approveProposal = useWorkspaceStore((s) => s.approveProposedDeliverable);

  const [approvingItem, setApprovingItem] = useState<DeliverableItem | null>(null);
  const [selectedDecisionId, setSelectedDecisionId] = useState("");
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("MEDIUM");
  const [newDecisionId, setNewDecisionId] = useState("");
  const [createNotice, setCreateNotice] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | "HIGH" | "MEDIUM" | "LOW">("ALL");
  const [sortBy, setSortBy] = useState<"default" | "priority" | "title">("default");
  const [editingDel, setEditingDel] = useState<DeliverableItem | null>(null);
  const [editDelTitle, setEditDelTitle] = useState("");
  const [editDelDesc, setEditDelDesc] = useState("");
  const [editDelPriority, setEditDelPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("MEDIUM");

  if (!project) return <ProjectNotFoundState />;

  const rank: Record<"HIGH" | "MEDIUM" | "LOW", number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  const applyFilterSort = (rows: DeliverableItem[]) =>
    rows
      .filter((d) => priorityFilter === "ALL" || d.priority === priorityFilter)
      .slice()
      .sort((a, b) => {
        if (sortBy === "priority") return rank[a.priority] - rank[b.priority];
        if (sortBy === "title") return a.title.localeCompare(b.title);
        return 0;
      });

  const official = applyFilterSort(
    project.deliverables.filter((d) => d.approvalState === "APPROVED"),
  );
  const proposed = applyFilterSort(
    project.deliverables.filter((d) => d.approvalState === "PROPOSED"),
  );
  const eligibleDecisions = project.decisions.filter(
    (d) => d.status === "ACCEPTED" || d.status === "EDITED",
  );

  const openApprovalModal = (item: DeliverableItem) => {
    setApprovingItem(item);
    setSelectedDecisionId(eligibleDecisions[0]?.id ?? "");
    setApprovalError(null);
  };

  const confirmApproval = async () => {
    if (!approvingItem) return;
    if (!selectedDecisionId) {
      setApprovalError("Select an approved decision record to establish scope provenance.");
      return;
    }
    setApprovalBusy(true);
    setApprovalError(null);
    const result = await approveProposal(project.id, approvingItem.id, selectedDecisionId);
    setApprovalBusy(false);
    if (result.ok) {
      setApprovingItem(null);
      setSelectedDecisionId("");
    } else {
      setApprovalError(result.error ?? "Unable to approve deliverable.");
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Deliverables Checklist"
        subtitle="The official checklist contains ONLY confirmed or human-approved deliverables backed by decision provenance. AI-suggested deliverables stay isolated below until explicitly promoted."
        actions={
          dataMode === "live" ? (
            <button
              type="button"
              onClick={() => setAddOpen((v) => !v)}
              className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add Deliverable</span>
            </button>
          ) : null
        }
      />

      {createNotice ? (
        <p
          role="status"
          className="rounded-xl border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] px-4 py-2 text-xs text-[var(--status-proposed-fg)]"
        >
          {createNotice}
        </p>
      ) : null}

      {addOpen && dataMode === "live" ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newTitle.trim()) return;
            setCreateNotice(null);
            try {
              const extKey = `DEL-${project.deliverables.length + 1}`;
              const isApproved = Boolean(newDecisionId);
              await precisionApi.createDeliverable(project.id, {
                external_key: extKey,
                title: newTitle.trim(),
                description: newDesc.trim(),
                priority: newPriority,
                approval_state: isApproved ? "APPROVED" : "PROPOSED",
                ...(isApproved ? { approved_by_decision_id: newDecisionId } : {}),
              });
              await invalidatePrecisionProjectQueries(project.id);
              setNewTitle("");
              setNewDesc("");
              setNewDecisionId("");
              setAddOpen(false);
              setCreateNotice(
                `Saved ${extKey} as ${isApproved ? "APPROVED" : "PROPOSED"} in PostgreSQL.`,
              );
            } catch (err) {
              setCreateNotice(err instanceof Error ? err.message : "Could not create deliverable.");
            }
          }}
          className="ws-card space-y-3 rounded-2xl p-4 text-xs"
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_130px_1fr]">
            <input
              type="text"
              required
              aria-label="Deliverable title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Deliverable title (e.g. Responsive Web Portal)"
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs"
            />
            <select
              aria-label="Deliverable priority"
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as "HIGH" | "MEDIUM" | "LOW")}
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
            >
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
            <select
              aria-label="Optional authorizing decision"
              value={newDecisionId}
              onChange={(e) => setNewDecisionId(e.target.value)}
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
            >
              <option value="">Save as PROPOSED (no decision yet)</option>
              {eligibleDecisions.map((dec) => (
                <option key={dec.id} value={dec.id}>
                  Approve via: {dec.title}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            aria-label="Deliverable description"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Acceptance criteria & scope summary"
            className="min-h-9 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="min-h-8 rounded-full border border-[var(--ws-border)] px-3 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ws-primary-cta min-h-8 rounded-full px-4 text-xs font-semibold"
            >
              Save Deliverable
            </button>
          </div>
        </form>
      ) : null}

      {/* Filter & Sort Controls */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          aria-label="Filter deliverables by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as "ALL" | "HIGH" | "MEDIUM" | "LOW")}
          className="min-h-8 rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-3 text-xs"
        >
          <option value="ALL">All priorities</option>
          <option value="HIGH">High priority</option>
          <option value="MEDIUM">Medium priority</option>
          <option value="LOW">Low priority</option>
        </select>
        <select
          aria-label="Sort deliverables"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "default" | "priority" | "title")}
          className="min-h-8 rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-3 text-xs"
        >
          <option value="default">Default order</option>
          <option value="priority">Sort by priority</option>
          <option value="title">Sort by title</option>
        </select>
      </div>

      {/* Official Checklist */}
      <section className="ws-card space-y-3 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-medium text-[var(--fg)]">
            Official Approved Deliverables
          </h2>
          <span className="font-mono text-[10px] text-[var(--fg-muted)]">
            {official.filter((d) => d.completed).length} / {official.length} completed
          </span>
        </div>

        {official.length === 0 ? (
          <p className="text-xs text-[var(--fg-secondary)]">
            No approved deliverables in the official checklist yet.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {official.map((d) => (
              <li
                key={d.id}
                className="flex items-start gap-3 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-4"
              >
                <button
                  type="button"
                  onClick={() => toggleComplete(project.id, d.id)}
                  aria-label={
                    d.completed ? `Mark ${d.title} incomplete` : `Mark ${d.title} complete`
                  }
                  aria-pressed={d.completed}
                  className="mt-0.5 shrink-0 text-[var(--accent)]"
                >
                  {d.completed ? (
                    <CheckCircle2
                      className="size-5 text-[var(--status-confirmed-fg)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle className="size-5" aria-hidden="true" />
                  )}
                </button>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-sm font-semibold ${d.completed ? "line-through text-[var(--fg-muted)]" : "text-[var(--fg)]"}`}
                    >
                      {d.title}
                    </p>
                    <span className="rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--status-confirmed-fg)]">
                      APPROVED
                    </span>
                  </div>
                  <p className="text-xs text-[var(--fg-secondary)]">{d.description}</p>
                  <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                    Linked: {d.relatedRequirementId} · Priority: {d.priority}
                    {d.approvedByDecisionId ? ` · Decision: ${d.approvedByDecisionId}` : ""}
                    {d.notes ? ` · ${d.notes}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Edit ${d.title}`}
                  onClick={() => {
                    setEditingDel(d);
                    setEditDelTitle(d.title);
                    setEditDelDesc(d.description);
                    setEditDelPriority(d.priority);
                  }}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--ws-border)] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
                >
                  <PencilLine className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Separate Proposed Deliverables */}
      <section className="ws-card space-y-3 rounded-2xl border-dashed p-5">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-xl font-medium text-[var(--fg)]">
            Proposed Deliverables (Separate from Official Scope)
          </h2>
        </div>

        {proposed.length === 0 ? (
          <p className="text-xs text-[var(--fg-secondary)]">
            No pending proposed deliverables remain.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {proposed.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--fg)]">{d.title}</p>
                    <span className="rounded-full border border-[var(--status-proposed-border)] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--status-proposed-fg)]">
                      PROPOSED
                    </span>
                  </div>
                  <p className="text-xs text-[var(--fg-secondary)]">{d.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Edit ${d.title}`}
                    onClick={() => {
                      setEditingDel(d);
                      setEditDelTitle(d.title);
                      setEditDelDesc(d.description);
                      setEditDelPriority(d.priority);
                    }}
                    className="inline-flex size-9 items-center justify-center rounded-full border border-[var(--ws-border-strong)] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
                  >
                    <PencilLine className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openApprovalModal(d)}
                    className="ws-primary-cta min-h-9 shrink-0 rounded-full px-4 text-xs font-semibold"
                  >
                    Approve to Official Checklist
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Decision Provenance Selection Modal */}
      {approvingItem ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select authorizing decision"
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
        >
          <button
            type="button"
            aria-label="Close approval modal"
            onClick={() => setApprovingItem(null)}
            className="fixed inset-0 bg-black/60"
          />
          <div className="ws-card relative z-10 w-full max-w-lg space-y-4 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center gap-2">
              <Scale className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="font-display text-2xl font-normal text-[var(--fg)]">
                Approve Deliverable
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
              Promoting <strong className="text-[var(--fg)]">{approvingItem.title}</strong> into the
              official deliverables checklist requires an authorizing decision record (
              <code>approved_by_decision_id</code>).
            </p>

            {approvalError ? (
              <p
                role="alert"
                className="rounded-xl border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3.5 py-2 text-xs font-medium text-[var(--status-missing-fg)]"
              >
                {approvalError}
              </p>
            ) : null}

            {eligibleDecisions.length === 0 ? (
              <div className="space-y-2 rounded-xl border border-dashed border-[var(--ws-border-strong)] p-4 text-xs text-[var(--fg-secondary)]">
                <p>
                  No <strong>ACCEPTED</strong> or <strong>EDITED</strong> decision records exist for
                  this project yet.{" "}
                  {dataMode === "live" ? "PostgreSQL rejects unlinked approvals." : ""}
                </p>
                <Link
                  href={`/workspace/projects/${project.id}/decisions`}
                  className="inline-flex font-semibold text-[var(--accent)] hover:underline"
                >
                  Open Decisions to record an approval →
                </Link>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label
                  htmlFor="deliverable-decision-select"
                  className="text-xs font-semibold text-[var(--fg)]"
                >
                  Authorizing decision
                </label>
                <select
                  id="deliverable-decision-select"
                  value={selectedDecisionId}
                  onChange={(e) => setSelectedDecisionId(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs text-[var(--fg)]"
                >
                  {eligibleDecisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} ({d.status})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setApprovingItem(null)}
                className="min-h-9 rounded-full border border-[var(--ws-border-strong)] px-4 text-xs font-medium text-[var(--fg)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={approvalBusy || eligibleDecisions.length === 0 || !selectedDecisionId}
                onClick={confirmApproval}
                className="ws-primary-cta min-h-9 rounded-full px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {approvalBusy ? "Approving…" : "Confirm Approval"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editingDel ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit deliverable"
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
        >
          <button
            type="button"
            aria-label="Close edit deliverable modal"
            onClick={() => setEditingDel(null)}
            className="fixed inset-0 bg-black/60"
          />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editDelTitle.trim()) return;
              if (dataMode === "live") {
                try {
                  await precisionApi.updateDeliverable(project.id, editingDel.id, {
                    title: editDelTitle.trim(),
                    description: editDelDesc.trim(),
                    priority: editDelPriority,
                  });
                  await invalidatePrecisionProjectQueries(project.id);
                  setCreateNotice(`Updated deliverable "${editDelTitle.trim()}" in PostgreSQL.`);
                  setEditingDel(null);
                } catch (err) {
                  setCreateNotice(
                    err instanceof Error ? err.message : "Could not update deliverable.",
                  );
                }
                return;
              }
              setEditingDel(null);
            }}
            className="ws-card relative z-10 w-full max-w-lg space-y-3 rounded-2xl p-6 shadow-2xl text-xs"
          >
            <h2 className="font-display text-2xl font-normal text-[var(--fg)]">Edit Deliverable</h2>
            <input
              type="text"
              required
              aria-label="Edit deliverable title"
              value={editDelTitle}
              onChange={(e) => setEditDelTitle(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-sm text-[var(--fg)]"
            />
            <textarea
              rows={3}
              aria-label="Edit deliverable description"
              value={editDelDesc}
              onChange={(e) => setEditDelDesc(e.target.value)}
              className="w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-2.5 text-xs text-[var(--fg)]"
            />
            <select
              aria-label="Edit deliverable priority"
              value={editDelPriority}
              onChange={(e) => setEditDelPriority(e.target.value as "HIGH" | "MEDIUM" | "LOW")}
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
            >
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingDel(null)}
                className="min-h-9 rounded-full border border-[var(--ws-border)] px-4 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ws-primary-cta min-h-9 rounded-full px-5 text-xs font-semibold"
              >
                Save Deliverable
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
