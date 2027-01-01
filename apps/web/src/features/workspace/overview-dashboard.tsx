"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronRight,
  FileText,
  FolderKanban,
  Layers,
  MessageSquare,
  Plus,
  Scale,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "./workspace-store";
import {
  PROJECT_LIFECYCLE_LABELS,
  computeProjectProgress,
  computeWorkspaceStats,
  type ProjectLifecycleStatus,
} from "./workspace-types";

function lifecycleTone(status: ProjectLifecycleStatus): string {
  switch (status) {
    case "READY":
      return "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]";
    case "NEEDS_REVIEW":
    case "CLARIFICATION_PENDING":
      return "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]";
    case "IN_PROGRESS":
    case "ANALYSING":
      return "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]";
    default:
      return "border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-fg)]";
  }
}

export function OverviewDashboard() {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const projects = useWorkspaceStore((s) => s.projects);
  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId);
  const activities = useWorkspaceStore((s) => s.activities);

  const stats = computeWorkspaceStats(projects);
  const activeProjects = projects.filter((p) => p.status !== "ARCHIVED");
  const primary = activeProjects.find((p) => p.id === activeProjectId) ?? activeProjects[0];
  const base = primary ? `/workspace/projects/${primary.id}` : "/workspace/projects/new";
  const projHref = (suffix: string) => (primary ? `${base}/${suffix}` : "/workspace/projects/new");

  const kpiCards = [
    {
      label: "Total Projects",
      value: stats.totalProjects,
      icon: FolderKanban,
      accent: "#c9a86a",
      path: "M2 22 C18 20, 26 8, 42 12 C56 16, 68 4, 86 6",
    },
    {
      label: "In Progress",
      value: stats.inProgress,
      icon: Activity,
      accent: "#e845c4",
      path: "M2 20 C16 20, 24 6, 38 14 C52 22, 66 8, 86 10",
    },
    {
      label: "Completed Briefs",
      value: stats.completedBriefs,
      icon: FileText,
      accent: "#c9a86a",
      path: "M2 24 C18 22, 32 18, 48 12 C62 8, 72 4, 86 3",
    },
    {
      label: "Pending Clarifications",
      value: stats.pendingClarifications,
      icon: MessageSquare,
      accent: "#b85ea6",
      path: "M2 14 C18 24, 34 8, 52 16 C68 22, 74 10, 86 12",
    },
  ];

  const workflowStages = [
    { label: "Request", href: "/workspace/projects/new", icon: FileText },
    { label: "Understand", href: projHref("requirements"), icon: Search },
    { label: "Clarify", href: projHref("clarifications"), icon: MessageSquare },
    { label: "Design", href: projHref("architecture"), icon: Layers },
    { label: "Decide", href: projHref("decisions"), icon: Scale },
    { label: "Blueprint", href: projHref("blueprint"), icon: BookOpen },
    { label: "Brief", href: projHref("brief"), icon: FileText },
  ];

  const continueSteps = primary
    ? [
        {
          label: "Requirements",
          href: `${base}/requirements`,
          done: primary.requirements.some((r) => r.reviewStatus !== "UNREVIEWED"),
          current: primary.requirements.some((r) => r.reviewStatus === "UNREVIEWED"),
        },
        {
          label: "Clarifications",
          href: `${base}/clarifications`,
          done:
            primary.clarifications.length > 0 &&
            primary.clarifications.every((q) => q.status === "ANSWERED" || q.status === "RESOLVED"),
          current: primary.clarifications.some(
            (q) => q.status !== "ANSWERED" && q.status !== "RESOLVED",
          ),
        },
        {
          label: "Architecture",
          href: `${base}/architecture`,
          done: primary.architecture.some((a) => a.status === "ACCEPTED"),
          current: false,
        },
        {
          label: "Blueprint",
          href: `${base}/blueprint`,
          done: false,
          current: false,
        },
        {
          label: "Brief",
          href: `${base}/brief`,
          done: primary.status === "READY",
          current: false,
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      {/* Greeting row */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-1">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-[var(--fg)] sm:text-[34px]">
            Welcome to <span className="italic text-[var(--accent)]">Precision</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-secondary)]">
            Let&apos;s turn your next project idea into something precise.
            <span className="ms-2 rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--fg-muted)]">
              {dataMode === "live"
                ? "Live PostgreSQL · precision_app"
                : "Sample fixtures · Demo session"}
            </span>
          </p>
        </div>

        <Link
          href="/workspace/projects/new"
          className="ws-primary-cta inline-flex min-h-10 items-center gap-2 rounded-full px-5 text-xs font-semibold transition-all hover:-translate-y-0.5 hover:brightness-105 sm:text-sm"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>Create New Project</span>
        </Link>
      </div>

      {/* 4 KPI Summary Cards (computed live from store — reflows by container width, not viewport) */}
      <section
        aria-label="Workspace summary metrics"
        className="grid gap-3.5 @[480px]/ws:grid-cols-2 @[920px]/ws:grid-cols-4"
      >
        {kpiCards.map(({ label, value, icon: Icon, accent, path }) => (
          <div
            key={label}
            className="ws-card relative overflow-hidden rounded-2xl p-4 transition-colors hover:border-[var(--ws-border-strong)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] text-[var(--accent)]">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-display text-3xl font-normal leading-none text-[var(--fg)]">
                    {value}
                  </p>
                  <p className="mt-1.5 text-[11px] font-medium text-[var(--fg-secondary)]">
                    {label}
                  </p>
                </div>
              </div>
              <svg
                viewBox="0 0 88 28"
                className="mt-auto h-7 w-16 shrink-0 opacity-75"
                aria-hidden="true"
              >
                <path d={path} fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        ))}
      </section>

      {/* Middle Bento: Continue Your Work + Quick Actions */}
      <div className="grid gap-4 @[880px]/ws:grid-cols-[1.65fr_1fr]">
        <section className="ws-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-medium text-[var(--fg)]">
                Continue Your Work
              </h2>
            </div>
            {primary ? (
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                  lifecycleTone(primary.status),
                )}
              >
                {PROJECT_LIFECYCLE_LABELS[primary.status]}
              </span>
            ) : null}
          </div>

          {primary ? (
            <div className="mt-4 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <span
                  aria-hidden="true"
                  className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--ws-border-strong)] bg-gradient-to-br from-[#6e2468]/80 to-[#2a0a2e]/90 text-[#ffd88a]"
                >
                  <Building2 className="size-7" />
                </span>

                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-xl font-medium leading-snug text-[var(--fg)]">
                    {primary.name}
                  </h3>
                  <p className="mt-0.5 line-clamp-2 text-xs text-[var(--fg-secondary)]">
                    {primary.description}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-[var(--fg-muted)]">
                    {stats.requirementsAwaitingReview} requirement(s) awaiting review across active
                    projects
                  </p>
                </div>

                <Link
                  href={`${base}/requirements`}
                  className="ws-primary-cta inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold sm:w-auto"
                >
                  <span>Continue</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* 5-Stage Progress Stepper */}
              <ol className="mt-5 grid grid-cols-2 gap-2 border-t border-[var(--ws-border)] pt-4 sm:grid-cols-5">
                {continueSteps.map((step) => (
                  <li key={step.label}>
                    <Link
                      href={step.href}
                      className="flex flex-col items-center gap-1.5 rounded-lg p-1.5 text-center transition-colors hover:bg-[var(--ws-panel-bg)]"
                    >
                      <span
                        className={cn(
                          "inline-flex size-5 items-center justify-center rounded-full border",
                          step.done
                            ? "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]"
                            : step.current
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                              : "border-[var(--ws-border-strong)] text-[var(--fg-muted)]",
                        )}
                      >
                        {step.done ? (
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        ) : (
                          <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                        )}
                      </span>
                      <span className="text-[10.5px] font-medium text-[var(--fg-secondary)]">
                        {step.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-[var(--ws-border-strong)] p-6 text-center">
              <p className="text-sm font-medium text-[var(--fg)]">Create your first project</p>
              <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                Paste a vague client request to start traceable requirement discovery.
              </p>
              <Link
                href="/workspace/projects/new"
                className="ws-primary-cta mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>New Project</span>
              </Link>
            </div>
          )}
        </section>

        {/* Quick Actions */}
        <section className="ws-card rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <Zap className="size-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-medium text-[var(--fg)]">Quick Actions</h2>
          </div>

          <ul className="mt-3.5 space-y-2">
            {[
              { label: "Analyze a New Request", href: "/workspace/projects/new", icon: Sparkles },
              { label: "View My Projects", href: "/workspace/projects", icon: FolderKanban },
              { label: "Generate a Brief", href: projHref("brief"), icon: FileText },
              {
                label: "Review Pending Items",
                href: projHref("clarifications"),
                icon: MessageSquare,
              },
            ].map(({ label, href, icon: Icon }) => (
              <li key={label}>
                <Link
                  href={href}
                  className="flex min-h-10 items-center justify-between gap-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] px-3.5 text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--ws-border-strong)] hover:bg-[var(--ws-panel-bg)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  <ChevronRight className="size-3.5 text-[var(--fg-muted)]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Connected 7-Node Project Workflow */}
      <section className="ws-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <h2 className="font-display text-lg font-medium text-[var(--fg)]">
                Project Workflow
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
              Your complete journey from a vague request to a development-ready brief.
            </p>
          </div>
        </div>

        <ol className="mt-4 grid grid-cols-2 gap-2.5 @[520px]/ws:grid-cols-4 @[920px]/ws:grid-cols-7">
          {workflowStages.map(({ label, href, icon: Icon }, i) => (
            <li key={label}>
              <Link
                href={href}
                className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-3 text-center transition-all hover:-translate-y-0.5 hover:border-[var(--ws-border-strong)] hover:bg-[var(--ws-panel-bg)]"
              >
                <span className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--ws-border-strong)] text-[var(--accent)]">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-semibold text-[var(--fg)]">{label}</span>
                <span className="font-mono text-[9px] text-[var(--fg-muted)]">0{i + 1}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* Bottom Row: Recent Projects + Recent Activity */}
      <div className="grid gap-4 @[880px]/ws:grid-cols-[1.55fr_1fr]">
        <section className="ws-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-medium text-[var(--fg)]">Recent Projects</h2>
            <Link
              href="/workspace/projects"
              className="text-xs font-medium text-[var(--accent)] hover:underline"
            >
              View all
            </Link>
          </div>

          <ul className="mt-3.5 divide-y divide-[var(--ws-border)]">
            {activeProjects.slice(0, 4).map((project) => {
              const progress = computeProjectProgress(project);
              return (
                <li key={project.id}>
                  <Link
                    href={`/workspace/projects/${project.id}/requirements`}
                    className="flex flex-wrap items-center gap-3 py-3 transition-colors hover:bg-[var(--ws-panel-subtle)]/60 sm:flex-nowrap sm:rounded-lg sm:px-2"
                  >
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] text-[var(--accent)]">
                      <FolderKanban className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--fg)]">
                        {project.name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--fg-secondary)]">
                        {project.description}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                        lifecycleTone(project.status),
                      )}
                    >
                      {PROJECT_LIFECYCLE_LABELS[project.status]}
                    </span>
                    <div className="hidden w-24 items-center gap-2 sm:flex">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#c9a86a] to-[#e845c4]"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                        {progress}%
                      </span>
                    </div>
                    <ChevronRight className="size-4 text-[var(--fg-muted)]" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="ws-card rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <Activity className="size-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-medium text-[var(--fg)]">Recent Activity</h2>
          </div>

          <ul className="mt-3.5 space-y-3">
            {activities.slice(0, 5).map((event) => (
              <li
                key={event.id}
                className="flex items-start justify-between gap-3 border-b border-[var(--ws-border)] pb-3 last:border-b-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--fg)]">{event.summary}</p>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--fg-secondary)]">
                    {event.projectName} · {event.actor}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-[var(--fg-muted)]">
                  {event.timestamp}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
