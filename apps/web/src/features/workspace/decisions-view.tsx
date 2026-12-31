"use client";

import { Check, Scale, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";

export function DecisionsView({ projectId }: { projectId: string }) {
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const setStatus = useWorkspaceStore((s) => s.setDecisionStatus);

  if (!project) return <ProjectNotFoundState />;

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Decision Intelligence"
        subtitle="Advisory impact guidance linking scope decisions to affected modules, dependencies, and alternatives. Never invents exact dates, costs, or unverified guarantees."
      />

      {project.decisions.length === 0 ? (
        <div className="ws-card rounded-2xl border-dashed p-10 text-center">
          <Scale className="mx-auto size-6 text-[var(--accent)]" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-[var(--fg)]">No open decisions recorded</p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            Decisions appear here when scope changes, new roles, or conflicting proposals require
            review.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {project.decisions.map((dec) => (
            <li key={dec.id} className="ws-card space-y-3 rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                    {dec.id} · Advisory
                  </span>
                  <h2 className="font-display text-2xl font-normal text-[var(--fg)]">
                    {dec.title}
                  </h2>
                </div>
                <StatusBadge status={dec.status} />
              </div>

              <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                {dec.description}
              </p>

              <div className="grid gap-3 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-4 text-xs @[620px]/ws:grid-cols-2">
                <div>
                  <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    Affected modules
                  </p>
                  <p className="mt-1 text-[var(--fg)]">{dec.affectedModules.join(", ")}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    Alternatives considered
                  </p>
                  <p className="mt-1 text-[var(--fg)]">{dec.alternatives.join(" · ")}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    Advisory downstream impact
                  </p>
                  <p className="mt-1 text-[var(--fg-secondary)]">{dec.advisoryImpact}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ws-border)] pt-3 text-[11px]">
                <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                  Actor: {dec.actor} · Linked: {dec.relatedRequirementIds.join(", ")}
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setStatus(project.id, dec.id, "ACCEPTED")}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-3 font-medium text-[var(--status-confirmed-fg)]"
                  >
                    <Check className="size-3" aria-hidden="true" />
                    <span>Approve Decision</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus(project.id, dec.id, "REJECTED")}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3 font-medium text-[var(--status-missing-fg)]"
                  >
                    <XCircle className="size-3" aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
