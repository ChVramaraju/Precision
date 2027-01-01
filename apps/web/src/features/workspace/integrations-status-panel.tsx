"use client";

import { useEffect, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import { precisionApi } from "@/lib/api/precision-api";
import { cn } from "@/lib/utils";

interface ProviderStatusItem {
  key: string;
  label: string;
  status: "LIVE-VERIFIED" | "CONFIGURED" | "NOT_CONFIGURED" | "BLOCKED" | "ERROR";
  detail: string;
  required_env_vars: string[];
}

const BADGE_CLASS: Record<ProviderStatusItem["status"], string> = {
  "LIVE-VERIFIED":
    "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-fg)]",
  CONFIGURED:
    "border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] text-[var(--status-proposed-fg)]",
  NOT_CONFIGURED:
    "border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] text-[var(--fg-secondary)]",
  BLOCKED:
    "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-fg)]",
  ERROR:
    "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-fg)]",
};

export function IntegrationsStatusPanel({ enabled }: { enabled: boolean }) {
  const [providers, setProviders] = useState<ProviderStatusItem[]>([]);
  const [usageSummary, setUsageSummary] = useState<{
    cache_entries: number;
    circuit_breakers: Record<string, { state: string; consecutive_failures: number }>;
    providers: Record<
      string,
      {
        requests: number;
        successes: number;
        failures: number;
        input_tokens: number;
        output_tokens: number;
        avg_latency_ms: number;
      }
    >;
    capabilities: Array<{
      capability: string;
      preferred_provider: string;
      preferred_model: string;
      fallback_provider: string;
      verification_status: string;
    }>;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      const [res, usage] = await Promise.all([
        precisionApi.getIntegrationsStatus(),
        precisionApi.getIntegrationsUsage(),
      ]);
      setProviders(res.providers);
      setUsageSummary(usage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not inspect integration status.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void Promise.all([precisionApi.getIntegrationsStatus(), precisionApi.getIntegrationsUsage()])
      .then(([res, usage]) => {
        if (active) {
          setProviders(res.providers);
          setUsageSummary(usage);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not inspect integration status.");
        }
      });
    return () => {
      active = false;
    };
  }, [enabled]);

  return (
    <section className="ws-card space-y-3 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="size-4 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-xl font-medium text-[var(--fg)]">
            Integration &amp; Provider Status
          </h2>
        </div>
        {enabled ? (
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border)] px-3 text-[11px] font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)] disabled:opacity-50"
          >
            <RefreshCw className={cn("size-3", loading && "animate-spin")} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        ) : null}
      </div>
      <p className="text-xs text-[var(--fg-secondary)]">
        Honest runtime status reported by FastAPI. External services show <code>CONFIGURED</code>{" "}
        until a live probe succeeds — never green merely because a key string exists.
      </p>
      {!enabled ? (
        <p className="text-xs text-[var(--fg-muted)]">
          Sign in to a live backend session to inspect real provider readiness.
        </p>
      ) : error ? (
        <p
          role="alert"
          className="rounded-xl border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3.5 py-2 text-xs text-[var(--status-missing-fg)]"
        >
          {error}
        </p>
      ) : (
        <ul className="space-y-2">
          {providers.map((p) => (
            <li
              key={p.key}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-3 text-xs"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-semibold text-[var(--fg)]">{p.label}</p>
                <p className="text-[var(--fg-secondary)]">{p.detail}</p>
                {p.required_env_vars.length > 0 ? (
                  <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                    Env: {p.required_env_vars.join(", ")}
                  </p>
                ) : null}
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[9.5px] font-semibold",
                  BADGE_CLASS[p.status],
                )}
              >
                {p.status}
              </span>
            </li>
          ))}
        </ul>
      )}

      {enabled && usageSummary ? (
        <div className="space-y-2 border-t border-[var(--ws-border)] pt-3 text-xs">
          <p className="font-semibold text-[var(--fg)]">
            Sarvam-First Routing &amp; Usage Telemetry
          </p>
          <p className="font-mono text-[10px] text-[var(--fg-muted)]">
            Capabilities: {usageSummary.capabilities.length} registered · Cache entries:{" "}
            {usageSummary.cache_entries} · Priority: Sarvam AI → Gemini (selective fallback)
          </p>
          {Object.keys(usageSummary.providers).length === 0 ? (
            <p className="text-[11px] text-[var(--fg-muted)]">
              No live LLM/voice provider calls recorded in this server process yet.
            </p>
          ) : (
            <ul className="space-y-1 font-mono text-[10px] text-[var(--fg-secondary)]">
              {Object.entries(usageSummary.providers).map(([prov, stats]) => (
                <li key={prov}>
                  {prov}: {stats.requests} reqs · {stats.successes} ok / {stats.failures} fail · avg{" "}
                  {stats.avg_latency_ms}ms · tokens {stats.input_tokens}/{stats.output_tokens}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
