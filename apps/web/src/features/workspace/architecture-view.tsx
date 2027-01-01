"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, Layers, PencilLine, Plus, Sparkles, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { precisionApi } from "@/lib/api/precision-api";
import { invalidatePrecisionProjectQueries } from "@/lib/api/precision-query";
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
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const setStatus = useWorkspaceStore((s) => s.setArchitectureStatus);
  const [kindFilter, setKindFilter] = useState<"ALL" | ArchitectureKind>("ALL");
  const [addOpen, setAddOpen] = useState(false);
  const [nodeKind, setNodeKind] = useState<ArchitectureKind>("MODULE");
  const [nodeName, setNodeName] = useState("");
  const [nodeSummary, setNodeSummary] = useState("");
  const [archNotice, setArchNotice] = useState<string | null>(null);
  const [edgeFrom, setEdgeFrom] = useState("");
  const [edgeTo, setEdgeTo] = useState("");
  const [edgeType, setEdgeType] = useState<
    "CONTAINS" | "DEPENDS_ON" | "NAVIGATES_TO" | "USES_FEATURE" | "OWNED_BY_ROLE"
  >("DEPENDS_ON");
  const [isProposing, setIsProposing] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editNodeName, setEditNodeName] = useState("");
  const [editNodeSummary, setEditNodeSummary] = useState("");
  const [editNodeRationale, setEditNodeRationale] = useState("");

  if (!project) return <ProjectNotFoundState />;

  const items = project.architecture.filter((a) => kindFilter === "ALL" || a.kind === kindFilter);
  const safeId = (raw: string) => raw.replace(/[^a-zA-Z0-9_]/g, "_");
  const safeLabel = (raw: string) => raw.replace(/["<>]/g, "'").replace(/\s+/g, " ").trim();
  const mermaidSource = [
    "flowchart LR",
    ...project.architecture.map(
      (n) => `  ${safeId(n.id)}["${safeLabel(n.name)} (${n.kind} · ${n.status})"]`,
    ),
    ...project.architecture.flatMap((n) =>
      n.dependsOnIds.map((t) => `  ${safeId(n.id)} --> ${safeId(t)}`),
    ),
  ].join("\n");

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="AI Product Architect"
        subtitle="All proposed roles, portals, modules, and user journeys stay visibly separate from confirmed project scope until explicitly reviewed."
        actions={
          <div className="flex flex-wrap gap-2">
            {dataMode === "live" ? (
              <>
                <button
                  type="button"
                  disabled={isProposing}
                  onClick={async () => {
                    if (isProposing) return;
                    setIsProposing(true);
                    setArchNotice(null);
                    try {
                      const res = await precisionApi.proposeArchitectureAi(project.id);
                      await invalidatePrecisionProjectQueries(project.id);
                      setArchNotice(
                        `AI Product Architect (${res.provider}): ${res.persisted_count} node(s) proposed for human review.`,
                      );
                    } catch (err) {
                      setArchNotice(
                        err instanceof Error ? err.message : "Could not propose architecture.",
                      );
                    } finally {
                      setIsProposing(false);
                    }
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-3.5 text-xs font-semibold text-[var(--fg)] disabled:opacity-50"
                >
                  <Sparkles className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>{isProposing ? "Proposing…" : "Propose Architecture (AI)"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddOpen((v) => !v)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--ws-border-strong)] px-3.5 text-xs font-semibold text-[var(--fg)]"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Add Node</span>
                </button>
              </>
            ) : null}
            <Link
              href={`/workspace/projects/${project.id}/preview`}
              className="ws-primary-cta inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold"
            >
              Open Preview Studio
            </Link>
          </div>
        }
      />

      {archNotice ? (
        <p
          role="status"
          className="rounded-xl border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] px-4 py-2 text-xs text-[var(--status-proposed-fg)]"
        >
          {archNotice}
        </p>
      ) : null}

      {addOpen && dataMode === "live" ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!nodeName.trim()) return;
            try {
              const extKey = `${nodeKind}-${project.architecture.length + 1}`;
              await precisionApi.createArchitectureNode(project.id, {
                external_key: extKey,
                kind: nodeKind,
                name: nodeName.trim(),
                summary: nodeSummary.trim(),
                technical_rationale: "Proposed by workspace member.",
                proposal_status: "PROPOSED",
              });
              await invalidatePrecisionProjectQueries(project.id);
              setNodeName("");
              setNodeSummary("");
              setAddOpen(false);
              setArchNotice(`Saved ${extKey} as PROPOSED in PostgreSQL.`);
            } catch (err) {
              setArchNotice(err instanceof Error ? err.message : "Failed to save node.");
            }
          }}
          className="ws-card grid gap-3 rounded-2xl p-4 sm:grid-cols-[150px_1fr_1.4fr_auto]"
        >
          <select
            aria-label="Node kind"
            value={nodeKind}
            onChange={(e) => setNodeKind(e.target.value as ArchitectureKind)}
            className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
          >
            {KIND_FILTER_ORDER.filter((k): k is ArchitectureKind => k !== "ALL").map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            aria-label="Node name"
            value={nodeName}
            onChange={(e) => setNodeName(e.target.value)}
            placeholder="Node name (e.g. Patient Portal)"
            className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs"
          />
          <input
            type="text"
            aria-label="Node summary"
            value={nodeSummary}
            onChange={(e) => setNodeSummary(e.target.value)}
            placeholder="Short summary"
            className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs"
          />
          <button
            type="submit"
            className="ws-primary-cta min-h-9 rounded-full px-4 text-xs font-semibold"
          >
            Save
          </button>
        </form>
      ) : null}

      {/* Clean Relationship Map (Understandable SVG/Flex overview) */}
      <section className="ws-card rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-medium text-[var(--fg)]">
            Proposal Relationship Overview
          </h2>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {project.architecture.length === 0 ? (
            <p className="text-xs text-[var(--fg-secondary)]">
              No architecture nodes yet. Click <strong>Add Node</strong> above to propose the first
              role, portal, module, or user journey.
            </p>
          ) : (
            project.architecture.map((node) => (
              <div key={node.id} className="flex items-center gap-2">
                <div className="rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3.5 py-2 text-xs">
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--accent)]">
                    {node.kind} · {node.id}
                  </p>
                  <p className="font-semibold text-[var(--fg)]">{node.name}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {dataMode === "live" && project.architecture.length >= 2 ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!edgeFrom || !edgeTo || edgeFrom === edgeTo) {
                setArchNotice("Select two distinct nodes to link with a relationship edge.");
                return;
              }
              try {
                await precisionApi.createArchitectureEdge(project.id, {
                  from_node_id: edgeFrom,
                  to_node_id: edgeTo,
                  edge_type: edgeType,
                });
                await invalidatePrecisionProjectQueries(project.id);
                setArchNotice(`Linked edge (${edgeType}) saved in PostgreSQL.`);
              } catch (err) {
                setArchNotice(err instanceof Error ? err.message : "Could not save edge.");
              }
            }}
            className="mt-4 grid grid-cols-1 gap-2 border-t border-[var(--ws-border)] pt-4 @[720px]/ws:grid-cols-[minmax(0,1fr)_140px_minmax(0,1fr)_auto]"
          >
            <select
              aria-label="Source architecture node"
              value={edgeFrom}
              onChange={(e) => setEdgeFrom(e.target.value)}
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
            >
              <option value="">Source node…</option>
              {project.architecture.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name} ({n.kind})
                </option>
              ))}
            </select>
            <select
              aria-label="Relationship type"
              value={edgeType}
              onChange={(e) => setEdgeType(e.target.value as typeof edgeType)}
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
            >
              {(
                ["CONTAINS", "DEPENDS_ON", "NAVIGATES_TO", "USES_FEATURE", "OWNED_BY_ROLE"] as const
              ).map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
            <select
              aria-label="Target architecture node"
              value={edgeTo}
              onChange={(e) => setEdgeTo(e.target.value)}
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-xs"
            >
              <option value="">Target node…</option>
              {project.architecture.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name} ({n.kind})
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="ws-primary-cta min-h-9 rounded-full px-4 text-xs font-semibold"
            >
              Link Edge
            </button>
          </form>
        ) : null}

        {project.architecture.some((n) => n.dependsOnIds.length > 0) ? (
          <ul className="mt-3 flex flex-wrap gap-2 text-[11px]">
            {project.architecture.flatMap((n) =>
              n.dependsOnIds.map((targetId) => (
                <li
                  key={`${n.id}-${targetId}`}
                  className="rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--fg-secondary)]"
                >
                  {n.name} → {targetId}
                </li>
              )),
            )}
          </ul>
        ) : null}

        {project.architecture.length > 0 ? (
          <div className="mt-4 space-y-2 border-t border-[var(--ws-border)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--fg-muted)]">
                Safe Declarative Mermaid Diagram (read-only export)
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(mermaidSource);
                      setArchNotice("Copied Mermaid architecture diagram.");
                    } catch {
                      setArchNotice(
                        "Clipboard access was blocked by the browser. Download the .mmd file instead.",
                      );
                    }
                  }}
                  className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[var(--ws-border)] px-2.5 text-[10.5px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]"
                >
                  <Copy className="size-3" aria-hidden="true" />
                  <span>Copy Mermaid</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([mermaidSource], { type: "text/plain;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "precision-architecture.mmd";
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[var(--ws-border)] px-2.5 text-[10.5px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]"
                >
                  <Download className="size-3" aria-hidden="true" />
                  <span>Download .mmd</span>
                </button>
              </div>
            </div>
            <pre className="max-h-48 overflow-auto rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-3 font-mono text-[11px] text-[var(--fg)]">
              {mermaidSource}
            </pre>
          </div>
        ) : null}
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
                onClick={async () => {
                  if (dataMode === "live") {
                    setArchNotice(null);
                    try {
                      await precisionApi.updateArchitectureNode(project.id, item.id, {
                        proposal_status: "ACCEPTED",
                      });
                      await invalidatePrecisionProjectQueries(project.id);
                      setArchNotice(`Marked "${item.name}" ACCEPTED.`);
                    } catch (err) {
                      setArchNotice(err instanceof Error ? err.message : "Could not accept node.");
                    }
                    return;
                  }
                  setStatus(project.id, item.id, "ACCEPTED");
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-3 text-[11px] font-medium text-[var(--status-confirmed-fg)]"
              >
                <Check className="size-3" aria-hidden="true" />
                <span>Accept</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingNodeId(item.id);
                  setEditNodeName(item.name);
                  setEditNodeSummary(item.summary);
                  setEditNodeRationale(item.rationale);
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border-strong)] px-3 text-[11px] font-medium text-[var(--fg)]"
              >
                <PencilLine className="size-3" aria-hidden="true" />
                <span>Edit Content</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (dataMode === "live") {
                    setArchNotice(null);
                    try {
                      await precisionApi.updateArchitectureNode(project.id, item.id, {
                        proposal_status: "EDITED",
                      });
                      await invalidatePrecisionProjectQueries(project.id);
                      setArchNotice(`Marked "${item.name}" EDITED.`);
                    } catch (err) {
                      setArchNotice(err instanceof Error ? err.message : "Could not update node.");
                    }
                    return;
                  }
                  setStatus(project.id, item.id, "EDITED");
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border)] px-3 text-[11px] font-medium text-[var(--fg-secondary)]"
              >
                <span>Mark Edited</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (dataMode === "live") {
                    setArchNotice(null);
                    try {
                      await precisionApi.updateArchitectureNode(project.id, item.id, {
                        proposal_status: "REJECTED",
                      });
                      await invalidatePrecisionProjectQueries(project.id);
                      setArchNotice(`Marked "${item.name}" REJECTED.`);
                    } catch (err) {
                      setArchNotice(err instanceof Error ? err.message : "Could not reject node.");
                    }
                    return;
                  }
                  setStatus(project.id, item.id, "REJECTED");
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3 text-[11px] font-medium text-[var(--status-missing-fg)]"
              >
                <XCircle className="size-3" aria-hidden="true" />
                <span>Reject</span>
              </button>
            </div>
          </article>
        ))}
        {items.length === 0 ? (
          <div className="ws-card rounded-2xl border-dashed p-6 text-center text-xs text-[var(--fg-secondary)] @[660px]/ws:col-span-2">
            No architecture items in this category yet.
          </div>
        ) : null}
      </div>

      {editingNodeId ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit architecture node"
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
        >
          <button
            type="button"
            aria-label="Close edit modal"
            onClick={() => setEditingNodeId(null)}
            className="fixed inset-0 bg-black/60"
          />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editNodeName.trim()) return;
              if (dataMode === "live") {
                try {
                  await precisionApi.updateArchitectureNodeContent(project.id, editingNodeId, {
                    name: editNodeName.trim(),
                    summary: editNodeSummary.trim(),
                    technical_rationale: editNodeRationale.trim(),
                    proposal_status: "EDITED",
                  });
                  await invalidatePrecisionProjectQueries(project.id);
                  setEditingNodeId(null);
                  setArchNotice(`Saved content edits for "${editNodeName.trim()}".`);
                } catch (err) {
                  setArchNotice(
                    err instanceof Error ? err.message : "Could not save architecture edits.",
                  );
                }
                return;
              }
              setStatus(project.id, editingNodeId, "EDITED");
              setEditingNodeId(null);
            }}
            className="ws-card relative z-10 w-full max-w-lg space-y-3 rounded-2xl p-6 shadow-2xl text-xs"
          >
            <h2 className="font-display text-2xl font-normal text-[var(--fg)]">
              Edit Architecture Node
            </h2>
            <input
              type="text"
              required
              aria-label="Edit node name"
              value={editNodeName}
              onChange={(e) => setEditNodeName(e.target.value)}
              className="min-h-10 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-sm text-[var(--fg)]"
            />
            <textarea
              rows={2}
              aria-label="Edit node summary"
              value={editNodeSummary}
              onChange={(e) => setEditNodeSummary(e.target.value)}
              placeholder="Summary"
              className="w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-2.5 text-xs text-[var(--fg)]"
            />
            <textarea
              rows={2}
              aria-label="Edit node rationale"
              value={editNodeRationale}
              onChange={(e) => setEditNodeRationale(e.target.value)}
              placeholder="Technical rationale"
              className="w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-2.5 text-xs text-[var(--fg)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingNodeId(null)}
                className="min-h-9 rounded-full border border-[var(--ws-border)] px-4 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ws-primary-cta min-h-9 rounded-full px-5 text-xs font-semibold"
              >
                Save Edits
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
