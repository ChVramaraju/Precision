/** Pure mappers converting authoritative FastAPI DTOs to Precision Workspace UI models. */

import type { ApiActivityEvent, ApiProject, ApiProjectBundle } from "./precision-api";
import {
  BRIEF_SECTION_KEYS,
  type ActivityEvent,
  type BriefSection,
  type WorkspaceProject,
} from "@/features/workspace/workspace-types";

function readStringArrayField(obj: Record<string, unknown>, ...keys: string[]): string[] {
  for (const key of keys) {
    const val = obj[key];
    if (Array.isArray(val)) {
      return val.filter(
        (item): item is string => typeof item === "string" && item.trim().length > 0,
      );
    }
  }
  return [];
}

function extractBriefSnapshot(
  snapshot: Record<string, unknown>,
  fallbackAt: string,
): BriefSection[] {
  const raw = snapshot.brief_sections ?? snapshot.briefSnapshot;
  if (!Array.isArray(raw)) {
    return [];
  }
  const byKey = new Map<string, Record<string, unknown>>();
  for (const entry of raw) {
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const rec = entry as Record<string, unknown>;
      const k = typeof rec.section_key === "string" ? rec.section_key : rec.key;
      if (typeof k === "string") {
        byKey.set(k, rec);
      }
    }
  }
  if (byKey.size === 0) return [];
  return BRIEF_SECTION_KEYS.map((base) => {
    const rec = byKey.get(base.key);
    const content =
      typeof rec?.content_markdown === "string"
        ? rec.content_markdown
        : typeof rec?.content === "string"
          ? rec.content
          : "";
    const edited = Boolean(rec?.manually_edited ?? rec?.manuallyEdited);
    const updatedAt =
      typeof rec?.updated_at === "string"
        ? rec.updated_at
        : typeof rec?.updatedAt === "string"
          ? rec.updatedAt
          : fallbackAt;
    return {
      key: base.key,
      title: base.title,
      content,
      source: edited ? "HUMAN_EDITED" : "GENERATED_SAMPLE",
      manuallyEdited: edited,
      updatedAt,
    };
  });
}

export function mapApiProjectSummary(
  project: ApiProject,
  ownerName = "Workspace Owner",
): WorkspaceProject {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    originalRequest: "",
    owner: ownerName,
    status: project.lifecycle_status,
    jobState: project.job_state,
    createdAt: project.created_at,
    updatedAt: project.updated_at,
    isDemoFixture: false,
    requirements: [],
    gaps: [],
    clarifications: [],
    architecture: [],
    decisions: [],
    deliverables: [],
    briefSections: BRIEF_SECTION_KEYS.map((s) => ({
      key: s.key,
      title: s.title,
      content: "",
      source: "HUMAN_EDITED",
      manuallyEdited: false,
      updatedAt: project.updated_at,
    })),
    visualPages: [],
    versions: [],
    sourceRequestCount: 0,
    exports: [],
  };
}

export function mapApiProjectBundle(
  bundle: ApiProjectBundle,
  ownerName = "Workspace Owner",
): WorkspaceProject {
  const sortedSources = [...bundle.source_requests].sort(
    (a, b) => a.version_number - b.version_number,
  );
  const latestSource = sortedSources[sortedSources.length - 1];

  const sortedBriefs = [...bundle.briefs].sort((a, b) => b.version_number - a.version_number);
  const latestBrief = sortedBriefs[0];
  const sectionByKey = new Map((latestBrief?.sections ?? []).map((sec) => [sec.section_key, sec]));

  const briefSections: BriefSection[] = BRIEF_SECTION_KEYS.map((base) => {
    const remote = sectionByKey.get(base.key);
    return {
      key: base.key,
      title: remote?.section_title ?? base.title,
      content: remote?.content_markdown ?? "",
      source: remote?.manually_edited ? "HUMAN_EDITED" : "GENERATED_SAMPLE",
      manuallyEdited: remote?.manually_edited ?? false,
      updatedAt: remote?.updated_at ?? bundle.project.updated_at,
    };
  });

  const archKeyById = new Map(bundle.architecture_nodes.map((n) => [n.id, n.external_key || n.id]));
  const depsByFromId = new Map<string, string[]>();
  for (const edge of bundle.architecture_edges ?? []) {
    const targetLabel = archKeyById.get(edge.to_node_id) ?? edge.to_node_id;
    const list = depsByFromId.get(edge.from_node_id) ?? [];
    list.push(`${edge.edge_type}:${targetLabel}`);
    depsByFromId.set(edge.from_node_id, list);
  }

  return {
    id: bundle.project.id,
    name: bundle.project.name,
    description: bundle.project.description,
    originalRequest: latestSource?.original_text ?? "",
    owner: ownerName,
    status: bundle.project.lifecycle_status,
    jobState: bundle.project.job_state,
    createdAt: bundle.project.created_at,
    updatedAt: bundle.project.updated_at,
    isDemoFixture: false,
    sourceRequestCount: sortedSources.length,
    requirements: bundle.requirements.map((r) => {
      const span = r.evidence_spans[0];
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        state: r.state,
        evidence: span
          ? {
              offset_unit: span.offset_unit,
              start: span.start_offset,
              end: span.end_offset,
              quote: span.quote_text,
            }
          : null,
        clarificationNote: r.clarification_note ?? undefined,
        suggestedQuestion: r.suggested_question ?? undefined,
        whyItMatters: r.why_it_matters ?? undefined,
        impact: r.impact ?? undefined,
        reviewStatus: r.review_status,
        manuallyEdited: r.manually_edited,
        approvedByDecisionId: r.approved_by_decision_id ?? undefined,
      };
    }),
    gaps: bundle.gaps.map((g) => ({
      id: g.id,
      kind: g.kind,
      title: g.title,
      description: g.description,
      relatedRequirementIds: g.related_requirement_ids,
      whyItMatters: g.why_it_matters,
      impact: g.impact,
      suggestedResolution: g.suggested_resolution,
      resolved: g.resolved,
      provenance: g.provenance === "HUMAN_RECORDED" ? "HUMAN_RECORDED" : "SAMPLE_ANALYSIS",
    })),
    clarifications: bundle.clarifications.map((q) => ({
      id: q.id,
      question: q.question_text,
      relatedId: q.requirement_id ?? q.gap_id ?? "CUSTOM",
      reason: q.reason,
      priority: q.priority,
      suggestedOptions: q.suggested_options_json,
      status: q.status,
      clientAnswer: q.client_answer,
      answeredAt: q.answered_at ?? undefined,
      origin: q.origin === "USER_CUSTOM" ? "USER_CUSTOM" : "GENERATED_SAMPLE",
    })),
    architecture: bundle.architecture_nodes.map((a) => ({
      id: a.id,
      kind: a.kind,
      name: a.name,
      summary: a.summary,
      rationale: a.technical_rationale,
      status: a.proposal_status,
      relatedRequirementIds: a.related_requirement_ids,
      dependsOnIds: depsByFromId.get(a.id) ?? [],
    })),
    decisions: bundle.decisions.map((d) => {
      const affected = d.affected_entities_json ?? {};
      return {
        id: d.id,
        title: d.title,
        description: d.description,
        relatedRequirementIds: readStringArrayField(
          affected,
          "related_requirement_ids",
          "requirement_ids",
          "requirements",
        ),
        affectedModules: readStringArrayField(
          affected,
          "affected_modules",
          "modules",
          "architecture_node_ids",
        ),
        dependencies: readStringArrayField(affected, "dependencies"),
        advisoryImpact: [
          d.scope_impact,
          d.timeline_impact,
          d.cost_impact,
          d.dependency_impact,
          d.architecture_impact,
        ]
          .filter(Boolean)
          .join(" · "),
        alternatives: d.options_json,
        rationale: d.rationale,
        status: d.status,
        actor: `${d.actor_name} (${d.actor_role})`,
        updatedAt: d.decided_at,
      };
    }),
    deliverables: bundle.deliverables.map((d) => ({
      id: d.id,
      title: d.title,
      description: d.description,
      relatedRequirementId: d.related_requirement_id ?? d.external_key,
      priority: d.priority,
      completed: d.completed,
      notes: d.notes,
      approvalState: d.approval_state,
      approvedByDecisionId: d.approved_by_decision_id ?? undefined,
    })),
    briefSections,
    visualPages: bundle.visual_previews.map((p) => p.spec_json),
    versions: [...bundle.blueprint_versions]
      .sort((a, b) => b.version_number - a.version_number)
      .map((v) => ({
        id: v.id,
        versionNumber: v.version_number,
        area: "BLUEPRINT",
        summary: v.change_summary,
        author: v.actor_name,
        createdAt: v.created_at,
        // Never substitute live briefSections for an immutable historical snapshot that lacks one.
        briefSnapshot: extractBriefSnapshot(v.snapshot_json, v.created_at),
        snapshotJson: v.snapshot_json,
      })),
    exports: [...bundle.exports]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((ex) => ({
        id: ex.id,
        format: ex.export_format,
        status: ex.status,
        createdAt: ex.created_at,
        byteSize: ex.byte_size ?? null,
        briefId: ex.brief_id ?? null,
        blueprintVersionId: ex.blueprint_version_id ?? null,
      })),
  };
}

export function mapApiActivity(event: ApiActivityEvent, projectName = "Workspace"): ActivityEvent {
  const mappedKind: ActivityEvent["kind"] =
    event.category === "REQUIREMENT"
      ? "REQUIREMENTS"
      : event.category === "CLARIFICATION"
        ? "CLARIFICATION"
        : event.category === "DECISION"
          ? "DECISION"
          : event.category === "BLUEPRINT" || event.category === "VERSION"
            ? "BLUEPRINT"
            : event.category === "BRIEF"
              ? "BRIEF"
              : "PROJECT";

  return {
    id: event.id,
    projectId: event.project_id ?? "",
    projectName,
    summary: event.summary,
    actor: event.actor_user_id ? "Workspace Member" : "System",
    timestamp: event.occurred_at.slice(0, 16).replace("T", " "),
    kind: mappedKind,
  };
}
