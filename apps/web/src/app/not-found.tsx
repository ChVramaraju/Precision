import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";

export default function NotFoundPage() {
  return (
    <AppShell>
      <section className="max-w-lg space-y-4">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
          404
        </p>
        <h1 id="main-content" tabIndex={-1} className="text-2xl font-semibold text-[var(--fg)]">
          Page not found
        </h1>
        <p className="text-sm leading-relaxed text-[var(--fg-muted)]">
          The requested route does not exist in this Precision frontend foundation.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--primary-fg)] transition-colors hover:bg-[var(--primary-hover)]"
        >
          Return to foundation shell
        </Link>
      </section>
    </AppShell>
  );
}
