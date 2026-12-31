import type { ReactNode } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { publicEnv } from "@/lib/env";

interface AppShellProps {
  children: ReactNode;
}

/**
 * Minimal, responsive, accessible application shell establishing Precision's
 * Royal Plum + Champagne Gold visual foundation before feature development begins.
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg)] text-[var(--fg)]">
      <a
        href="#main-content"
        className="visually-hidden fixed start-4 top-4 z-50 rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--primary-fg)] shadow-md"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-9 items-center gap-2.5 rounded-md text-base font-semibold tracking-tight text-[var(--fg)]"
            >
              <span
                className="flex size-8 items-center justify-center rounded-md bg-[var(--primary)] text-[var(--primary-fg)]"
                aria-hidden="true"
              >
                <ShieldCheck className="size-4" />
              </span>
              <span>{publicEnv.NEXT_PUBLIC_APP_NAME}</span>
            </Link>
            <span className="hidden rounded-full border border-[var(--border)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--accent)] sm:inline-flex">
              Frontend Foundation
            </span>
          </div>

          <nav aria-label="Primary" className="flex items-center gap-3">
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-[var(--fg-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>Precision — From vague requests to precise products.</p>
          <p>Environment setup shell only. Product modules are not yet implemented.</p>
        </div>
      </footer>
    </div>
  );
}
