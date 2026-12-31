"use client";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col items-start justify-center gap-4 bg-[#faf8f5] px-6 py-16 font-sans text-[#1e1621]">
        <h1 className="text-2xl font-semibold">Application error</h1>
        <p className="max-w-md text-sm text-[#5a4e60]">
          Precision could not recover the root layout.
          {error.digest ? ` Reference ID: ${error.digest}.` : ""}
        </p>
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-[#522354] px-4 py-2 text-sm font-medium text-[#fcf9f6]"
        >
          Reload view
        </button>
      </body>
    </html>
  );
}
