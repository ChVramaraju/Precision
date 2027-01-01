/** Typed REST API client for Precision FastAPI backend (Bearer token strictly in memory). */

import { getAuthIntegrationStatus } from "@/features/auth/auth-config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ProposalStatus, RequirementState } from "@/types/status";
import type {
  ArchitectureKind,
  BriefSectionKey,
  ProjectLifecycleStatus,
  ProcessingJobState,
  QuestionStatus,
  ReviewStatus,
  VisualPageSpecV1,
} from "@/features/workspace/workspace-types";

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export interface ApiWorkspace {
  id: string;
  name: string;
  slug: string;
  created_by: string;
  is_personal: boolean;
  role: "OWNER" | "ADMIN" | "EDITOR" | "VIEWER";
  created_at: string;
  updated_at: string;
}

export interface ApiProject {
  id: string;
  workspace_id: string;
  owner_id: string;
  name: string;
  description: string;
  lifecycle_status: ProjectLifecycleStatus;
  job_state: ProcessingJobState;
  settings_json: Record<string, unknown>;
  current_blueprint_version_id: string | null;
  current_version_number: number;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface ApiSourceRequest {
  id: string;
  workspace_id: string;
  project_id: string;
  version_number: number;
  original_text: string;
  content_sha256: string;
  source_kind: "PASTED_TEXT" | "DOCUMENT_UPLOAD" | "API_IMPORT";
  metadata_json: Record<string, unknown>;
  created_by: string;
  created_at: string;
}

export interface ApiEvidenceSpan {
  id: string;
  requirement_id: string;
  source_request_id: string;
  offset_unit: "UNICODE_CODEPOINT";
  start_offset: number;
  end_offset: number;
  quote_text: string;
  verification_status: "VERIFIED" | "PENDING" | "INVALID";
  created_at: string;
}

export interface ApiRequirement {
  id: string;
  workspace_id: string;
  project_id: string;
  external_key: string;
  title: string;
  description: string;
  state: RequirementState;
  review_status: ReviewStatus;
  manually_edited: boolean;
  rationale: string | null;
  why_it_matters: string | null;
  impact: string | null;
  clarification_note: string | null;
  suggested_question: string | null;
  approved_by_decision_id: string | null;
  version_number: number;
  evidence_spans: ApiEvidenceSpan[];
  created_at: string;
  updated_at: string;
}

export interface ApiGap {
  id: string;
  workspace_id: string;
  project_id: string;
  external_key: string;
  kind: "GAP" | "CONFLICT";
  title: string;
  description: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  why_it_matters: string;
  impact: string;
  suggested_resolution: string;
  related_requirement_ids: string[];
  resolved: boolean;
  provenance: string;
  created_at: string;
  updated_at: string;
}

export interface ApiClarification {
  id: string;
  workspace_id: string;
  project_id: string;
  external_key: string;
  gap_id: string | null;
  requirement_id: string | null;
  question_text: string;
  reason: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  suggested_options_json: string[];
  status: QuestionStatus;
  origin: "AI_GENERATED" | "GENERATED_SAMPLE" | "USER_CUSTOM";
  client_answer: string;
  answer_actor: string | null;
  answer_role: string | null;
  answered_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiArchitectureNode {
  id: string;
  workspace_id: string;
  project_id: string;
  external_key: string;
  parent_node_id: string | null;
  kind: ArchitectureKind;
  name: string;
  summary: string;
  technical_rationale: string;
  proposal_status: ProposalStatus;
  proposal_version: number;
  related_requirement_ids: string[];
  component_metadata_json: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ApiArchitectureEdge {
  id: string;
  workspace_id: string;
  project_id: string;
  from_node_id: string;
  to_node_id: string;
  edge_type: "CONTAINS" | "DEPENDS_ON" | "NAVIGATES_TO" | "USES_FEATURE" | "OWNED_BY_ROLE";
  created_at: string;
}

export interface ApiVisualPreview {
  id: string;
  workspace_id: string;
  project_id: string;
  architecture_node_id: string | null;
  title: string;
  route_path: string;
  schema_version: string;
  version_number: number;
  spec_json: VisualPageSpecV1;
  validation_valid: boolean;
  validation_errors_json: string[];
  node_count: number;
  byte_length: number;
  max_depth_seen: number;
  is_manually_edited: boolean;
  created_at: string;
  updated_at: string;
}

export interface ApiDecision {
  id: string;
  workspace_id: string;
  project_id: string;
  external_key: string;
  title: string;
  description: string;
  status: ProposalStatus;
  options_json: string[];
  rationale: string;
  scope_impact: string;
  timeline_impact: string;
  cost_impact: string;
  dependency_impact: string;
  architecture_impact: string;
  affected_entities_json: Record<string, unknown>;
  actor_user_id: string | null;
  actor_name: string;
  actor_role: string;
  decided_at: string;
  created_at: string;
}

export interface ApiBlueprintVersion {
  id: string;
  workspace_id: string;
  project_id: string;
  version_number: number;
  parent_version_id: string | null;
  restored_from_version_id: string | null;
  schema_version: string;
  snapshot_json: Record<string, unknown>;
  change_summary: string;
  change_reason: string;
  actor_user_id: string | null;
  actor_name: string;
  read_only: boolean;
  created_at: string;
}

export interface ApiBriefSection {
  id: string;
  brief_id: string;
  section_key: BriefSectionKey;
  section_title: string;
  section_order: number;
  content_markdown: string;
  approved_content_markdown: string | null;
  manually_edited: boolean;
  updated_at: string;
}

export interface ApiBrief {
  id: string;
  workspace_id: string;
  project_id: string;
  blueprint_version_id: string | null;
  title: string;
  version_number: number;
  status: "DRAFT" | "REVIEW" | "APPROVED" | "SUPERSEDED";
  read_only: boolean;
  sections: ApiBriefSection[];
  created_at: string;
  updated_at: string;
}

export interface ApiDeliverable {
  id: string;
  workspace_id: string;
  project_id: string;
  external_key: string;
  title: string;
  description: string;
  approval_state: "APPROVED" | "PROPOSED";
  priority: "HIGH" | "MEDIUM" | "LOW";
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "BLOCKED";
  completed: boolean;
  related_requirement_id: string | null;
  approved_by_decision_id: string | null;
  depends_on_ids: string[];
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ApiExportArtifact {
  id: string;
  workspace_id: string;
  project_id: string;
  blueprint_version_id?: string | null;
  brief_id?: string | null;
  export_format: "MARKDOWN" | "JSON" | "PDF" | "DOCX";
  storage_object_key?: string | null;
  content_sha256?: string | null;
  byte_size?: number | null;
  status: "PENDING" | "READY" | "FAILED" | "EXPIRED";
  created_at: string;
}

export interface ApiEntityVersion {
  id: string;
  workspace_id: string;
  project_id: string;
  entity_type: "PROJECT" | "REQUIREMENT" | "BLUEPRINT" | "BRIEF" | "VISUAL_SPEC";
  entity_id: string;
  version_number: number;
  parent_version_id: string | null;
  restored_from_version_id: string | null;
  snapshot_json: Record<string, unknown>;
  change_summary: string;
  change_reason: string;
  actor_name: string;
  read_only: boolean;
  created_at: string;
}

export interface ApiActivityEvent {
  id: string;
  workspace_id: string;
  project_id: string | null;
  actor_user_id: string | null;
  category: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  occurred_at: string;
}

export interface ApiProjectBundle {
  project: ApiProject;
  source_requests: ApiSourceRequest[];
  requirements: ApiRequirement[];
  gaps: ApiGap[];
  clarifications: ApiClarification[];
  architecture_nodes: ApiArchitectureNode[];
  architecture_edges?: ApiArchitectureEdge[];
  visual_previews: ApiVisualPreview[];
  decisions: ApiDecision[];
  blueprint_versions: ApiBlueprintVersion[];
  briefs: ApiBrief[];
  deliverables: ApiDeliverable[];
  exports: ApiExportArtifact[];
  versions: ApiEntityVersion[];
  activities: ApiActivityEvent[];
}

const TIMEOUT_MS = 15_000;
const AI_TIMEOUT_MS = 60_000;

export async function apiRequest<T>(
  path: string,
  init: RequestInit & { json?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  const status = getAuthIntegrationStatus();
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !status.isBackendConfigured) {
    throw new ApiClientError(501, "INTEGRATION_NOT_CONFIGURED", "Supabase Auth is not configured.");
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) {
    throw new ApiClientError(401, "AUTHENTICATION_REQUIRED", "Your session has expired.");
  }

  const effectiveTimeout =
    init.timeoutMs ??
    (path.includes("/ai/") || path.includes("/assistant/") ? AI_TIMEOUT_MS : TIMEOUT_MS);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), effectiveTimeout);
  try {
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Bearer ${token}`);
    if (init.json !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(`${status.apiBaseUrl}${path}`, {
      ...init,
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
      signal: controller.signal,
    });

    if (res.status === 204) {
      return undefined as T;
    }

    if (!res.ok) {
      let code = "HTTP_ERROR";
      let message = "Unable to complete request.";
      try {
        const body = (await res.json()) as { code?: string; message?: string };
        if (typeof body.code === "string") code = body.code;
        if (typeof body.message === "string") message = body.message;
      } catch {
        // Ignore unparseable body; return safe message.
      }
      throw new ApiClientError(res.status, code, message);
    }

    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export const precisionApi = {
  listWorkspaces: () => apiRequest<ApiWorkspace[]>("/workspaces"),
  listWorkspaceProjects: (workspaceId: string) =>
    apiRequest<ApiProject[]>(`/workspaces/${workspaceId}/projects`),
  listWorkspaceActivity: (workspaceId: string) =>
    apiRequest<ApiActivityEvent[]>(`/workspaces/${workspaceId}/activity`),
  createProject: (
    workspaceId: string,
    body: { name: string; description: string; original_request: string },
  ) =>
    apiRequest<ApiProject>(`/workspaces/${workspaceId}/projects`, { method: "POST", json: body }),
  getProjectBundle: (projectId: string) =>
    apiRequest<ApiProjectBundle>(`/projects/${projectId}/bundle`),
  updateProject: (
    projectId: string,
    body: { name?: string; description?: string; lifecycle_status?: ProjectLifecycleStatus },
  ) => apiRequest<ApiProject>(`/projects/${projectId}`, { method: "PATCH", json: body }),
  deleteProject: (projectId: string) =>
    apiRequest<void>(`/projects/${projectId}`, { method: "DELETE" }),
  createRequirement: (
    projectId: string,
    body: {
      external_key: string;
      title: string;
      description: string;
      state: RequirementState;
      why_it_matters?: string;
      impact?: string;
      evidence?: {
        source_request_id: string;
        offset_unit: "UNICODE_CODEPOINT";
        start_offset: number;
        end_offset: number;
        quote_text: string;
      };
    },
  ) =>
    apiRequest<ApiRequirement>(`/projects/${projectId}/requirements`, {
      method: "POST",
      json: body,
    }),
  updateRequirement: (
    projectId: string,
    requirementId: string,
    body: {
      title?: string;
      description?: string;
      state?: RequirementState;
      review_status?: ReviewStatus;
      manually_edited?: boolean;
    },
  ) =>
    apiRequest<ApiRequirement>(`/projects/${projectId}/requirements/${requirementId}`, {
      method: "PATCH",
      json: body,
    }),
  updateGap: (projectId: string, gapId: string, resolved: boolean) =>
    apiRequest<ApiGap>(`/projects/${projectId}/gaps/${gapId}`, {
      method: "PATCH",
      json: { resolved },
    }),
  createClarification: (
    projectId: string,
    body: {
      external_key: string;
      question_text: string;
      reason: string;
      priority: "HIGH" | "MEDIUM" | "LOW";
      origin: "USER_CUSTOM";
    },
  ) =>
    apiRequest<ApiClarification>(`/projects/${projectId}/clarifications`, {
      method: "POST",
      json: body,
    }),
  updateClarification: (
    projectId: string,
    questionId: string,
    body: {
      question_text?: string;
      reason?: string;
      priority?: "HIGH" | "MEDIUM" | "LOW";
      status?: QuestionStatus;
      client_answer?: string;
      answer_actor?: string;
      answer_role?: string;
    },
  ) =>
    apiRequest<ApiClarification>(`/projects/${projectId}/clarifications/${questionId}`, {
      method: "PATCH",
      json: body,
    }),
  deleteClarification: (projectId: string, questionId: string) =>
    apiRequest<void>(`/projects/${projectId}/clarifications/${questionId}`, { method: "DELETE" }),
  updateArchitectureNode: (
    projectId: string,
    nodeId: string,
    body: { proposal_status: ProposalStatus },
  ) =>
    apiRequest<ApiArchitectureNode>(`/projects/${projectId}/architecture/${nodeId}`, {
      method: "PATCH",
      json: body,
    }),
  updateArchitectureNodeContent: (
    projectId: string,
    nodeId: string,
    body: {
      name?: string;
      summary?: string;
      technical_rationale?: string;
      proposal_status?: ProposalStatus;
    },
  ) =>
    apiRequest<ApiArchitectureNode>(`/projects/${projectId}/architecture/${nodeId}/content`, {
      method: "PATCH",
      json: body,
    }),
  createVisualPreview: (
    projectId: string,
    body: {
      title: string;
      route_path: string;
      spec_json: VisualPageSpecV1;
      is_manually_edited?: boolean;
    },
  ) =>
    apiRequest<ApiVisualPreview>(`/projects/${projectId}/previews`, {
      method: "POST",
      json: body,
    }),
  updateDecision: (
    projectId: string,
    decisionId: string,
    body: { status: ProposalStatus; rationale?: string; actor_name?: string; actor_role?: string },
  ) =>
    apiRequest<ApiDecision>(`/projects/${projectId}/decisions/${decisionId}`, {
      method: "PATCH",
      json: body,
    }),
  createBlueprintVersion: (
    projectId: string,
    body: {
      change_summary: string;
      change_reason: string;
      snapshot_json: Record<string, unknown>;
      actor_name: string;
    },
  ) =>
    apiRequest<ApiBlueprintVersion>(`/projects/${projectId}/blueprints`, {
      method: "POST",
      json: body,
    }),
  restoreBlueprintVersion: (
    projectId: string,
    versionId: string,
    body: { change_summary: string; change_reason: string; actor_name: string },
  ) =>
    apiRequest<ApiBlueprintVersion>(`/projects/${projectId}/blueprints/${versionId}/restore`, {
      method: "POST",
      json: body,
    }),
  upsertBriefSection: (
    projectId: string,
    briefId: string,
    sectionKey: BriefSectionKey,
    body: { content_markdown: string; manually_edited: boolean },
  ) =>
    apiRequest<ApiBriefSection>(`/projects/${projectId}/briefs/${briefId}/sections/${sectionKey}`, {
      method: "PUT",
      json: body,
    }),
  updateDeliverable: (
    projectId: string,
    deliverableId: string,
    body: {
      title?: string;
      description?: string;
      priority?: "HIGH" | "MEDIUM" | "LOW";
      completed?: boolean;
      approval_state?: "APPROVED" | "PROPOSED";
      approved_by_decision_id?: string;
    },
  ) =>
    apiRequest<ApiDeliverable>(`/projects/${projectId}/deliverables/${deliverableId}`, {
      method: "PATCH",
      json: body,
    }),
  recordExport: (projectId: string, export_format: "MARKDOWN" | "JSON") =>
    apiRequest<ApiExportArtifact>(`/projects/${projectId}/exports`, {
      method: "POST",
      json: { export_format },
    }),

  // --- Stage 3.3–3.6 endpoints ---
  duplicateProject: (projectId: string) =>
    apiRequest<ApiProject>(`/projects/${projectId}/duplicate`, { method: "POST" }),
  createSourceRequest: (projectId: string, original_text: string) =>
    apiRequest<ApiSourceRequest>(`/projects/${projectId}/source-requests`, {
      method: "POST",
      json: { original_text, source_kind: "PASTED_TEXT" },
    }),
  createGap: (
    projectId: string,
    body: {
      external_key: string;
      kind: "GAP" | "CONFLICT";
      title: string;
      description: string;
      priority: "HIGH" | "MEDIUM" | "LOW";
      why_it_matters?: string;
      impact?: string;
      suggested_resolution?: string;
    },
  ) => apiRequest<ApiGap>(`/projects/${projectId}/gaps`, { method: "POST", json: body }),
  createArchitectureNode: (
    projectId: string,
    body: {
      external_key: string;
      kind: ArchitectureKind;
      name: string;
      summary: string;
      technical_rationale: string;
      proposal_status: ProposalStatus;
      related_requirement_ids?: string[];
    },
  ) =>
    apiRequest<ApiArchitectureNode>(`/projects/${projectId}/architecture`, {
      method: "POST",
      json: body,
    }),
  createArchitectureEdge: (
    projectId: string,
    body: {
      from_node_id: string;
      to_node_id: string;
      edge_type: "CONTAINS" | "DEPENDS_ON" | "NAVIGATES_TO" | "USES_FEATURE" | "OWNED_BY_ROLE";
    },
  ) =>
    apiRequest<ApiArchitectureEdge>(`/projects/${projectId}/architecture/edges`, {
      method: "POST",
      json: body,
    }),
  createDecision: (
    projectId: string,
    body: {
      external_key: string;
      title: string;
      description: string;
      status: ProposalStatus;
      options_json?: string[];
      rationale?: string;
      scope_impact?: string;
      timeline_impact?: string;
      cost_impact?: string;
      dependency_impact?: string;
      architecture_impact?: string;
      actor_name: string;
      actor_role: string;
    },
  ) => apiRequest<ApiDecision>(`/projects/${projectId}/decisions`, { method: "POST", json: body }),
  createDeliverable: (
    projectId: string,
    body: {
      external_key: string;
      title: string;
      description: string;
      approval_state: "APPROVED" | "PROPOSED";
      priority: "HIGH" | "MEDIUM" | "LOW";
      approved_by_decision_id?: string;
      notes?: string;
    },
  ) =>
    apiRequest<ApiDeliverable>(`/projects/${projectId}/deliverables`, {
      method: "POST",
      json: body,
    }),
  compareVersions: (projectId: string, left: string, right: string) =>
    apiRequest<{
      left_version_id: string;
      left_version_number: number;
      right_version_id: string;
      right_version_number: number;
      changed_keys: string[];
      left_snapshot: Record<string, unknown>;
      right_snapshot: Record<string, unknown>;
    }>(
      `/projects/${projectId}/versions/compare?left=${encodeURIComponent(left)}&right=${encodeURIComponent(right)}`,
    ),
  analyzeRequirementsAi: (projectId: string) =>
    apiRequest<{
      analysis_run_id: string | null;
      provider: string;
      model: string;
      status: string;
      persisted_count: number;
      rejected_count: number;
      preserved_manual_edits: number;
      notes: string[];
    }>(`/projects/${projectId}/ai/analyze-requirements`, { method: "POST", json: {} }),
  proposeArchitectureAi: (projectId: string) =>
    apiRequest<{
      analysis_run_id: string | null;
      provider: string;
      model: string;
      status: string;
      persisted_count: number;
      rejected_count: number;
      preserved_manual_edits: number;
      notes: string[];
    }>(`/projects/${projectId}/ai/propose-architecture`, { method: "POST", json: {} }),
  detectConflictsAi: (projectId: string) =>
    apiRequest<{
      analysis_run_id: string | null;
      provider: string;
      model: string;
      status: string;
      persisted_count: number;
      rejected_count: number;
      preserved_manual_edits: number;
      notes: string[];
    }>(`/projects/${projectId}/ai/detect-conflicts`, { method: "POST", json: {} }),
  generateClarificationsAi: (projectId: string) =>
    apiRequest<{
      analysis_run_id: string | null;
      provider: string;
      model: string;
      status: string;
      persisted_count: number;
      rejected_count: number;
      preserved_manual_edits: number;
      notes: string[];
    }>(`/projects/${projectId}/ai/generate-clarifications`, { method: "POST", json: {} }),
  analyzeDecisionImpactAi: (projectId: string, decisionId: string) =>
    apiRequest<{
      analysis_run_id: string | null;
      provider: string;
      model: string;
      status: string;
      persisted_count: number;
      rejected_count: number;
      preserved_manual_edits: number;
      notes: string[];
    }>(`/projects/${projectId}/ai/analyze-decision-impact`, {
      method: "POST",
      json: { decision_id: decisionId },
    }),
  generateBriefAi: (projectId: string) =>
    apiRequest<{
      analysis_run_id: string | null;
      provider: string;
      model: string;
      status: string;
      persisted_count: number;
      rejected_count: number;
      preserved_manual_edits: number;
      notes: string[];
    }>(`/projects/${projectId}/ai/generate-brief`, { method: "POST", json: {} }),
  listAnalysisRuns: (projectId: string) =>
    apiRequest<
      Array<{
        id: string;
        provider: string;
        model_name: string;
        prompt_version: string;
        schema_version: string;
        status: string;
        validation_passed: boolean | null;
        created_at: string;
      }>
    >(`/projects/${projectId}/analysis-runs`),
  listProjectComments: (projectId: string) =>
    apiRequest<
      Array<{
        id: string;
        entity_type: string;
        entity_id: string | null;
        author_user_id: string;
        author_name: string;
        body: string;
        status: "OPEN" | "RESOLVED";
        created_at: string;
        updated_at: string;
      }>
    >(`/projects/${projectId}/comments`),
  createProjectComment: (
    projectId: string,
    payload: { entity_type?: string; entity_id?: string | null; body: string },
  ) =>
    apiRequest<{
      id: string;
      entity_type: string;
      entity_id: string | null;
      author_user_id: string;
      author_name: string;
      body: string;
      status: "OPEN" | "RESOLVED";
      created_at: string;
      updated_at: string;
    }>(`/projects/${projectId}/comments`, {
      method: "POST",
      json: { entity_type: payload.entity_type ?? "PROJECT", ...payload },
    }),
  updateProjectComment: (
    projectId: string,
    commentId: string,
    payload: { body?: string; status?: "OPEN" | "RESOLVED" },
  ) =>
    apiRequest<{
      id: string;
      entity_type: string;
      entity_id: string | null;
      author_user_id: string;
      author_name: string;
      body: string;
      status: "OPEN" | "RESOLVED";
      created_at: string;
      updated_at: string;
    }>(`/projects/${projectId}/comments/${commentId}`, { method: "PATCH", json: payload }),
  deleteProjectComment: (projectId: string, commentId: string) =>
    apiRequest<void>(`/projects/${projectId}/comments/${commentId}`, { method: "DELETE" }),
  listWorkspaceInvitations: (workspaceId: string) =>
    apiRequest<
      Array<{
        id: string;
        workspace_id: string;
        email: string;
        role: "ADMIN" | "EDITOR" | "VIEWER";
        status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
        expires_at: string;
        created_at: string;
      }>
    >(`/workspaces/${workspaceId}/invitations`),
  createWorkspaceInvitation: (
    workspaceId: string,
    payload: { email: string; role: "ADMIN" | "EDITOR" | "VIEWER"; expires_days?: number },
  ) =>
    apiRequest<{
      id: string;
      workspace_id: string;
      email: string;
      role: "ADMIN" | "EDITOR" | "VIEWER";
      status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
      expires_at: string;
      created_at: string;
    }>(`/workspaces/${workspaceId}/invitations`, { method: "POST", json: payload }),
  revokeWorkspaceInvitation: (workspaceId: string, invitationId: string) =>
    apiRequest<void>(`/workspaces/${workspaceId}/invitations/${invitationId}`, {
      method: "DELETE",
    }),
  priyaChat: (
    projectId: string,
    message: string,
    conversationId?: string | null,
    signal?: AbortSignal,
    activeRoute?: string,
  ) =>
    apiRequest<{
      mode: "live_llm" | "context_grounded_fallback";
      provider: string;
      model: string;
      reply: string;
      citations: Array<{
        source_type: string;
        source_id: string;
        title: string;
        snippet: string;
        score: number;
      }>;
      disclaimer: string;
      conversation_id: string | null;
      user_message_id: string | null;
      assistant_message_id: string | null;
    }>(`/projects/${projectId}/assistant/chat`, {
      method: "POST",
      signal,
      json: {
        message,
        ...(conversationId ? { conversation_id: conversationId } : {}),
        ...(activeRoute ? { active_route: activeRoute } : {}),
      },
    }),
  listPriyaConversations: (projectId: string) =>
    apiRequest<
      Array<{
        id: string;
        workspace_id: string;
        project_id: string | null;
        user_id: string;
        title: string;
        status: "ACTIVE" | "ARCHIVED";
        created_at: string;
        updated_at: string;
      }>
    >(`/projects/${projectId}/assistant/conversations`),
  createPriyaConversation: (projectId: string, title = "Priya Conversation") =>
    apiRequest<{
      id: string;
      title: string;
      status: "ACTIVE" | "ARCHIVED";
      created_at: string;
      updated_at: string;
    }>(`/projects/${projectId}/assistant/conversations`, {
      method: "POST",
      json: { title },
    }),
  listPriyaMessages: (projectId: string, conversationId: string) =>
    apiRequest<
      Array<{
        id: string;
        conversation_id: string;
        role: "USER" | "ASSISTANT";
        content: string;
        mode: "user_input" | "live_llm" | "context_grounded_fallback" | "system_notice";
        provider: string | null;
        model: string | null;
        citations_json: Array<Record<string, unknown>>;
        created_at: string;
      }>
    >(`/projects/${projectId}/assistant/conversations/${conversationId}/messages`),
  deletePriyaConversation: (projectId: string, conversationId: string) =>
    apiRequest<void>(`/projects/${projectId}/assistant/conversations/${conversationId}`, {
      method: "DELETE",
    }),
  deleteArchitectureEdge: (projectId: string, edgeId: string) =>
    apiRequest<void>(`/projects/${projectId}/architecture/edges/${edgeId}`, {
      method: "DELETE",
    }),
  listSourceFiles: (projectId: string) =>
    apiRequest<
      Array<{
        id: string;
        original_filename: string;
        content_type: string;
        byte_size: number;
        sha256_hash: string;
        storage_provider: string;
        scan_status: string;
        created_at: string;
      }>
    >(`/projects/${projectId}/source-files`),
  uploadSourceFile: async (
    projectId: string,
    file: File,
  ): Promise<{
    id: string;
    original_filename: string;
    content_type: string;
    byte_size: number;
    storage_provider: string;
    scan_status: string;
    created_at: string;
  }> => {
    const status = getAuthIntegrationStatus();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !status.isBackendConfigured) {
      throw new ApiClientError(501, "INTEGRATION_NOT_CONFIGURED", "Supabase Auth not configured.");
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      throw new ApiClientError(401, "AUTHENTICATION_REQUIRED", "Your session has expired.");
    }
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${status.apiBaseUrl}/projects/${projectId}/source-files/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (!res.ok) {
      const text = await res.text();
      let msg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text) as { message?: string };
        if (parsed.message) msg = parsed.message;
      } catch {
        // Use HTTP status fallback.
      }
      throw new ApiClientError(res.status, "UPLOAD_FAILED", msg);
    }
    return (await res.json()) as {
      id: string;
      original_filename: string;
      content_type: string;
      byte_size: number;
      storage_provider: string;
      scan_status: string;
      created_at: string;
    };
  },
  extractSourceFile: (projectId: string, fileId: string) =>
    apiRequest<{
      id: string;
      source_file_id: string;
      extractor_provider: string;
      extraction_status: "PENDING" | "COMPLETED" | "NEEDS_REVIEW" | "FAILED";
      extracted_text: string;
      page_provenance_json: Array<Record<string, unknown>>;
      confidence_note: string;
      error_message: string | null;
      created_at: string;
    }>(`/projects/${projectId}/source-files/${fileId}/extract`, { method: "POST" }),
  listSourceFileExtractions: (projectId: string, fileId: string) =>
    apiRequest<
      Array<{
        id: string;
        extractor_provider: string;
        extraction_status: "PENDING" | "COMPLETED" | "NEEDS_REVIEW" | "FAILED";
        extracted_text: string;
        page_provenance_json: Array<Record<string, unknown>>;
        confidence_note: string;
        error_message: string | null;
        created_at: string;
      }>
    >(`/projects/${projectId}/source-files/${fileId}/extractions`),
  getSourceFileSignedUrl: (projectId: string, fileId: string) =>
    apiRequest<{
      file_id: string;
      download_url: string;
      expires_in_seconds: number;
      provider: string;
    }>(`/projects/${projectId}/source-files/${fileId}/signed-url`),
  getAiStatus: () =>
    apiRequest<{
      llm_configured: boolean;
      llm_provider: string;
      llm_model: string;
      ocr_engine_configured: boolean;
      pdf_docx_text_extraction_available: boolean;
      voice_configured: boolean;
      voice_provider: string;
      embeddings_configured: boolean;
      retrieval_mode: string;
      smtp_configured: boolean;
      object_storage_provider: string;
    }>("/ai/status"),
  getIntegrationsStatus: () =>
    apiRequest<{
      providers: Array<{
        key: string;
        label: string;
        status: "LIVE-VERIFIED" | "CONFIGURED" | "NOT_CONFIGURED" | "BLOCKED" | "ERROR";
        detail: string;
        required_env_vars: string[];
      }>;
    }>("/integrations/status"),
  getIntegrationsUsage: () =>
    apiRequest<{
      providers: Record<
        string,
        {
          requests: number;
          successes: number;
          failures: number;
          fallbacks_from_here: number;
          input_tokens: number;
          output_tokens: number;
          audio_seconds: number;
          avg_latency_ms: number;
        }
      >;
      circuit_breakers: Record<string, { state: string; consecutive_failures: number }>;
      cache_entries: number;
      capabilities: Array<{
        capability: string;
        preferred_provider: string;
        preferred_model: string;
        fallback_provider: string;
        allow_cloud_fallback: boolean;
        verification_status: string;
      }>;
    }>("/integrations/usage"),
  getPriyaVoiceConfig: () =>
    apiRequest<{
      voice_configured: boolean;
      provider: string;
      selected_stt_model: string;
      selected_tts_model: string;
      selected_speaker: string;
      fallback_speaker: string;
      female_voice_candidates: Array<{
        id: string;
        model: string;
        gender: string;
        display_name: string;
        notes: string;
      }>;
    }>("/assistant/voice/config"),
  synthesizeVoice: async (
    projectId: string,
    body: {
      text: string;
      language_code: string;
      user_message?: string;
      voice_id?: string;
      consent_confirmed: boolean;
    },
    signal?: AbortSignal,
  ): Promise<{ blob: Blob; emotion: string; speaker: string }> => {
    const status = getAuthIntegrationStatus();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !status.isBackendConfigured) {
      throw new ApiClientError(501, "INTEGRATION_NOT_CONFIGURED", "Supabase Auth not configured.");
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      throw new ApiClientError(401, "AUTHENTICATION_REQUIRED", "Your session has expired.");
    }
    const res = await fetch(
      `${status.apiBaseUrl}/projects/${projectId}/assistant/voice/synthesize`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal,
      },
    );
    if (!res.ok) {
      const text = await res.text();
      let msg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text) as { message?: string };
        if (parsed.message) msg = parsed.message;
      } catch {
        // Use HTTP status fallback.
      }
      throw new ApiClientError(res.status, "VOICE_TTS_FAILED", msg);
    }
    return {
      blob: await res.blob(),
      emotion: res.headers.get("x-priya-emotion") ?? "NEUTRAL",
      speaker: res.headers.get("x-priya-speaker") ?? "unknown",
    };
  },
  transcribeVoice: async (
    projectId: string,
    audioBlob: Blob,
    consentConfirmed: boolean,
    languageCode = "unknown",
    mode = "codemix",
    signal?: AbortSignal,
  ) => {
    const status = getAuthIntegrationStatus();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !status.isBackendConfigured) {
      throw new ApiClientError(501, "INTEGRATION_NOT_CONFIGURED", "Supabase Auth not configured.");
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      throw new ApiClientError(401, "AUTHENTICATION_REQUIRED", "Your session has expired.");
    }
    const safeMime =
      (audioBlob.type || "audio/wav").split(";")[0]?.trim().toLowerCase() || "audio/wav";
    const ext = safeMime.includes("webm") ? "webm" : safeMime.includes("ogg") ? "ogg" : "wav";
    const normalizedLang = !languageCode || languageCode === "auto" ? "unknown" : languageCode;
    const form = new FormData();
    form.append("file", audioBlob, `speech.${ext}`);
    const params = new URLSearchParams({
      consent_confirmed: consentConfirmed ? "true" : "false",
      language_code: normalizedLang,
      mode,
    });
    const res = await fetch(
      `${status.apiBaseUrl}/projects/${projectId}/assistant/voice/transcribe?${params.toString()}`,
      { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form, signal },
    );
    if (!res.ok) {
      const text = await res.text();
      let msg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text) as { message?: string };
        if (parsed.message) msg = parsed.message;
      } catch {
        // Use HTTP status fallback.
      }
      throw new ApiClientError(res.status, "VOICE_STT_FAILED", msg);
    }
    return (await res.json()) as {
      transcript: string;
      provider: string;
      mode?: string;
      language_code?: string;
    };
  },
  listPrivacyRequests: () =>
    apiRequest<
      Array<{
        id: string;
        request_type: "EXPORT" | "ACCOUNT_DELETION";
        status: string;
        dependency_summary_json: Record<string, unknown>;
        export_payload_sha256: string | null;
        notes: string;
        requested_at: string;
      }>
    >("/auth/privacy/requests"),
  requestPrivacyExport: () =>
    apiRequest<{
      request: {
        id: string;
        status: string;
        export_payload_sha256: string | null;
      };
      export_data: Record<string, unknown>;
    }>("/auth/privacy/exports", { method: "POST" }),
  requestAccountDeletion: (confirmation_phrase: string, notes = "") =>
    apiRequest<{
      id: string;
      status: string;
      dependency_summary_json: Record<string, unknown>;
      notes: string;
    }>("/auth/privacy/deletion-requests", {
      method: "POST",
      json: { confirmation_phrase, notes },
    }),
  cancelAccountDeletion: (requestId: string) =>
    apiRequest<{ id: string; status: string }>(
      `/auth/privacy/deletion-requests/${requestId}/cancel`,
      { method: "POST" },
    ),
  generateExportBlob: async (
    projectId: string,
    export_format: "MARKDOWN" | "JSON" | "PDF" | "DOCX",
  ): Promise<{ blob: Blob; filename: string; exportId: string; sha256: string }> => {
    const status = getAuthIntegrationStatus();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !status.isBackendConfigured) {
      throw new ApiClientError(501, "INTEGRATION_NOT_CONFIGURED", "Supabase Auth not configured.");
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      throw new ApiClientError(401, "AUTHENTICATION_REQUIRED", "Your session has expired.");
    }
    const res = await fetch(`${status.apiBaseUrl}/projects/${projectId}/exports/generate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ export_format }),
    });
    if (!res.ok) {
      const text = await res.text();
      let msg = `HTTP ${res.status}`;
      try {
        const parsed = JSON.parse(text) as { message?: string };
        if (parsed.message) msg = parsed.message;
      } catch {
        // Use HTTP status label.
      }
      throw new ApiClientError(res.status, "EXPORT_FAILED", msg);
    }
    const disp = res.headers.get("content-disposition") ?? "";
    const match = disp.match(/filename="([^"]+)"/);
    return {
      blob: await res.blob(),
      filename: match?.[1] ?? `precision-export.${export_format.toLowerCase()}`,
      exportId: res.headers.get("x-precision-export-id") ?? "",
      sha256: res.headers.get("x-precision-sha256") ?? "",
    };
  },
};
