"use client";

import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProjectCommentsPanel } from "./project-comments-panel";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";

export function BlueprintView({ projectId }: { projectId: string }) {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));

  if (!project) return <ProjectNotFoundState />;
  const base = `/workspace/projects/${project.id}`;

  const sections = [
    {
      label: "Original Request",
      count: `${project.sourceRequestCount} verbatim`,
      href: `${base}/requirements`,
      detail: project.originalRequest || "No source request saved yet.",
    },
    {
      label: "Confirmed Requirements",
      count: `${project.requirements.filter((r) => r.state === "CONFIRMED").length} items`,
      href: `${base}/requirements`,
      detail:
        project.requirements
          .filter((r) => r.state === "CONFIRMED")
          .map((r) => `${r.id}: ${r.title}`)
          .join(" · ") || "None yet.",
    },
    {
      label: "Unclear Requirements",
      count: `${project.requirements.filter((r) => r.state === "UNCLEAR").length} items`,
      href: `${base}/requirements`,
      detail:
        project.requirements
          .filter((r) => r.state === "UNCLEAR")
          .map((r) => `${r.id}: ${r.title}`)
          .join(" · ") || "None flagged.",
    },
    {
      label: "Missing Information",
      count: `${project.requirements.filter((r) => r.state === "MISSING").length} items`,
      href: `${base}/requirements`,
      detail:
        project.requirements
          .filter((r) => r.state === "MISSING")
          .map((r) => `${r.id}: ${r.title}`)
          .join(" · ") || "None flagged.",
    },
    {
      label: "Clarification Questions",
      count: `${project.clarifications.length} total`,
      href: `${base}/clarifications`,
      detail: `${project.clarifications.filter((q) => q.status === "ANSWERED" || q.status === "RESOLVED").length} answered/resolved.`,
    },
    {
      label: "Accepted vs Proposed Architecture",
      count: `${project.architecture.filter((a) => a.status === "ACCEPTED").length} accepted / ${project.architecture.filter((a) => a.status === "PROPOSED").length} proposed`,
      href: `${base}/architecture`,
      detail: "Proposals stay visually separate until explicitly accepted.",
    },
    {
      label: "Decisions & Unresolved",
      count: `${project.decisions.filter((d) => d.status === "PROPOSED").length} open / ${project.decisions.length} total`,
      href: `${base}/decisions`,
      detail:
        project.decisions.filter((d) => d.status === "PROPOSED").length > 0
          ? "Unresolved proposed decisions require explicit review."
          : "All recorded decisions have been reviewed.",
    },
    {
      label: "Visual Previews",
      count: `${project.visualPages.length} screens`,
      href: `${base}/preview`,
      detail: "Schema-validated visual-spec-v1 wireframes (proposed UI only).",
    },
    {
      label: "Approved Deliverables",
      count: `${project.deliverables.filter((d) => d.approvalState === "APPROVED").length} official`,
      href: `${base}/deliverables`,
      detail: `${project.deliverables.filter((d) => d.approvalState === "PROPOSED").length} proposed deliverables kept separate.`,
    },
    {
      label: "Brief & Version History",
      count: `v${project.versions[0]?.versionNumber ?? 1}`,
      href: `${base}/history`,
      detail: "9-section brief baseline connected to read-only historical snapshots.",
    },
  ];

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Unified Project Blueprint"
        subtitle="One connected, traceable aggregate linking original client wording straight through evidence, clarifications, decisions, architecture, deliverables, and versions."
        actions={
          <Link
            href={`${base}/brief`}
            className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
          >
            <span>Open Brief Builder</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-2">
        {sections.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="ws-card group flex flex-col justify-between gap-2 rounded-2xl p-5 transition-colors hover:border-[var(--ws-border-strong)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="size-4 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="font-display text-lg font-medium text-[var(--fg)]">{s.label}</h2>
              </div>
              <span className="rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--accent)]">
                {s.count}
              </span>
            </div>
            <p className="line-clamp-2 text-xs leading-relaxed text-[var(--fg-secondary)]">
              {s.detail}
            </p>
            <span className="inline-flex items-center gap-1 pt-1 text-[11px] font-medium text-[var(--accent)] group-hover:underline">
              <span>Inspect section</span>
              <ArrowRight className="size-3" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>

      {/* Traceability Matrix */}
      <section className="ws-card space-y-3 rounded-2xl p-5">
        <h2 className="font-display text-xl font-medium text-[var(--fg)]">
          Requirement-to-Scope Traceability
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--ws-border)] text-[var(--fg-secondary)]">
              <tr>
                <th className="py-2 pe-4 font-semibold">ID</th>
                <th className="py-2 pe-4 font-semibold">Requirement</th>
                <th className="py-2 pe-4 font-semibold">Classification</th>
                <th className="py-2 pe-4 font-semibold">Evidence</th>
                <th className="py-2 font-semibold">Linked Architecture</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ws-border)]">
              {project.requirements.map((r) => {
                const linkedArch = project.architecture.filter((a) =>
                  a.relatedRequirementIds.includes(r.id),
                );
                return (
                  <tr key={r.id}>
                    <td className="py-2.5 pe-4 font-mono text-[10.5px] text-[var(--accent)]">
                      <Link href={`${base}/requirements`} className="hover:underline">
                        {r.id}
                      </Link>
                    </td>
                    <td className="py-2.5 pe-4 font-medium text-[var(--fg)]">{r.title}</td>
                    <td className="py-2.5 pe-4">
                      <StatusBadge status={r.state} />
                    </td>
                    <td className="py-2.5 pe-4 font-mono text-[10px] text-[var(--fg-muted)]">
                      {r.evidence
                        ? `[${r.evidence.start}, ${r.evidence.end}) ${r.evidence.offset_unit}`
                        : "None"}
                    </td>
                    <td className="py-2.5 text-[var(--fg-secondary)]">
                      {linkedArch.map((a) => `${a.name} (${a.status})`).join(", ") || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <ProjectCommentsPanel projectId={project.id} enabled={dataMode === "live"} />
    </div>
  );
}
