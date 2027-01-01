"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileText,
} from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";
import { invalidatePrecisionProjectQueries } from "@/lib/api/precision-query";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";

export function ExportsView({ projectId }: { projectId: string }) {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const recordLocalExport = useWorkspaceStore((s) => s.recordExportArtifact);

  const [copied, setCopied] = useState(false);
  const [busyFormat, setBusyFormat] = useState<"MARKDOWN" | "JSON" | "PDF" | "DOCX" | null>(null);
  const [exportNotice, setExportNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  if (!project) return <ProjectNotFoundState />;

  const markdown = [
    `# ${project.name}`,
    "",
    `> Precision Project Brief — Baseline 9 Sections (v${project.versions[0]?.versionNumber ?? 1})`,
    "",
    ...project.briefSections.flatMap((s) => [`## ${s.title}`, "", s.content, ""]),
  ].join("\n");

  const jsonPayload = JSON.stringify(
    {
      schema_version: "precision-export-v1",
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
        original_request: project.originalRequest,
        lifecycle_status: project.status,
        job_state: project.jobState,
        is_demo_fixture: project.isDemoFixture,
      },
      requirements: project.requirements,
      gaps: project.gaps,
      clarifications: project.clarifications,
      architecture: project.architecture,
      decisions: project.decisions,
      deliverables_official: project.deliverables.filter((d) => d.approvalState === "APPROVED"),
      deliverables_proposed_separate: project.deliverables.filter(
        (d) => d.approvalState === "PROPOSED",
      ),
      brief_sections: project.briefSections,
    },
    null,
    2,
  );

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = async (
    format: "MARKDOWN" | "JSON",
    content: string,
    filename: string,
    mime: string,
  ) => {
    setExportNotice(null);
    if (dataMode === "live") {
      setBusyFormat(format);
      try {
        // Require backend confirmation before marking export successful or downloading.
        const saved = await precisionApi.recordExport(project.id, format);
        recordLocalExport(project.id, {
          id: saved.id,
          format: saved.export_format,
          status: saved.status,
          createdAt: saved.created_at,
          byteSize: saved.byte_size ?? new TextEncoder().encode(content).length,
          briefId: saved.brief_id ?? null,
          blueprintVersionId: saved.blueprint_version_id ?? null,
        });
        await invalidatePrecisionProjectQueries(project.id);
        triggerDownload(content, filename, mime);
        setExportNotice({
          tone: "success",
          message: `${format} export confirmed by FastAPI and downloaded (${filename}).`,
        });
      } catch (err) {
        setExportNotice({
          tone: "error",
          message:
            err instanceof Error
              ? `Export could not be recorded in PostgreSQL: ${err.message}`
              : "Export could not be recorded in PostgreSQL.",
        });
      } finally {
        setBusyFormat(null);
      }
      return;
    }

    triggerDownload(content, filename, mime);
    setExportNotice({
      tone: "success",
      message: `Downloaded ${filename} (demo session — not persisted to backend).`,
    });
  };

  const handleServerExport = async (format: "PDF" | "DOCX") => {
    setExportNotice(null);
    if (dataMode !== "live") {
      setExportNotice({
        tone: "error",
        message: "PDF and DOCX generation require a live authenticated PostgreSQL project.",
      });
      return;
    }
    setBusyFormat(format);
    try {
      const { blob, filename, exportId, sha256 } = await precisionApi.generateExportBlob(
        project.id,
        format,
      );
      recordLocalExport(project.id, {
        id: exportId || `exp-${Date.now()}`,
        format,
        status: "READY",
        createdAt: new Date().toISOString(),
        byteSize: blob.size,
        briefId: null,
        blueprintVersionId: null,
      });
      await invalidatePrecisionProjectQueries(project.id);
      triggerBlobDownload(blob, filename);
      setExportNotice({
        tone: "success",
        message: `${format} generated server-side and downloaded (${filename}${sha256 ? `, SHA-256 ${sha256.slice(0, 12)}…` : ""}).`,
      });
    } catch (err) {
      setExportNotice({
        tone: "error",
        message: err instanceof Error ? err.message : `Failed to generate ${format} export.`,
      });
    } finally {
      setBusyFormat(null);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setExportNotice({
        tone: "error",
        message: "Clipboard access was blocked by the browser. Download the .md file instead.",
      });
    }
  };

  const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Export Center"
        subtitle="Export your traceable brief as Copy, Markdown (.md), structured JSON (.json), or server-rendered PDF / DOCX. Live exports record in PostgreSQL and succeed only after backend confirmation."
      />

      {exportNotice ? (
        <div
          role={exportNotice.tone === "error" ? "alert" : "status"}
          className={
            exportNotice.tone === "error"
              ? "inline-flex items-center gap-2 rounded-xl border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-4 py-2.5 text-xs font-medium text-[var(--status-missing-fg)]"
              : "inline-flex items-center gap-2 rounded-xl border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-4 py-2.5 text-xs font-medium text-[var(--status-confirmed-fg)]"
          }
        >
          {exportNotice.tone === "error" ? (
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          )}
          <span>{exportNotice.message}</span>
        </div>
      ) : null}

      <div className="grid gap-4 @[680px]/ws:grid-cols-2 @[980px]/ws:grid-cols-4">
        <div className="ws-card flex flex-col justify-between gap-3 rounded-2xl p-5">
          <div className="space-y-2.5">
            <Copy className="size-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="font-display text-xl font-medium text-[var(--fg)]">Copy Brief</h2>
            <p className="text-xs text-[var(--fg-secondary)]">
              Copy the formatted 9-section Markdown brief straight to your clipboard.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="ws-primary-cta inline-flex min-h-9 w-fit items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
          >
            {copied ? (
              <Check className="size-3.5" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )}
            <span>{copied ? "Copied to clipboard" : "Copy Markdown"}</span>
          </button>
        </div>

        <div className="ws-card flex flex-col justify-between gap-3 rounded-2xl p-5">
          <div className="space-y-2.5">
            <FileText className="size-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="font-display text-xl font-medium text-[var(--fg)]">Markdown (.md)</h2>
            <p className="text-xs text-[var(--fg-secondary)]">
              Clean, portable editorial brief ready for Git repositories or client review docs.
            </p>
          </div>
          <button
            type="button"
            disabled={busyFormat !== null}
            onClick={() =>
              void handleExport(
                "MARKDOWN",
                markdown,
                `${slug}-brief.md`,
                "text/markdown;charset=utf-8",
              )
            }
            className="ws-primary-cta inline-flex min-h-9 w-fit items-center gap-1.5 rounded-full px-4 text-xs font-semibold disabled:opacity-60"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>{busyFormat === "MARKDOWN" ? "Recording…" : "Download .md"}</span>
          </button>
        </div>

        <div className="ws-card flex flex-col justify-between gap-3 rounded-2xl p-5">
          <div className="space-y-2.5">
            <FileCode2 className="size-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="font-display text-xl font-medium text-[var(--fg)]">Structured JSON</h2>
            <p className="text-xs text-[var(--fg-secondary)]">
              Full traceable blueprint keeping official and proposed deliverables strictly separate.
            </p>
          </div>
          <button
            type="button"
            disabled={busyFormat !== null}
            onClick={() =>
              void handleExport(
                "JSON",
                jsonPayload,
                `${slug}-blueprint.json`,
                "application/json;charset=utf-8",
              )
            }
            className="ws-primary-cta inline-flex min-h-9 w-fit items-center gap-1.5 rounded-full px-4 text-xs font-semibold disabled:opacity-60"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>{busyFormat === "JSON" ? "Recording…" : "Download .json"}</span>
          </button>
        </div>

        <div className="ws-card flex flex-col justify-between gap-3 rounded-2xl p-5">
          <div className="space-y-2.5">
            <FileText className="size-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="font-display text-xl font-medium text-[var(--fg)]">PDF &amp; DOCX</h2>
            <p className="text-xs text-[var(--fg-secondary)]">
              Server-rendered documents with Aubergine styling, verbatim request, and separated
              scope.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyFormat !== null || dataMode !== "live"}
              onClick={() => void handleServerExport("PDF")}
              className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold disabled:opacity-50"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>{busyFormat === "PDF" ? "Generating…" : "PDF"}</span>
            </button>
            <button
              type="button"
              disabled={busyFormat !== null || dataMode !== "live"}
              onClick={() => void handleServerExport("DOCX")}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--ws-border-strong)] px-3.5 text-xs font-semibold text-[var(--fg)] disabled:opacity-50"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>{busyFormat === "DOCX" ? "Generating…" : "DOCX"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Persisted Export History */}
      <section className="ws-card space-y-3 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-medium text-[var(--fg)]">Export History</h2>
          <span className="font-mono text-[10px] text-[var(--fg-muted)]">
            {project.exports.length} recorded
          </span>
        </div>
        {project.exports.length === 0 ? (
          <p className="text-xs text-[var(--fg-secondary)]">
            {dataMode === "live"
              ? "No backend-recorded exports yet for this project."
              : "Export history persists in PostgreSQL once signed in to a live workspace."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--ws-border)] text-[var(--fg-secondary)]">
                <tr>
                  <th className="py-2 pe-4 font-semibold">Format</th>
                  <th className="py-2 pe-4 font-semibold">Status</th>
                  <th className="py-2 pe-4 font-semibold">Size</th>
                  <th className="py-2 font-semibold">Recorded (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ws-border)]">
                {project.exports.map((ex) => (
                  <tr key={ex.id}>
                    <td className="py-2.5 pe-4 font-mono text-[11px] font-semibold text-[var(--accent)]">
                      {ex.format}
                    </td>
                    <td className="py-2.5 pe-4 font-mono text-[10.5px] text-[var(--fg)]">
                      {ex.status}
                    </td>
                    <td className="py-2.5 pe-4 font-mono text-[10.5px] text-[var(--fg-muted)]">
                      {ex.byteSize !== null ? `${ex.byteSize} B` : "Metadata only"}
                    </td>
                    <td className="py-2.5 font-mono text-[10.5px] text-[var(--fg-muted)]">
                      {ex.createdAt.slice(0, 16).replace("T", " ")} UTC
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ws-card space-y-2 rounded-2xl p-5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
          Live Markdown Export Preview
        </p>
        <pre
          tabIndex={0}
          aria-label="Markdown export preview"
          className="max-h-96 overflow-auto rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-4 font-mono text-[11px] leading-relaxed text-[var(--fg)]"
        >
          {markdown}
        </pre>
      </section>
    </div>
  );
}
