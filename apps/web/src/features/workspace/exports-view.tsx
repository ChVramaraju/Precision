"use client";

import { useState } from "react";
import { Check, Copy, Download, FileCode2, FileText } from "lucide-react";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";

export function ExportsView({ projectId }: { projectId: string }) {
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const [copied, setCopied] = useState(false);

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

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Export Center"
        subtitle="P0 formats are live client-side exports from your current project data: Copy, Markdown (.md), and structured JSON (.json). PDF and DOCX are deferred to a later approved phase."
      />

      <div className="grid gap-4 @[680px]/ws:grid-cols-3">
        <div className="ws-card space-y-3 rounded-2xl p-5">
          <Copy className="size-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-xl font-medium text-[var(--fg)]">Copy Brief</h2>
          <p className="text-xs text-[var(--fg-secondary)]">
            Copy the formatted 9-section Markdown brief straight to your clipboard.
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
          >
            {copied ? (
              <Check className="size-3.5" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )}
            <span>{copied ? "Copied to clipboard" : "Copy Markdown"}</span>
          </button>
        </div>

        <div className="ws-card space-y-3 rounded-2xl p-5">
          <FileText className="size-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-xl font-medium text-[var(--fg)]">Markdown (.md)</h2>
          <p className="text-xs text-[var(--fg-secondary)]">
            Clean, portable editorial brief ready for Git repositories or client review docs.
          </p>
          <button
            type="button"
            onClick={() =>
              downloadFile(markdown, `${slug}-brief.md`, "text/markdown;charset=utf-8")
            }
            className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>Download .md</span>
          </button>
        </div>

        <div className="ws-card space-y-3 rounded-2xl p-5">
          <FileCode2 className="size-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-xl font-medium text-[var(--fg)]">Structured JSON</h2>
          <p className="text-xs text-[var(--fg-secondary)]">
            Full traceable blueprint keeping official and proposed deliverables strictly separate.
          </p>
          <button
            type="button"
            onClick={() =>
              downloadFile(jsonPayload, `${slug}-blueprint.json`, "application/json;charset=utf-8")
            }
            className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>Download .json</span>
          </button>
        </div>
      </div>

      <p className="rounded-xl border border-dashed border-[var(--ws-border-strong)] p-4 text-xs text-[var(--fg-secondary)]">
        <strong className="text-[var(--fg)]">Deferred formats:</strong> PDF and DOCX server-side
        exports are intentionally excluded from P0 to avoid dead buttons.
      </p>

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
