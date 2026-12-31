"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Code2, Eye, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { VISUAL_SPEC_LIMITS, validateVisualPageSpec } from "./visual-spec-validator";
import { useWorkspaceStore } from "./workspace-store";
import type { VisualNodeV1 } from "./workspace-types";

/**
 * Strict allowlisted React component renderer for `visual-spec-v1`.
 * NEVER executes arbitrary AI-generated JSX, HTML, or JavaScript.
 */
function AllowlistedNode({
  node,
  onSelectNode,
}: {
  node: VisualNodeV1;
  onSelectNode: (id: string) => void;
}): ReactNode {
  const props = node.props ?? {};
  const str = (key: string, fallback = "") =>
    typeof props[key] === "string" ? props[key] : fallback;
  const children = (node.children ?? []).map((child) => (
    <AllowlistedNode key={child.id} node={child} onSelectNode={onSelectNode} />
  ));

  switch (node.type) {
    case "page":
      return <div className="space-y-4">{children}</div>;
    case "header":
      return (
        <div
          id={`preview-node-${node.id}`}
          className="rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-4"
        >
          <p className="font-display text-xl font-medium text-[var(--fg)]">
            {str("title", "Page Header")}
          </p>
          {str("subtitle") ? (
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">{str("subtitle")}</p>
          ) : null}
        </div>
      );
    case "grid":
      return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
    case "stat":
      return (
        <div className="rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] p-3.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--fg-muted)]">
            {str("label", "Metric")}
          </p>
          <p className="mt-1 font-display text-2xl font-normal text-[var(--fg)]">
            {str("value", "—")}
          </p>
        </div>
      );
    case "alert":
      return (
        <div
          id={`preview-node-${node.id}`}
          className="rounded-xl border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] p-3.5 text-xs text-[var(--status-unclear-fg)]"
        >
          <p className="font-semibold">{str("title", "Notice")}</p>
          <p className="mt-0.5">{str("body")}</p>
        </div>
      );
    case "card":
      return (
        <div
          id={`preview-node-${node.id}`}
          className="space-y-3 rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] p-4"
        >
          <div>
            <p className="text-sm font-semibold text-[var(--fg)]">{str("title", "Card")}</p>
            {str("body") ? (
              <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">{str("body")}</p>
            ) : null}
          </div>
          {children}
        </div>
      );
    case "table": {
      const cols = Array.isArray(props.columns) ? props.columns : ["Item", "Status"];
      const rows = Array.isArray(props.rows) ? props.rows : [];
      return (
        <div className="overflow-x-auto rounded-lg border border-[var(--ws-border)]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--ws-panel-subtle)] text-[var(--fg-secondary)]">
              <tr>
                {cols.map((c) => (
                  <th key={c} className="px-3 py-2 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ws-border)]">
              {rows.map((row) => (
                <tr key={row}>
                  {row.split("|").map((cell, idx) => (
                    <td key={idx} className="px-3 py-2 text-[var(--fg)]">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case "input":
      return (
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-[var(--fg)]">
            {str("label", "Input")}
          </span>
          <div className="min-h-9 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 py-2 text-xs text-[var(--fg-muted)]">
            {str("placeholder", "Enter value…")}
          </div>
        </div>
      );
    case "select": {
      const opts = Array.isArray(props.options) ? props.options : [];
      return (
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-[var(--fg)]">
            {str("label", "Select")}
          </span>
          <div className="min-h-9 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 py-2 text-xs text-[var(--fg-secondary)]">
            {opts.join(" · ") || "Options"}
          </div>
        </div>
      );
    }
    case "textarea":
      return (
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-[var(--fg)]">
            {str("label", "Notes")}
          </span>
          <div className="min-h-16 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-2.5 text-xs text-[var(--fg-muted)]">
            {str("placeholder", "Write notes…")}
          </div>
        </div>
      );
    case "checkbox":
      return (
        <p className="inline-flex items-center gap-2 text-xs text-[var(--fg-secondary)]">
          <span className="inline-block size-3.5 rounded border border-[var(--ws-border-strong)]" />
          <span>{str("label", "Option")}</span>
        </p>
      );
    case "button":
      return (
        <button
          type="button"
          onClick={() => node.target_node_id && onSelectNode(node.target_node_id)}
          className="ws-primary-cta inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold"
        >
          {str("label", "Action")}
        </button>
      );
    default:
      return (
        <div className="rounded-lg border border-dashed border-[var(--ws-border)] p-2 text-xs text-[var(--fg-muted)]">
          [{node.type}] {node.id}
          {children}
        </div>
      );
  }
}

export function PreviewStudioView({ projectId }: { projectId: string }) {
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const [selectedPageIdx, setSelectedPageIdx] = useState(0);
  const [mode, setMode] = useState<"preview" | "json">("preview");
  const [highlightedTarget, setHighlightedTarget] = useState<string | null>(null);

  if (!project) return <ProjectNotFoundState />;

  const pageSpec = project.visualPages[selectedPageIdx] ?? project.visualPages[0];
  const validation = pageSpec ? validateVisualPageSpec(pageSpec) : null;

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Visual Preview Studio"
        subtitle="Safe allowlisted React renderer for visual-spec-v1 JSON. Enforces 24 allowlisted component types (1 root-only page + 23 nested), depth, node count, 64 KB UTF-8 limit, and two-pass target_node_id validation."
        actions={
          <div className="inline-flex rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] p-0.5">
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium",
                mode === "preview" ? "ws-nav-active" : "text-[var(--fg-secondary)]",
              )}
            >
              <Eye className="size-3.5" aria-hidden="true" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("json")}
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium",
                mode === "json" ? "ws-nav-active" : "text-[var(--fg-secondary)]",
              )}
            >
              <Code2 className="size-3.5" aria-hidden="true" />
              <span>JSON Spec</span>
            </button>
          </div>
        }
      />

      {!pageSpec ? (
        <div className="ws-card rounded-2xl border-dashed p-8 text-center text-xs text-[var(--fg-secondary)]">
          No preview specifications available yet.
        </div>
      ) : (
        <div className="grid gap-4 @[780px]/ws:grid-cols-[240px_1fr]">
          {/* Page selector + Validation report */}
          <aside className="space-y-4">
            <div className="ws-card space-y-2 rounded-2xl p-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                Proposed Screens
              </p>
              <ul className="space-y-1.5">
                {project.visualPages.map((pg, i) => (
                  <li key={pg.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPageIdx(i);
                        setHighlightedTarget(null);
                      }}
                      className={cn(
                        "w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                        i === selectedPageIdx
                          ? "ws-nav-active border-transparent"
                          : "border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] text-[var(--fg)]",
                      )}
                    >
                      <p className="font-semibold">{pg.title}</p>
                      <p className="font-mono text-[10px] opacity-80">{pg.route}</p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {validation ? (
              <div className="ws-card space-y-2 rounded-2xl p-4 text-xs">
                <div className="flex items-center gap-1.5">
                  {validation.valid ? (
                    <CheckCircle2
                      className="size-4 text-[var(--status-confirmed-fg)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="size-4 text-[var(--status-missing-fg)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="font-semibold text-[var(--fg)]">
                    {validation.valid ? "Spec Valid (v1)" : "Validation Failed"}
                  </span>
                </div>
                <dl className="space-y-1 font-mono text-[10px] text-[var(--fg-secondary)]">
                  <div className="flex justify-between">
                    <dt>Nodes</dt>
                    <dd>
                      {validation.nodeCount} / {VISUAL_SPEC_LIMITS.maxNodes}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Depth</dt>
                    <dd>
                      {validation.maxDepthSeen} / {VISUAL_SPEC_LIMITS.maxDepth}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>UTF-8 size</dt>
                    <dd>
                      {validation.byteLength}B / {VISUAL_SPEC_LIMITS.maxPayloadBytes}B
                    </dd>
                  </div>
                </dl>
                {validation.errors.length > 0 ? (
                  <ul className="space-y-1 text-[11px] text-[var(--status-missing-fg)]">
                    {validation.errors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                ) : null}
                <p className="flex items-center gap-1 pt-1 text-[10px] text-[var(--fg-muted)]">
                  <ShieldCheck className="size-3" aria-hidden="true" />
                  <span>No arbitrary code execution</span>
                </p>
              </div>
            ) : null}
          </aside>

          {/* Rendered Preview OR JSON Spec */}
          <section className="ws-card rounded-2xl p-5">
            {highlightedTarget ? (
              <p className="mb-3 rounded-lg border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] px-3 py-1.5 text-xs text-[var(--status-proposed-fg)]">
                Resolved forward/target reference: <code>#{highlightedTarget}</code>
              </p>
            ) : null}

            {mode === "preview" ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--ws-border)] pb-3 text-xs text-[var(--fg-muted)]">
                  <span className="font-mono">{pageSpec.route}</span>
                  <span>Proposed Wireframe · Not live backend UI</span>
                </div>
                <AllowlistedNode
                  node={pageSpec.root}
                  onSelectNode={(targetId) => setHighlightedTarget(targetId)}
                />
              </div>
            ) : (
              <pre
                tabIndex={0}
                aria-label="Visual specification JSON"
                className="max-h-[520px] overflow-auto rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-4 font-mono text-[11px] leading-relaxed text-[var(--fg)]"
              >
                {JSON.stringify(pageSpec, null, 2)}
              </pre>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
