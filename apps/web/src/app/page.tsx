import { AppShell } from "@/components/layout/app-shell";
import { StatusBadge } from "@/components/shared/status-badge";

const STATUS_EXAMPLES = [
  "CONFIRMED",
  "UNCLEAR",
  "MISSING",
  "PROPOSED",
  "ACCEPTED",
  "EDITED",
  "REJECTED",
  "PENDING",
  "PROCESSING",
  "FAILED",
  "NEEDS_REVIEW",
] as const;

const ARCHITECTURE_BOUNDARIES = [
  {
    area: "App Router",
    path: "src/app/",
    note: "Thin route composition across (marketing), (auth), and (workspace) groups.",
  },
  {
    area: "Feature Modules",
    path: "src/features/",
    note: "Ten product domains preserved as README anchors until feature work begins.",
  },
  {
    area: "Shared UI & Tokens",
    path: "src/components/ · src/styles/",
    note: "Accessible primitives with Royal Plum and Champagne Gold semantic tokens.",
  },
  {
    area: "State & Contracts",
    path: "src/stores/ · src/lib/ · src/types/",
    note: "TanStack Query for server state, Zustand for local UI state, Zod env validation.",
  },
] as const;

export default function HomePage() {
  return (
    <AppShell>
      <div className="space-y-12">
        <section className="max-w-3xl space-y-5">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
            Environment Readiness Shell
          </p>
          <h1
            id="main-content"
            tabIndex={-1}
            className="text-3xl font-semibold tracking-tight text-[var(--fg)] sm:text-4xl"
          >
            From vague requests to precise products.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-[var(--fg-muted)]">
            This shell confirms that the Next.js 16, React 19, TypeScript 5, Tailwind CSS v4,
            semantic token, and accessible theme foundations are configured inside{" "}
            <code className="rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-sm text-[var(--fg)]">
              apps/web/
            </code>
            . Product workflows and backend integrations are intentionally deferred until feature
            development is approved.
          </p>
        </section>

        <section
          aria-labelledby="status-system-heading"
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-subtle)] sm:p-8"
        >
          <div className="space-y-1.5">
            <h2 id="status-system-heading" className="text-lg font-semibold text-[var(--fg)]">
              Semantic status system
            </h2>
            <p className="text-sm text-[var(--fg-muted)]">
              Every state pairs explicit wording and iconography with semantic tokens so meaning is
              never communicated by color alone.
            </p>
          </div>
          <ul className="mt-6 flex flex-wrap gap-2.5">
            {STATUS_EXAMPLES.map((status) => (
              <li key={status}>
                <StatusBadge status={status} />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="boundaries-heading" className="space-y-4">
          <h2 id="boundaries-heading" className="text-lg font-semibold text-[var(--fg)]">
            Architectural boundaries
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {ARCHITECTURE_BOUNDARIES.map((item) => (
              <article
                key={item.area}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-subtle)]"
              >
                <p className="font-mono text-xs text-[var(--accent)]">{item.path}</p>
                <h3 className="mt-1.5 text-base font-medium text-[var(--fg)]">{item.area}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">{item.note}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
