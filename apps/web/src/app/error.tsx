"use client";

import { useEffect } from "react";
import { AlertCircle } from "lucide-react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    // Intentionally omit raw error payloads/stack traces from user-facing output.
    void error;
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6 py-16">
      <div className="inline-flex items-center gap-2 rounded-full border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3 py-1 text-xs font-medium text-[var(--status-missing-fg)]">
        <AlertCircle className="size-3.5" aria-hidden="true" />
        <span>Something went wrong</span>
      </div>
      <h1 id="main-content" tabIndex={-1} className="text-2xl font-semibold text-[var(--fg)]">
        Unable to render this view
      </h1>
      <p className="text-sm leading-relaxed text-[var(--fg-muted)]">
        An unexpected error prevented this page from loading. You can try again without losing your
        place.
        {error.digest ? (
          <>
            {" "}
            Reference ID:{" "}
            <code className="rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-xs text-[var(--fg)]">
              {error.digest}
            </code>
          </>
        ) : null}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-2 inline-flex min-h-10 items-center justify-center rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--primary-fg)] transition-colors hover:bg-[var(--primary-hover)]"
      >
        Try again
      </button>
    </main>
  );
}
