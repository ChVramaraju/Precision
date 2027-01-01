"use client";

import { useState } from "react";
import { Check, Plus, Scale, Sparkles, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { precisionApi } from "@/lib/api/precision-api";
import { invalidatePrecisionProjectQueries } from "@/lib/api/precision-query";
import { ProjectHeader, ProjectNotFoundState } from "./project-header";
import { useWorkspaceStore } from "./workspace-store";

export function DecisionsView({ projectId }: { projectId: string }) {
  const dataMode = useWorkspaceStore((s) => s.dataMode);
  const project = useWorkspaceStore((s) => s.projects.find((p) => p.id === projectId));
  const setStatus = useWorkspaceStore((s) => s.setDecisionStatus);
  const [addOpen, setAddOpen] = useState(false);
  const [decTitle, setDecTitle] = useState("");
  const [decDesc, setDecDesc] = useState("");
  const [decRationale, setDecRationale] = useState("");
  const [decNotice, setDecNotice] = useState<string | null>(null);
  const [impactBusyId, setImpactBusyId] = useState<string | null>(null);

  if (!project) return <ProjectNotFoundState />;

  return (
    <div className="mx-auto max-w-[1160px] space-y-5">
      <ProjectHeader
        project={project}
        title="Decision Intelligence"
        subtitle="Advisory impact guidance linking scope decisions to affected modules, dependencies, and alternatives. Never invents exact dates, costs, or unverified guarantees."
        actions={
          dataMode === "live" ? (
            <button
              type="button"
              onClick={() => setAddOpen((v) => !v)}
              className="ws-primary-cta inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Record Decision</span>
            </button>
          ) : undefined
        }
      />

      {decNotice ? (
        <p
          role="status"
          className="rounded-xl border border-[var(--status-proposed-border)] bg-[var(--status-proposed-bg)] px-4 py-2 text-xs text-[var(--status-proposed-fg)]"
        >
          {decNotice}
        </p>
      ) : null}

      {addOpen && dataMode === "live" ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!decTitle.trim()) return;
            try {
              const extKey = `DEC-${project.decisions.length + 1}`;
              await precisionApi.createDecision(project.id, {
                external_key: extKey,
                title: decTitle.trim(),
                description: decDesc.trim() || decTitle.trim(),
                status: "PROPOSED",
                rationale: decRationale.trim(),
                actor_name: project.owner,
                actor_role: "OWNER",
              });
              await invalidatePrecisionProjectQueries(project.id);
              setDecTitle("");
              setDecDesc("");
              setDecRationale("");
              setAddOpen(false);
              setDecNotice(`Recorded decision ${extKey} as PROPOSED in PostgreSQL.`);
            } catch (err) {
              setDecNotice(err instanceof Error ? err.message : "Failed to save decision.");
            }
          }}
          className="ws-card space-y-3 rounded-2xl p-4"
        >
          <input
            type="text"
            required
            aria-label="Decision title"
            value={decTitle}
            onChange={(e) => setDecTitle(e.target.value)}
            placeholder="Decision title (e.g. Approve SMS notification scope)"
            className="min-h-9 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs"
          />
          <textarea
            rows={2}
            aria-label="Decision description"
            value={decDesc}
            onChange={(e) => setDecDesc(e.target.value)}
            placeholder="Context and options considered"
            className="w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] p-2.5 text-xs"
          />
          <input
            type="text"
            aria-label="Decision rationale"
            value={decRationale}
            onChange={(e) => setDecRationale(e.target.value)}
            placeholder="Rationale (optional)"
            className="min-h-9 w-full rounded-lg border border-[var(--ws-border-strong)] bg-[var(--ws-panel-subtle)] px-3 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="min-h-8 rounded-full border border-[var(--ws-border-strong)] px-3 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ws-primary-cta min-h-8 rounded-full px-4 text-xs font-semibold"
            >
              Save Decision
            </button>
          </div>
        </form>
      ) : null}

      {project.decisions.length === 0 ? (
        <div className="ws-card rounded-2xl border-dashed p-10 text-center">
          <Scale className="mx-auto size-6 text-[var(--accent)]" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-[var(--fg)]">No open decisions recorded</p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            Decisions appear here when scope changes, new roles, or conflicting proposals require
            review.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {project.decisions.map((dec) => (
            <li key={dec.id} className="ws-card space-y-3 rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                    {dec.id} · Advisory
                  </span>
                  <h2 className="font-display text-2xl font-normal text-[var(--fg)]">
                    {dec.title}
                  </h2>
                </div>
                <StatusBadge status={dec.status} />
              </div>

              <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
                {dec.description}
              </p>

              <div className="grid gap-3 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-panel-subtle)] p-4 text-xs @[620px]/ws:grid-cols-2">
                <div>
                  <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    Affected modules
                  </p>
                  <p className="mt-1 text-[var(--fg)]">
                    {dec.affectedModules.length > 0
                      ? dec.affectedModules.join(", ")
                      : "None linked yet"}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    Alternatives considered
                  </p>
                  <p className="mt-1 text-[var(--fg)]">
                    {dec.alternatives.length > 0 ? dec.alternatives.join(" · ") : "None recorded"}
                  </p>
                </div>
                <div className="@[620px]/ws:col-span-2">
                  <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    Advisory downstream impact
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-[var(--fg-secondary)]">
                    {dec.advisoryImpact ||
                      dec.rationale ||
                      "Not analyzed yet — click Analyze Impact (AI) below."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ws-border)] pt-3 text-[11px]">
                <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                  Actor: {dec.actor} · Linked:{" "}
                  {dec.relatedRequirementIds.length > 0
                    ? dec.relatedRequirementIds.join(", ")
                    : "None"}
                </span>
                <div className="flex flex-wrap gap-2">
                  {dataMode === "live" ? (
                    <button
                      type="button"
                      disabled={impactBusyId === dec.id}
                      onClick={async () => {
                        setImpactBusyId(dec.id);
                        setDecNotice(null);
                        try {
                          const res = await precisionApi.analyzeDecisionImpactAi(
                            project.id,
                            dec.id,
                          );
                          await invalidatePrecisionProjectQueries(project.id);
                          setDecNotice(
                            `Advisory impact analysis saved via ${res.provider} (${res.model}).`,
                          );
                        } catch (err) {
                          setDecNotice(
                            err instanceof Error ? err.message : "Could not analyze impact.",
                          );
                        } finally {
                          setImpactBusyId(null);
                        }
                      }}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--ws-border-strong)] px-3 font-medium text-[var(--fg)] disabled:opacity-50"
                    >
                      <Sparkles className="size-3 text-[var(--accent)]" aria-hidden="true" />
                      <span>{impactBusyId === dec.id ? "Analyzing…" : "Analyze Impact (AI)"}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={async () => {
                      if (dataMode === "live") {
                        setDecNotice(null);
                        try {
                          await precisionApi.updateDecision(project.id, dec.id, {
                            status: "ACCEPTED",
                          });
                          await invalidatePrecisionProjectQueries(project.id);
                          setDecNotice(`Decision "${dec.title}" approved and persisted.`);
                        } catch (err) {
                          setDecNotice(
                            err instanceof Error ? err.message : "Could not approve decision.",
                          );
                        }
                        return;
                      }
                      setStatus(project.id, dec.id, "ACCEPTED");
                    }}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-3 font-medium text-[var(--status-confirmed-fg)]"
                  >
                    <Check className="size-3" aria-hidden="true" />
                    <span>Approve Decision</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (dataMode === "live") {
                        setDecNotice(null);
                        try {
                          await precisionApi.updateDecision(project.id, dec.id, {
                            status: "REJECTED",
                          });
                          await invalidatePrecisionProjectQueries(project.id);
                          setDecNotice(`Decision "${dec.title}" rejected and persisted.`);
                        } catch (err) {
                          setDecNotice(
                            err instanceof Error ? err.message : "Could not reject decision.",
                          );
                        }
                        return;
                      }
                      setStatus(project.id, dec.id, "REJECTED");
                    }}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3 font-medium text-[var(--status-missing-fg)]"
                  >
                    <XCircle className="size-3" aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
