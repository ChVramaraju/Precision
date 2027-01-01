"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { PROJECT_LIFECYCLE_LABELS, type WorkspaceProject } from "./workspace-types";
import { useWorkspaceStore } from "./workspace-store";

interface ProjectHeaderProps {
  project: WorkspaceProject;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}

const SUB_TABS = [
  { seg: "requirements", label: "Requirements" },
  { seg: "clarifications", label: "Clarifications" },
  { seg: "architecture", label: "Architecture" },
  { seg: "preview", label: "Preview Studio" },
  { seg: "decisions", label: "Decisions" },
  { seg: "blueprint", label: "Blueprint" },
  { seg: "brief", label: "Brief" },
  { seg: "deliverables", label: "Deliverables" },
  { seg: "exports", label: "Exports" },
  { seg: "history", label: "History" },
] as const;

export function ProjectHeader({ project, title, subtitle, actions }: ProjectHeaderProps) {
  const pathname = usePathname();
  const base = `/workspace/projects/${project.id}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
            <Link
              href="/workspace/projects"
              className="inline-flex items-center gap-1 hover:text-[var(--fg)]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Projects</span>
            </Link>
            <span aria-hidden="true">/</span>
            <span className="truncate font-medium text-[var(--fg-secondary)]">{project.name}</span>
            <span className="rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em]">
              {PROJECT_LIFECYCLE_LABELS[project.status]}
            </span>
          </div>
          <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-[var(--fg)]">
            {title}
          </h1>
          <p className="text-xs text-[var(--fg-secondary)] sm:text-sm">{subtitle}</p>
        </div>

        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>

      {/* Horizontal project sub-nav (scrollable on narrow screens) */}
      <nav
        aria-label="Project sections"
        className="flex gap-1.5 overflow-x-auto border-b border-[var(--ws-border)] pb-2.5"
      >
        {SUB_TABS.map((tab) => {
          const href = `${base}/${tab.seg}`;
          const active = pathname === href;
          return (
            <Link
              key={tab.seg}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "ws-nav-active border-transparent"
                  : "border-[var(--ws-border)] bg-[var(--ws-panel-bg)] text-[var(--fg-secondary)] hover:text-[var(--fg)]",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function ProjectNotFoundState() {
  const syncLoading = useWorkspaceStore((s) => s.syncLoading);
  if (syncLoading) {
    return (
      <div
        role="status"
        className="ws-card mx-auto max-w-lg rounded-2xl p-8 text-center text-xs text-[var(--fg-secondary)]"
      >
        Loading project workspace…
      </div>
    );
  }
  return (
    <div className="ws-card mx-auto max-w-lg rounded-2xl p-8 text-center">
      <h1 className="font-display text-2xl font-normal text-[var(--fg)]">Project not found</h1>
      <p className="mt-2 text-xs text-[var(--fg-secondary)]">
        This project ID does not exist in your current workspace session.
      </p>
      <Link
        href="/workspace/projects"
        className="ws-primary-cta mt-5 inline-flex min-h-9 items-center rounded-full px-5 text-xs font-semibold"
      >
        Return to Projects
      </Link>
    </div>
  );
}
