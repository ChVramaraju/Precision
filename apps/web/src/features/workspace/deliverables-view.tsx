"use client";

import { CheckCircle2, Circle, Sparkles } from "lucide-react";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";

export function DeliverablesView({ projectId }: { projectId: string }) {
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const toggleComplete = useWorkspaceStore((s) => s.toggleDeliverableComplete);
  const approveProposal = useWorkspaceStore((s) => s.approveProposedDeliverable);

  if (!project) return <ProjectNotFoundState />;

  const official = project.deliverables.filter((d) => d.approvalState === "APPROVED");
  const proposed = project.deliverables.filter((d) => d.approvalState === "PROPOSED");

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Deliverables Checklist"
        subtitle="The official checklist contains ONLY confirmed or human-approved deliverables. AI-suggested deliverables stay isolated below until explicitly promoted."
      />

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

        <ul className="space-y-2.5">
          {official.map((d) => (
            <li
              key={d.id}
              className="flex items-start gap-3 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-4"
            >
              <button
                type="button"
                onClick={() => toggleComplete(project.id, d.id)}
                aria-label={d.completed ? `Mark ${d.title} incomplete` : `Mark ${d.title} complete`}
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
                  Linked: {d.relatedRequirementId} · Priority: {d.priority} · {d.notes}
                </p>
              </div>
            </li>
          ))}
        </ul>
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
                <button
                  type="button"
                  onClick={() => approveProposal(project.id, d.id)}
                  className="ws-primary-cta min-h-9 shrink-0 rounded-full px-4 text-xs font-semibold"
                >
                  Approve to Official Checklist
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
