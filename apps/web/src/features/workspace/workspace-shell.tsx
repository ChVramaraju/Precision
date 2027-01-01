"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  CheckSquare,
  Download,
  FileText,
  FolderKanban,
  GitBranch,
  HelpCircle,
  History,
  Home,
  Layers,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Scale,
  Search,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { PrecisionWordmark } from "@/components/brand/precision-mark";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useAuth } from "@/features/auth/auth-provider";
import { cn } from "@/lib/utils";
import { PriyaPanel } from "./priya-panel";
import { WorkspaceAmbientBackdrop } from "./workspace-ambient";
import { useWorkspaceStore } from "./workspace-store";
import { WorkspaceLiveSync } from "./workspace-sync";

interface NavItem {
  label: string;
  href: string;
  icon: typeof Home;
  matchExact?: boolean;
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user: authUser, backendMe, profile, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);
  const syncLoading = useWorkspaceStore((s) => s.syncLoading);
  const syncError = useWorkspaceStore((s) => s.syncError);
  const setSyncStatus = useWorkspaceStore((s) => s.setSyncStatus);
  const projects = useWorkspaceStore((s) => s.projects);
  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId);
  const setActiveProjectId = useWorkspaceStore((s) => s.setActiveProjectId);
  const notifications = useWorkspaceStore((s) => s.notifications);
  const markAllRead = useWorkspaceStore((s) => s.markAllNotificationsRead);
  const priyaOpen = useWorkspaceStore((s) => s.priyaOpen);
  const setPriyaOpen = useWorkspaceStore((s) => s.setPriyaOpen);
  const commandOpen = useWorkspaceStore((s) => s.commandOpen);
  const setCommandOpen = useWorkspaceStore((s) => s.setCommandOpen);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobilePriyaOpen, setMobilePriyaOpen] = useState(false);
  const [priyaExpanded, setPriyaExpanded] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [query, setQuery] = useState("");

  // Sync active project from URL when viewing /workspace/projects/[projectId]/...
  useEffect(() => {
    const match = pathname.match(/^\/workspace\/projects\/([^/]+)/);
    const id = match?.[1];
    if (id && id !== "new" && projects.some((p) => p.id === id)) {
      setActiveProjectId(id);
    }
  }, [pathname, projects, setActiveProjectId]);

  // Restore user's desktop Priya rail visibility preference (UI boolean only — never sensitive data)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("precision.priya.open");
      if (saved === "false") setPriyaOpen(false);
    } catch {
      // Storage unavailable; keep default open state.
    }
  }, [setPriyaOpen]);

  // Ctrl+K / Cmd+K global command search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(!commandOpen);
      } else if (e.key === "Escape") {
        setCommandOpen(false);
        setNotifOpen(false);
        setMobileMenuOpen(false);
        setMobilePriyaOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commandOpen, setCommandOpen]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const projectHref = (suffix: string) =>
    activeProject ? `/workspace/projects/${activeProject.id}/${suffix}` : "/workspace/projects/new";

  const mainNav: NavItem[] = [
    { label: "Overview", href: "/workspace", icon: Home, matchExact: true },
    { label: "Projects", href: "/workspace/projects", icon: FolderKanban, matchExact: true },
    { label: "New Project", href: "/workspace/projects/new", icon: Plus, matchExact: true },
  ];

  const intelligenceNav: NavItem[] = [
    { label: "Requirements", href: projectHref("requirements"), icon: CheckSquare },
    { label: "Clarifications", href: projectHref("clarifications"), icon: MessageSquare },
    { label: "Architecture", href: projectHref("architecture"), icon: Layers },
    { label: "Preview Studio", href: projectHref("preview"), icon: LayoutTemplate },
    { label: "Decisions", href: projectHref("decisions"), icon: Scale },
    { label: "Blueprint", href: projectHref("blueprint"), icon: BookOpen },
  ];

  const deliveryNav: NavItem[] = [
    { label: "Brief Builder", href: projectHref("brief"), icon: FileText },
    { label: "Deliverables", href: projectHref("deliverables"), icon: GitBranch },
    { label: "Exports", href: projectHref("exports"), icon: Download },
    { label: "Version History", href: projectHref("history"), icon: History },
  ];

  const accountNav: NavItem[] = [
    { label: "Settings", href: "/workspace/settings", icon: Settings },
    { label: "Help & Support", href: "/workspace/help", icon: HelpCircle },
  ];

  const unreadCount = notifications.filter((n) => !n.read).length;

  const commandResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const projectHits = projects
      .filter(
        (p) => !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
      )
      .map((p) => ({
        id: p.id,
        label: p.name,
        meta: "Project",
        href: `/workspace/projects/${p.id}/requirements`,
      }));
    const routeHits = [...mainNav, ...intelligenceNav, ...deliveryNav, ...accountNav]
      .filter((item) => !q || item.label.toLowerCase().includes(q))
      .map((item) => ({
        id: item.href,
        label: item.label,
        meta:
          activeProject && item.href.includes(activeProject.id) ? activeProject.name : "Workspace",
        href: item.href,
      }));
    return [...projectHits, ...routeHits].slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, projects, activeProject?.id]);

  const renderNavSection = (title: string | null, items: NavItem[]) => (
    <div className="space-y-1">
      {title ? (
        <p className="px-3 pb-1 pt-4 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
          {title}
        </p>
      ) : null}
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.matchExact
          ? pathname === item.href
          : pathname.startsWith(item.href) && item.href !== "/workspace";
        return (
          <Link
            key={item.href + item.label}
            href={item.href}
            onClick={() => setMobileMenuOpen(false)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-h-9 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium transition-colors",
              isActive
                ? "ws-nav-active"
                : "text-[var(--fg-secondary)] hover:bg-[var(--ws-panel-subtle)] hover:text-[var(--fg)]",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </div>
  );

  const sidebarBody = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 flex-col justify-center px-4">
        <Link
          href="/workspace"
          className="inline-flex items-center"
          aria-label="Precision Workspace"
        >
          <PrecisionWordmark size="sm" tone="auto" />
        </Link>
        <span className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.18em] text-[var(--accent)]">
          From Complexity to Clarity
        </span>
      </div>

      {/* Workspace switcher (when backed by live PostgreSQL) */}
      {workspaces.length > 0 ? (
        <div className="px-3 pb-1.5">
          <label htmlFor="active-workspace-select" className="visually-hidden">
            Active workspace
          </label>
          <select
            id="active-workspace-select"
            value={activeWorkspaceId}
            onChange={(e) => {
              setActiveWorkspaceId(e.target.value);
              router.push("/workspace");
            }}
            className="min-h-8 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-2.5 text-[11px] font-semibold text-[var(--accent)]"
          >
            {workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.role})
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {/* Active project quick switcher */}
      {projects.length > 0 ? (
        <div className="px-3 pb-2">
          <label htmlFor="active-project-select" className="visually-hidden">
            Active project context
          </label>
          <select
            id="active-project-select"
            value={activeProject?.id ?? ""}
            onChange={(e) => {
              const id = e.target.value;
              setActiveProjectId(id);
              if (pathname.startsWith("/workspace/projects/") && !pathname.endsWith("/new")) {
                const seg = pathname.split("/")[4] || "requirements";
                router.push(`/workspace/projects/${id}/${seg}`);
              }
            }}
            className="min-h-8 w-full rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] px-2.5 text-[11px] font-medium text-[var(--fg)]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 pb-4">
        {renderNavSection(null, mainNav)}
        {renderNavSection("Project Intelligence", intelligenceNav)}
        {renderNavSection("Delivery", deliveryNav)}
        {renderNavSection("Account", accountNav)}
      </nav>

      {/* Verified Account Footer (honest demo state when auth is unconfigured) */}
      <div className="shrink-0 space-y-2 border-t border-[var(--ws-border)] p-3">
        <Link
          href="/workspace/settings"
          className="flex items-center gap-2.5 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] p-2.5 transition-colors hover:bg-[var(--ws-panel-subtle)]"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6e2468] to-[#c9a86a] text-xs font-bold text-[#fff8ee]"
          >
            {((profile?.display_name || authUser?.fullName)?.[0] ?? "P").toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[var(--fg)]">
              {signingOut
                ? "Signing out…"
                : authUser
                  ? (profile?.display_name ??
                    (backendMe?.persistence_backed === false
                      ? authUser.fullName
                      : "Loading profile…"))
                  : "Sample Workspace"}
            </p>
            <p className="truncate font-mono text-[9.5px] text-[var(--fg-muted)]">
              {signingOut
                ? "Closing session"
                : authUser
                  ? authUser.email ||
                    (backendMe?.provider === "google" ? "Google OAuth" : "Signed in")
                  : "Demo fixtures · Auth pending"}
            </p>
          </div>
        </Link>
        {authUser ? (
          <button
            type="button"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true);
              await signOut();
              router.push("/login");
              router.refresh();
            }}
            className="flex min-h-8 w-full items-center justify-center gap-2 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] px-3 text-[11px] font-medium text-[var(--fg-secondary)] transition-colors hover:bg-[var(--ws-panel-subtle)] hover:text-[var(--fg)] disabled:opacity-60"
          >
            <LogOut className="size-3.5" aria-hidden="true" />
            <span>{signingOut ? "Signing out…" : "Sign out"}</span>
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="precision-workspace-shell relative flex min-h-dvh w-full overflow-x-clip">
      <WorkspaceLiveSync />
      <WorkspaceAmbientBackdrop />

      {/* Desktop Left Sidebar */}
      <aside className="sticky top-0 z-20 hidden h-dvh w-[236px] shrink-0 border-e border-[var(--ws-border)] bg-[var(--ws-sidebar-bg)]/95 backdrop-blur-md lg:block">
        {sidebarBody}
      </aside>

      {/* Mobile Left Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/55"
          />
          <aside className="relative z-10 h-full w-[264px] border-e border-[var(--ws-border)] bg-[var(--ws-sidebar-bg)]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close sidebar"
              className="absolute end-3 top-4 inline-flex size-8 items-center justify-center rounded-full border border-[var(--ws-border)] text-[var(--fg)]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            {sidebarBody}
          </aside>
        </div>
      ) : null}

      {/* Center Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--ws-border)] bg-[var(--ws-topbar-bg)] px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open workspace navigation"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] text-[var(--fg)] lg:hidden"
            >
              <Menu className="size-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex min-h-9 min-w-0 flex-1 max-w-md items-center justify-between gap-2 overflow-hidden rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] px-3.5 text-xs text-[var(--fg-muted)] transition-colors hover:border-[var(--ws-border-strong)]"
            >
              <span className="inline-flex min-w-0 items-center gap-2 truncate">
                <Search className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate sm:hidden">Search…</span>
                <span className="hidden truncate sm:inline">
                  Search projects, requirements, or briefs…
                </span>
              </span>
              <kbd className="hidden shrink-0 rounded border border-[var(--ws-border)] px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-expanded={notifOpen}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative inline-flex size-9 items-center justify-center rounded-full border border-[var(--ws-border)] bg-[var(--ws-panel-bg)] text-[var(--fg)] hover:bg-[var(--ws-panel-subtle)]"
              >
                <Bell className="size-4" aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute end-1.5 top-1.5 size-2 rounded-full bg-[#e845c4]"
                  />
                ) : null}
              </button>

              {notifOpen ? (
                <div className="ws-card absolute end-0 top-11 z-40 w-80 rounded-xl p-3 shadow-xl">
                  <div className="flex items-center justify-between pb-2">
                    <span className="text-xs font-semibold text-[var(--fg)]">Notifications</span>
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={cn(
                          "rounded-lg border p-2.5 text-xs",
                          n.read
                            ? "border-[var(--ws-border)] bg-transparent text-[var(--fg-secondary)]"
                            : "border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] text-[var(--fg)]",
                        )}
                      >
                        <p className="font-semibold">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--fg-secondary)]">{n.detail}</p>
                        <span className="mt-1 block font-mono text-[9.5px] text-[var(--fg-muted)]">
                          {n.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <ThemeToggle className="min-h-9 rounded-full border-[var(--ws-border)] bg-[var(--ws-panel-bg)]" />

            {/* Priya toggle button (opens desktop panel when hidden, or slide-over drawer below xl) */}
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined" && window.innerWidth < 1280) {
                  setMobilePriyaOpen((o) => !o);
                } else {
                  setPriyaOpen(!priyaOpen);
                }
              }}
              aria-label="Toggle Priya assistant"
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--ws-border-strong)] bg-[var(--ws-panel-bg)] px-3 text-xs font-medium text-[var(--fg)] hover:bg-[var(--ws-panel-subtle)]",
                priyaOpen ? "xl:hidden" : "inline-flex",
              )}
            >
              <Sparkles className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span className="hidden sm:inline">Priya</span>
            </button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          data-testid="workspace-main"
          className="@container/ws flex-1 px-4 py-6 sm:px-6 lg:px-7"
        >
          {syncError ? (
            <div
              role="alert"
              className="mx-auto mb-4 flex max-w-[1160px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-4 py-2.5 text-xs text-[var(--status-missing-fg)]"
            >
              <span>{syncError}</span>
              <button
                type="button"
                onClick={() => setSyncStatus(false, null)}
                className="underline underline-offset-2"
              >
                Dismiss
              </button>
            </div>
          ) : syncLoading ? (
            <p
              role="status"
              className="mx-auto mb-3 max-w-[1160px] font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--fg-muted)]"
            >
              Syncing workspace with PostgreSQL…
            </p>
          ) : null}
          {children}
        </main>
      </div>

      {/* Desktop Right Persistent Priya Panel (xl+) — spacious 420px default, expandable to 680px */}
      <div
        data-testid="priya-desktop-rail"
        aria-hidden={!priyaOpen}
        inert={!priyaOpen}
        className={cn(
          "sticky top-0 z-20 hidden h-dvh shrink-0 overflow-hidden transition-[width,opacity] duration-[220ms] ease-out motion-reduce:transition-none xl:block",
          priyaOpen
            ? priyaExpanded
              ? "w-[min(680px,52vw)] opacity-100"
              : "w-[420px] opacity-100"
            : "w-0 opacity-0",
        )}
      >
        <div
          className={cn(
            "h-full transition-[width] duration-[220ms] motion-reduce:transition-none",
            priyaExpanded ? "w-[min(680px,52vw)]" : "w-[420px]",
          )}
        >
          <PriyaPanel
            activeProject={activeProject}
            pathname={pathname}
            expanded={priyaExpanded}
            onToggleExpand={() => setPriyaExpanded((e) => !e)}
            onClose={() => {
              setPriyaExpanded(false);
              setPriyaOpen(false);
            }}
          />
        </div>
      </div>

      {/* Tablet/Mobile Full-Height Adaptive Priya Drawer */}
      {mobilePriyaOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Priya AI Assistant"
          className="fixed inset-0 z-50 flex justify-end xl:hidden"
        >
          <button
            type="button"
            aria-label="Close Priya drawer"
            onClick={() => setMobilePriyaOpen(false)}
            className="fixed inset-0 bg-black/55"
          />
          <div className="relative z-10 h-dvh w-full max-w-[460px]">
            <PriyaPanel
              activeProject={activeProject}
              pathname={pathname}
              onClose={() => setMobilePriyaOpen(false)}
            />
          </div>
        </div>
      ) : null}

      {/* Global Ctrl+K Command Palette */}
      {commandOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick search"
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20"
        >
          <button
            type="button"
            aria-label="Close search dialog"
            onClick={() => setCommandOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div className="ws-card relative z-10 w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl">
            <div className="flex items-center gap-2.5 border-b border-[var(--ws-border)] px-4 py-3">
              <Search className="size-4 text-[var(--accent)]" aria-hidden="true" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a project, requirements, clarifications, brief…"
                className="flex-1 bg-transparent text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="rounded border border-[var(--ws-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--fg-muted)]"
              >
                ESC
              </button>
            </div>
            <ul className="max-h-72 overflow-y-auto p-2">
              {commandResults.map((hit) => (
                <li key={hit.id + hit.href}>
                  <button
                    type="button"
                    onClick={() => {
                      setCommandOpen(false);
                      setQuery("");
                      router.push(hit.href);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs hover:bg-[var(--ws-panel-subtle)]"
                  >
                    <span className="font-medium text-[var(--fg)]">{hit.label}</span>
                    <span className="font-mono text-[10px] text-[var(--fg-muted)]">{hit.meta}</span>
                  </button>
                </li>
              ))}
              {commandResults.length === 0 ? (
                <li className="px-3 py-6 text-center text-xs text-[var(--fg-muted)]">
                  No matching projects or workspace views.
                </li>
              ) : null}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
