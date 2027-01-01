"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Code2, Eye, Plus, ShieldCheck } from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";
import { invalidatePrecisionProjectQueries } from "@/lib/api/precision-query";
import { cn } from "@/lib/utils";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import {
  ALLOWED_VISUAL_TYPES,
  SAFE_URL_SCHEME_RE,
  VISUAL_SPEC_LIMITS,
  validateVisualPageSpec,
} from "./visual-spec-validator";
import { useWorkspaceStore } from "./workspace-store";
import type { VisualNodeV1 } from "./workspace-types";

/**
 * Strict allowlisted React component renderer for `visual-spec-v1`.
 * Supports all 24 canonical component types (1 root-only `page` + 23 nested).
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
  const num = (key: string, fallback: number) =>
    typeof props[key] === "number" && Number.isFinite(props[key]) ? props[key] : fallback;
  const bool = (key: string, fallback = false) =>
    typeof props[key] === "boolean" ? props[key] : fallback;
  const strList = (key: string): string[] =>
    Array.isArray(props[key])
      ? props[key].filter((item): item is string => typeof item === "string")
      : [];

  if (!ALLOWED_VISUAL_TYPES.has(node.type)) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3 py-2 text-xs text-[var(--status-missing-fg)]"
      >
        Blocked disallowed component type: <code>{node.type}</code>
      </div>
    );
  }

  const children = (node.children ?? []).map((child) => (
    <AllowlistedNode key={child.id} node={child} onSelectNode={onSelectNode} />
  ));

  switch (node.type) {
    case "page":
      return (
        <div id={`preview-node-${node.id}`} className="space-y-4">
          {str("description") ? (
            <p className="text-xs text-[var(--fg-muted)]">{str("description")}</p>
          ) : null}
          {children}
        </div>
      );
    case "section": {
      const tone = str("tone");
      return (
        <section
          id={`preview-node-${node.id}`}
          className={cn(
            "space-y-3 rounded-xl border p-4",
            tone === "subtle"
              ? "border-[var(--ws-border)] bg-[var(--ws-panel-subtle)]"
              : "border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)]",
          )}
        >
          {str("title") || str("subtitle") ? (
            <div>
              {str("title") ? (
                <p className="text-sm font-semibold text-[var(--fg)]">{str("title")}</p>
              ) : null}
              {str("subtitle") ? (
                <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">{str("subtitle")}</p>
              ) : null}
            </div>
          ) : null}
          {children}
        </section>
      );
    }
    case "header":
      return (
        <header
          id={`preview-node-${node.id}`}
          className={cn(
            "rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-4",
            str("align") === "center" && "text-center",
            str("align") === "right" && "text-right",
          )}
        >
          <p className="font-display text-xl font-medium text-[var(--fg)]">
            {str("title", "Page Header")}
          </p>
          {str("subtitle") ? (
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">{str("subtitle")}</p>
          ) : null}
          {children.length > 0 ? <div className="mt-3 space-y-2">{children}</div> : null}
        </header>
      );
    case "footer":
      return (
        <footer
          id={`preview-node-${node.id}`}
          className={cn(
            "rounded-lg border-t border-[var(--ws-border)] px-3 py-2.5 text-[11px] text-[var(--fg-muted)]",
            str("align") === "center" && "text-center",
            str("align") === "right" && "text-right",
          )}
        >
          {str("text", "Proposed footer")}
          {children}
        </footer>
      );
    case "nav": {
      const items = strList("items");
      const vertical = str("orientation") === "vertical";
      return (
        <nav
          id={`preview-node-${node.id}`}
          aria-label="Wireframe navigation"
          className={cn(
            "flex gap-1.5 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-2",
            vertical ? "flex-col" : "flex-wrap items-center",
          )}
        >
          {items.map((item) => (
            <span
              key={item}
              className="rounded-lg bg-[var(--ws-panel-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg)]"
            >
              {item}
            </span>
          ))}
          {children}
        </nav>
      );
    }
    case "grid": {
      const cols = Math.max(1, Math.min(4, Math.round(num("columns", 3))));
      const colClass =
        cols === 1
          ? "grid-cols-1"
          : cols === 2
            ? "sm:grid-cols-2"
            : cols === 4
              ? "sm:grid-cols-2 lg:grid-cols-4"
              : "sm:grid-cols-2 lg:grid-cols-3";
      return (
        <div id={`preview-node-${node.id}`} className={cn("grid gap-3", colClass)}>
          {children}
        </div>
      );
    }
    case "stack": {
      const horizontal = str("direction") === "horizontal";
      const align = str("align");
      return (
        <div
          id={`preview-node-${node.id}`}
          className={cn(
            "flex gap-2.5",
            horizontal ? "flex-row flex-wrap" : "flex-col",
            align === "center" && "items-center",
            align === "end" && "items-end",
            align === "start" && "items-start",
          )}
        >
          {children}
        </div>
      );
    }
    case "card":
      return (
        <div
          id={`preview-node-${node.id}`}
          className={cn(
            "space-y-3 rounded-xl border bg-[var(--ws-panel-bg)] p-4",
            str("emphasis") === "strong"
              ? "border-[var(--accent)]"
              : "border-[var(--ws-border-strong)]",
          )}
        >
          <div>
            <p className="text-sm font-semibold text-[var(--fg)]">{str("title", "Card")}</p>
            {str("subtitle") ? (
              <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">{str("subtitle")}</p>
            ) : null}
          </div>
          {children}
        </div>
      );
    case "heading": {
      const level = Math.max(1, Math.min(4, Math.round(num("level", 2))));
      const cls =
        level === 1
          ? "font-display text-2xl font-medium text-[var(--fg)]"
          : level === 2
            ? "font-display text-xl font-medium text-[var(--fg)]"
            : level === 3
              ? "text-base font-semibold text-[var(--fg)]"
              : "text-sm font-semibold text-[var(--fg)]";
      return (
        <p id={`preview-node-${node.id}`} className={cls} role="heading" aria-level={level}>
          {str("text", "Heading")}
        </p>
      );
    }
    case "text":
      return (
        <p
          id={`preview-node-${node.id}`}
          className={cn(
            "text-xs leading-relaxed",
            bool("muted") ? "text-[var(--fg-muted)]" : "text-[var(--fg-secondary)]",
          )}
        >
          {str("text")}
        </p>
      );
    case "badge":
      return (
        <span
          id={`preview-node-${node.id}`}
          className="inline-flex items-center rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent)]"
        >
          {str("text", str("status", "Badge"))}
        </span>
      );
    case "stat":
      return (
        <div
          id={`preview-node-${node.id}`}
          className="rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] p-3.5"
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--fg-muted)]">
            {str("label", "Metric")}
          </p>
          <p className="mt-1 font-display text-2xl font-normal text-[var(--fg)]">
            {str("value", "—")}
          </p>
          {str("delta") ? (
            <p className="mt-0.5 font-mono text-[10px] text-[var(--accent)]">{str("delta")}</p>
          ) : null}
        </div>
      );
    case "alert": {
      const tone = str("tone");
      const toneClass =
        tone === "error" || tone === "missing"
          ? "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]"
          : tone === "success" || tone === "confirmed"
            ? "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]"
            : "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]";
      return (
        <div
          id={`preview-node-${node.id}`}
          role="note"
          className={cn("rounded-xl border p-3.5 text-xs", toneClass)}
        >
          <p className="font-semibold">{str("title", "Notice")}</p>
          {str("message") ? <p className="mt-0.5">{str("message")}</p> : null}
        </div>
      );
    }
    case "table": {
      const cols = strList("columns").length > 0 ? strList("columns") : ["Item", "Status"];
      const rows = Array.isArray(props.rows) ? props.rows : [];
      return (
        <div
          id={`preview-node-${node.id}`}
          className="overflow-x-auto rounded-lg border border-[var(--ws-border)]"
        >
          <table className="w-full text-left text-xs">
            {str("caption") ? (
              <caption className="px-3 py-2 text-left text-[11px] text-[var(--fg-muted)]">
                {str("caption")}
              </caption>
            ) : null}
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
              {rows.map((row, rIdx) => {
                const cells = Array.isArray(row)
                  ? row.map((cell) => String(cell ?? ""))
                  : String(row ?? "").split("|");
                return (
                  <tr key={rIdx}>
                    {cells.map((cell, idx) => (
                      <td key={idx} className="px-3 py-2 text-[var(--fg)]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }
    case "list": {
      const items = strList("items");
      const ordered = bool("ordered");
      const Tag = ordered ? "ol" : "ul";
      return (
        <Tag
          id={`preview-node-${node.id}`}
          className={cn(
            "space-y-1.5 ps-5 text-xs text-[var(--fg-secondary)]",
            ordered ? "list-decimal" : "list-disc",
          )}
        >
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
          {children}
        </Tag>
      );
    }
    case "list-item":
      return (
        <li
          id={`preview-node-${node.id}`}
          className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg)]"
        >
          <span>{str("text", "Item")}</span>
          {str("meta") ? (
            <span className="font-mono text-[10px] text-[var(--fg-muted)]">{str("meta")}</span>
          ) : null}
        </li>
      );
    case "tabs": {
      const items = strList("items");
      const activeIdx = Math.max(0, Math.round(num("active_index", 0)));
      return (
        <div
          id={`preview-node-${node.id}`}
          role="tablist"
          aria-label="Wireframe tabs"
          className="flex flex-wrap gap-1 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-1"
        >
          {items.map((label, idx) => (
            <span
              key={label}
              role="tab"
              aria-selected={idx === activeIdx}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[11px] font-medium",
                idx === activeIdx ? "ws-nav-active" : "text-[var(--fg-secondary)]",
              )}
            >
              {label}
            </span>
          ))}
        </div>
      );
    }
    case "divider": {
      const vertical = str("orientation") === "vertical";
      if (vertical) {
        return (
          <div
            id={`preview-node-${node.id}`}
            role="separator"
            aria-orientation="vertical"
            className="mx-1 h-6 w-px bg-[var(--ws-border-strong)]"
          />
        );
      }
      return (
        <div id={`preview-node-${node.id}`} role="separator" className="flex items-center gap-3">
          <span className="h-px flex-1 bg-[var(--ws-border)]" />
          {str("label") ? (
            <span className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
              {str("label")}
            </span>
          ) : null}
          <span className="h-px flex-1 bg-[var(--ws-border)]" />
        </div>
      );
    }
    case "avatar": {
      const name = str("name", "User");
      const initials = str("initials") || name.slice(0, 2).toUpperCase();
      const size = str("size");
      return (
        <div id={`preview-node-${node.id}`} className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex items-center justify-center rounded-full border border-[var(--ws-border-strong)] bg-[var(--accent-soft)] font-mono font-semibold text-[var(--accent)]",
              size === "sm"
                ? "size-7 text-[10px]"
                : size === "lg"
                  ? "size-11 text-sm"
                  : "size-9 text-xs",
            )}
          >
            {initials}
          </span>
          <span className="text-xs font-medium text-[var(--fg)]">{name}</span>
        </div>
      );
    }
    case "input":
      return (
        <div id={`preview-node-${node.id}`} className="space-y-1">
          <span className="block text-[11px] font-medium text-[var(--fg)]">
            {str("label", "Input")}
            {bool("required") ? (
              <span className="ms-0.5 text-[var(--status-missing-fg)]">*</span>
            ) : null}
          </span>
          <div className="min-h-9 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 py-2 text-xs text-[var(--fg-muted)]">
            {str("placeholder", "Enter value…")}
          </div>
        </div>
      );
    case "select": {
      const opts = strList("options");
      return (
        <div id={`preview-node-${node.id}`} className="space-y-1">
          <span className="block text-[11px] font-medium text-[var(--fg)]">
            {str("label", "Select")}
            {bool("required") ? (
              <span className="ms-0.5 text-[var(--status-missing-fg)]">*</span>
            ) : null}
          </span>
          <div className="min-h-9 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3 py-2 text-xs text-[var(--fg-secondary)]">
            {opts.join(" · ") || str("placeholder", "Options")}
          </div>
        </div>
      );
    }
    case "textarea":
      return (
        <div id={`preview-node-${node.id}`} className="space-y-1">
          <span className="block text-[11px] font-medium text-[var(--fg)]">
            {str("label", "Notes")}
            {bool("required") ? (
              <span className="ms-0.5 text-[var(--status-missing-fg)]">*</span>
            ) : null}
          </span>
          <div className="min-h-16 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-2.5 text-xs text-[var(--fg-muted)]">
            {str("placeholder", "Write notes…")}
          </div>
        </div>
      );
    case "checkbox":
      return (
        <p
          id={`preview-node-${node.id}`}
          className="inline-flex items-center gap-2 text-xs text-[var(--fg-secondary)]"
        >
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex size-3.5 items-center justify-center rounded border border-[var(--ws-border-strong)]",
              bool("checked") && "bg-[var(--accent)] text-[var(--primary-fg)]",
            )}
          >
            {bool("checked") ? "✓" : ""}
          </span>
          <span>{str("label", "Option")}</span>
        </p>
      );
    case "button": {
      const href = str("href");
      const safeHref = href && SAFE_URL_SCHEME_RE.test(href) ? href : null;
      return (
        <button
          id={`preview-node-${node.id}`}
          type="button"
          disabled={bool("disabled")}
          title={safeHref ? `Preview target URL: ${safeHref}` : undefined}
          onClick={() => node.target_node_id && onSelectNode(node.target_node_id)}
          className="ws-primary-cta inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold disabled:opacity-50"
        >
          {str("label", "Action")}
        </button>
      );
    }
    default:
      return null;
  }
}

const DEFAULT_SPEC_DRAFT = JSON.stringify(
  {
    schema_version: "visual-spec-v1",
    id: "screen-overview",
    title: "Overview Screen",
    route: "/overview",
    root: {
      id: "root-page",
      type: "page",
      props: { description: "Proposed wireframe generated via schema-validated JSON." },
      children: [
        {
          id: "hdr-1",
          type: "header",
          props: { title: "Project Overview", subtitle: "Proposed workspace screen" },
        },
        {
          id: "alert-1",
          type: "alert",
          props: {
            tone: "info",
            title: "Human Review Required",
            message: "Proposed UI wireframe — separate from confirmed requirements.",
          },
        },
      ],
    },
  },
  null,
  2,
);

export function PreviewStudioView({ projectId }: { projectId: string }) {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const [selectedPageIdx, setSelectedPageIdx] = useState(0);
  const [mode, setMode] = useState<"preview" | "json">("preview");
  const [viewportPreset, setViewportPreset] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [highlightedTarget, setHighlightedTarget] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("Overview Screen");
  const [newRoute, setNewRoute] = useState("/overview");
  const [specDraft, setSpecDraft] = useState(DEFAULT_SPEC_DRAFT);
  const [createNotice, setCreateNotice] = useState<string | null>(null);
  const [createBusy, setCreateBusy] = useState(false);

  if (!project) return <ProjectNotFoundState />;

  const pageSpec = project.visualPages[selectedPageIdx] ?? project.visualPages[0];
  const validation = pageSpec ? validateVisualPageSpec(pageSpec) : null;

  const handleCreatePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateNotice(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(specDraft);
    } catch {
      setCreateNotice("Invalid JSON syntax. Fix formatting before saving.");
      return;
    }
    const candidate = parsed as Parameters<typeof validateVisualPageSpec>[0];
    const check = validateVisualPageSpec(candidate);
    if (!check.valid) {
      setCreateNotice(`Schema validation failed: ${check.errors.join(" | ")}`);
      return;
    }
    if (dataMode !== "live") {
      setCreateNotice("Sign in to a PostgreSQL-backed session to persist visual previews.");
      return;
    }
    setCreateBusy(true);
    try {
      await precisionApi.createVisualPreview(project.id, {
        title: newTitle.trim() || candidate.title,
        route_path: newRoute.trim() || candidate.route,
        spec_json: candidate,
        is_manually_edited: true,
      });
      await invalidatePrecisionProjectQueries(project.id);
      setCreateOpen(false);
      setCreateNotice(`Saved visual preview "${newTitle.trim()}" in PostgreSQL.`);
    } catch (err) {
      setCreateNotice(err instanceof Error ? err.message : "Could not save visual preview.");
    } finally {
      setCreateBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Visual Preview Studio"
        subtitle="Safe allowlisted React renderer for visual-spec-v1 JSON. Enforces 24 allowlisted component types (1 root-only page + 23 nested), depth, node count, 64 KB UTF-8 limit, and two-pass target_node_id validation."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {dataMode === "live" ? (
              <button
                type="button"
                onClick={() => {
                  setCreateOpen((v) => {
                    if (!v) {
                      setNewTitle("Overview Screen");
                      setNewRoute("/overview");
                      setSpecDraft(DEFAULT_SPEC_DRAFT);
                    }
                    return !v;
                  });
                }}
                className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>New Preview</span>
              </button>
            ) : null}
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
          </div>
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

      {createOpen && dataMode === "live" ? (
        <form onSubmit={handleCreatePreview} className="ws-card space-y-3 rounded-2xl p-5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              aria-label="Preview screen title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Screen title"
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs"
            />
            <input
              type="text"
              required
              aria-label="Preview route path"
              value={newRoute}
              onChange={(e) => setNewRoute(e.target.value)}
              placeholder="/overview"
              className="min-h-9 rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 font-mono text-xs"
            />
          </div>
          <label htmlFor="preview-json-draft" className="block font-semibold text-[var(--fg)]">
            visual-spec-v1 JSON (strictly validated; zero arbitrary HTML/JSX/JS)
          </label>
          <textarea
            id="preview-json-draft"
            rows={10}
            value={specDraft}
            onChange={(e) => setSpecDraft(e.target.value)}
            className="w-full rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-3 font-mono text-[11px] text-[var(--fg)]"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setCreateOpen(false);
                setNewTitle("Overview Screen");
                setNewRoute("/overview");
                setSpecDraft(DEFAULT_SPEC_DRAFT);
              }}
              className="min-h-9 rounded-full border border-[var(--ws-border)] px-4 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createBusy}
              className="ws-primary-cta min-h-9 rounded-full px-5 text-xs font-semibold disabled:opacity-50"
            >
              {createBusy ? "Validating & Saving…" : "Validate & Save Preview"}
            </button>
          </div>
        </form>
      ) : null}

      {!pageSpec ? (
        <div className="ws-card space-y-2 rounded-2xl border-dashed p-8 text-center text-xs text-[var(--fg-secondary)]">
          <p>No preview specifications available yet.</p>
          {dataMode === "live" ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Create First Preview</span>
            </button>
          ) : null}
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
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ws-border)] pb-3 text-xs text-[var(--fg-muted)]">
                  <span className="font-mono">{pageSpec.route}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Preview viewport width"
                      className="inline-flex rounded-full border border-[var(--ws-border)] p-0.5"
                    >
                      {(["desktop", "tablet", "mobile"] as const).map((vp) => (
                        <button
                          key={vp}
                          type="button"
                          onClick={() => setViewportPreset(vp)}
                          aria-pressed={viewportPreset === vp}
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[10.5px] font-medium capitalize",
                            viewportPreset === vp
                              ? "ws-nav-active"
                              : "text-[var(--fg-secondary)] hover:text-[var(--fg)]",
                          )}
                        >
                          {vp}
                        </button>
                      ))}
                    </div>
                    {dataMode === "live" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setNewTitle(pageSpec.title);
                          setNewRoute(pageSpec.route);
                          setSpecDraft(JSON.stringify(pageSpec, null, 2));
                          setCreateOpen(true);
                        }}
                        className="rounded-full border border-[var(--ws-border-strong)] px-2.5 py-0.5 text-[10.5px] font-medium text-[var(--fg)]"
                      >
                        Edit Spec
                      </button>
                    ) : null}
                  </div>
                </div>
                <div
                  className={cn(
                    "mx-auto transition-[max-width] duration-200",
                    viewportPreset === "mobile"
                      ? "max-w-[390px] rounded-2xl border border-[var(--ws-border-strong)] p-3"
                      : viewportPreset === "tablet"
                        ? "max-w-[768px] rounded-2xl border border-[var(--ws-border-strong)] p-4"
                        : "max-w-full",
                  )}
                >
                  <AllowlistedNode
                    node={pageSpec.root}
                    onSelectNode={(targetId) => setHighlightedTarget(targetId)}
                  />
                </div>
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
