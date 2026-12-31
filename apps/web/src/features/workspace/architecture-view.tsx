"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Layers, PencilLine, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";
import type { ArchitectureKind } from "./workspace-types";

const KIND_FILTER_ORDER: Array<"ALL" | ArchitectureKind> = [
  "ALL",
  "ROLE",
  "PORTAL",
  "MODULE",
  "PAGE",
  "FEATURE",
  "JOURNEY",
];

export function ArchitectureView({ projectId }: { projectId: string }) {
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const setStatus = useWorkspaceStore((s) => s.setArchitectureStatus);
  const [kindFilter, setKindFilter] = useState<"ALL" | ArchitectureKind>("ALL");

  if (!project) return <ProjectNotFoundState />;

  const items = project.architecture.filter((a) => kindFilter === "ALL" || a.kind === kindFilter);

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="AI Product Architect"
        subtitle="All proposed roles, portals, modules, and user journeys stay visibly separate from confirmed project scope until explicitly reviewed."
        actions={
          <Link
            href={`/workspace/projects/${project.id}/preview`}
            className="ws-primary-cta inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold"
          >
            Open Preview Studio
          </Link>
        }
      />

      {/* Clean Relationship Map (Understandable SVG/Flex overview) */}
      <section className="ws-card rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-medium text-[var(--fg)]">
            Proposal Relationship Overview
          </h2>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {project.architecture.map((node, i) => (
            <div key={node.id} className="flex items-center gap-2">
              <div className="rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3.5 py-2 text-xs">
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--accent)]">
                  {node.kind} · {node.id}
                </p>
                <p className="font-semibold text-[var(--fg)]">{node.name}</p>
              </div>
              {i < project.architecture.length - 1 ? (
                <span aria-hidden="true" className="text-[var(--fg-muted)]">
                  →
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {/* Kind filter pills */}
      <div className="flex flex-wrap gap-1.5">
        {KIND_FILTER_ORDER.map((k) => {
          const active = kindFilter === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`min-h-8 rounded-full border px-3 text-[11px] font-semibold ${
                active
                  ? "ws-nav-active border-transparent"
                  : "border-[var(--ws-border)] bg-[var(--ws-panel-bg)] text-[var(--fg-secondary)]"
              }`}
            >
              {k}
            </button>
          );
        })}
      </div>

      {/* Proposal Cards */}
      <div className="grid gap-4 @[660px]/ws:grid-cols-2">
        {items.map((item) => (
          <article
            key={item.id}
            className="ws-card flex flex-col justify-between gap-4 rounded-2xl p-5"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
                    {item.kind} · {item.id}
                  </span>
                  <h3 className="font-display text-xl font-medium text-[var(--fg)]">{item.name}</h3>
                </div>
                <StatusBadge status={item.status} />
              </div>
              <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">{item.summary}</p>
              <p className="text-[11px] text-[var(--fg-muted)]">
                <strong className="text-[var(--fg-secondary)]">Rationale:</strong> {item.rationale}
              </p>
              <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                Linked: {item.relatedRequirementIds.join(", ") || "None"}
                {item.dependsOnIds.length > 0
                  ? ` · Depends on: ${item.dependsOnIds.join(", ")}`
                  : ""}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-[var(--ws-border)] pt-3">
              <button
                type="button"
                onClick={() => setStatus(project.id, item.id, "ACCEPTED")}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-3 text-[11px] font-medium text-[var(--status-confirmed-fg)]"
              >
                <Check className="size-3" aria-hidden="true" />
                <span>Accept</span>
              </button>
              <button
                type="button"
                onClick={() => setStatus(project.id, item.id, "EDITED")}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border-strong)] px-3 text-[11px] font-medium text-[var(--fg)]"
              >
                <PencilLine className="size-3" aria-hidden="true" />
                <span>Mark Edited</span>
              </button>
              <button
                type="button"
                onClick={() => setStatus(project.id, item.id, "REJECTED")}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3 text-[11px] font-medium text-[var(--status-missing-fg)]"
              >
                <XCircle className="size-3" aria-hidden="true" />
                <span>Reject</span>
              </button>
            </div>
          </article>
        ))}
        {items.length === 0 ? (
          <div className="ws-card rounded-2xl border-dashed p-6 text-center text-xs text-[var(--fg-secondary)] md:col-span-2">
            No architecture items in this category yet.
          </div>
        ) : null}
      </div>
    </div>
  );
}
