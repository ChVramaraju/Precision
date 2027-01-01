import type { ProposalStatus, RequirementState } from "@/types/status";

/** Canonical ProcessingJobState values per approved reconciliation specification. */
export const PROCESSING_JOB_STATES = [
  "QUEUED",
  "PROCESSING",
  "NEEDS_REVIEW",
  "COMPLETED",
  "FAILED",
] as const;
export type ProcessingJobState = (typeof PROCESSING_JOB_STATES)[number];

/** Project lifecycle statuses — kept strictly separate from RequirementState. */
export const PROJECT_LIFECYCLE_STATUSES = [
  "DRAFT",
  "ANALYSING",
  "NEEDS_REVIEW",
  "CLARIFICATION_PENDING",
  "IN_PROGRESS",
  "READY",
  "ARCHIVED",
] as const;
export type ProjectLifecycleStatus = (typeof PROJECT_LIFECYCLE_STATUSES)[number];

export const PROJECT_LIFECYCLE_LABELS: Record<ProjectLifecycleStatus, string> = {
  DRAFT: "Draft",
  ANALYSING: "Analysing",
  NEEDS_REVIEW: "Needs Review",
  CLARIFICATION_PENDING: "Clarification Pending",
  IN_PROGRESS: "In Progress",
  READY: "Ready",
  ARCHIVED: "Archived",
};

/**
 * Evidence offsets use canonical UNICODE_CODEPOINT indices.
 * JavaScript strings use UTF-16 code units, so always convert via the helpers below.
 */
export interface EvidenceSpan {
  offset_unit: "UNICODE_CODEPOINT";
  start: number;
  end: number;
  quote: string;
}

export function sliceByCodepoints(text: string, start: number, end: number): string {
  const cps = Array.from(text);
  const safeStart = Math.max(0, Math.min(cps.length, start));
  const safeEnd = Math.max(safeStart, Math.min(cps.length, end));
  return cps.slice(safeStart, safeEnd).join("");
}

export function findCodepointSpan(source: string, quote: string): EvidenceSpan | null {
  if (!quote) return null;
  const utf16Index = source.toLowerCase().indexOf(quote.toLowerCase());
  if (utf16Index < 0) return null;
  const prefix = source.slice(0, utf16Index);
  const matched = source.slice(utf16Index, utf16Index + quote.length);
  const start = Array.from(prefix).length;
  const end = start + Array.from(matched).length;
  return {
    offset_unit: "UNICODE_CODEPOINT",
    start,
    end,
    quote: matched,
  };
}

export type ReviewStatus = "UNREVIEWED" | "APPROVED" | "EDITED" | "DEFERRED";

export interface RequirementItem {
  id: string;
  title: string;
  description: string;
  state: RequirementState; // Strictly CONFIRMED | UNCLEAR | MISSING
  evidence: EvidenceSpan | null;
  clarificationNote?: string;
  suggestedQuestion?: string;
  whyItMatters?: string;
  impact?: string;
  reviewStatus: ReviewStatus;
  manuallyEdited: boolean;
  approvedByDecisionId?: string;
}

export interface GapOrConflict {
  id: string;
  kind: "GAP" | "CONFLICT";
  title: string;
  description: string;
  relatedRequirementIds: string[];
  whyItMatters: string;
  impact: string;
  suggestedResolution: string;
  resolved: boolean;
  provenance: "SAMPLE_ANALYSIS" | "HUMAN_RECORDED";
}

export type QuestionStatus = "DRAFT" | "READY_TO_SEND" | "SENT" | "ANSWERED" | "RESOLVED";

export const QUESTION_STATUS_LABELS: Record<QuestionStatus, string> = {
  DRAFT: "Draft",
  READY_TO_SEND: "Ready to Send",
  SENT: "Marked Sent (manual)",
  ANSWERED: "Answered",
  RESOLVED: "Resolved",
};

export interface ClarificationQuestion {
  id: string;
  question: string;
  relatedId: string;
  reason: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  suggestedOptions: string[];
  status: QuestionStatus;
  clientAnswer: string;
  answeredAt?: string;
  origin: "GENERATED_SAMPLE" | "USER_CUSTOM";
}

export type ArchitectureKind = "ROLE" | "PORTAL" | "MODULE" | "PAGE" | "FEATURE" | "JOURNEY";

export interface ArchitectureProposal {
  id: string;
  kind: ArchitectureKind;
  name: string;
  summary: string;
  rationale: string;
  status: ProposalStatus; // Strictly PROPOSED | ACCEPTED | EDITED | REJECTED
  relatedRequirementIds: string[];
  dependsOnIds: string[];
}

export interface DecisionRecord {
  id: string;
  title: string;
  description: string;
  relatedRequirementIds: string[];
  affectedModules: string[];
  dependencies: string[];
  advisoryImpact: string;
  alternatives: string[];
  rationale: string;
  status: ProposalStatus;
  actor: string;
  updatedAt: string;
}

export interface DeliverableItem {
  id: string;
  title: string;
  description: string;
  relatedRequirementId: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  completed: boolean;
  notes: string;
  /** Official checklist contains ONLY approved/confirmed items; proposals remain separate. */
  approvalState: "APPROVED" | "PROPOSED";
  approvedByDecisionId?: string;
}

export interface ExportRecordItem {
  id: string;
  format: "MARKDOWN" | "JSON" | "PDF" | "DOCX";
  status: "PENDING" | "READY" | "FAILED" | "EXPIRED";
  createdAt: string;
  byteSize: number | null;
  briefId: string | null;
  blueprintVersionId: string | null;
}

/** Canonical 9-section baseline from FEATURE_SPECIFICATIONS.md. */
export const BRIEF_SECTION_KEYS = [
  { key: "executive_summary", title: "1. Executive Summary" },
  { key: "project_goals", title: "2. Project Goals & Problem Statement" },
  { key: "target_users", title: "3. Target Users & Roles" },
  { key: "confirmed_scope", title: "4. Confirmed Scope" },
  { key: "unclear_missing", title: "5. Open Uncertainties & Missing Details" },
  { key: "clarification_questions", title: "6. Client Clarification Questions" },
  { key: "architecture_overview", title: "7. Proposed Product Architecture" },
  { key: "deliverables_checklist", title: "8. Confirmed Deliverables" },
  { key: "next_steps", title: "9. Risks, Assumptions & Next Steps" },
] as const;

export type BriefSectionKey = (typeof BRIEF_SECTION_KEYS)[number]["key"];

export interface BriefSection {
  key: BriefSectionKey;
  title: string;
  content: string;
  source: "GENERATED_SAMPLE" | "HUMAN_EDITED";
  manuallyEdited: boolean;
  updatedAt: string;
}

export interface VersionSnapshot {
  id: string;
  versionNumber: number;
  area: "REQUIREMENTS" | "CLARIFICATIONS" | "ARCHITECTURE" | "DECISIONS" | "BLUEPRINT" | "BRIEF";
  summary: string;
  author: string;
  createdAt: string;
  /** Frozen read-only payload snippet for safe inspection & non-destructive restore. */
  briefSnapshot: BriefSection[];
  snapshotJson?: Record<string, unknown>;
}

export interface ActivityEvent {
  id: string;
  projectId: string;
  projectName: string;
  summary: string;
  actor: string;
  timestamp: string;
  kind: "PROJECT" | "REQUIREMENTS" | "CLARIFICATION" | "DECISION" | "BLUEPRINT" | "BRIEF";
}

export interface WorkspaceNotification {
  id: string;
  title: string;
  detail: string;
  projectId?: string;
  timestamp: string;
  read: boolean;
  tone: "info" | "warning" | "error" | "success";
}

export type VisualPropPrimitive = string | number | boolean | null;
export type VisualPropValue = VisualPropPrimitive | VisualPropPrimitive[] | VisualPropPrimitive[][];

export interface VisualNodeV1 {
  id: string;
  type: string;
  props?: Record<string, VisualPropValue>;
  children?: VisualNodeV1[];
  target_node_id?: string;
}

export interface VisualPageSpecV1 {
  id: string;
  schema_version: "visual-spec-v1";
  title: string;
  route: string;
  root: VisualNodeV1;
}

export interface WorkspaceProject {
  id: string;
  name: string;
  description: string;
  originalRequest: string;
  owner: string;
  status: ProjectLifecycleStatus;
  jobState: ProcessingJobState;
  createdAt: string;
  updatedAt: string;
  isDemoFixture: boolean;
  requirements: RequirementItem[];
  gaps: GapOrConflict[];
  clarifications: ClarificationQuestion[];
  architecture: ArchitectureProposal[];
  decisions: DecisionRecord[];
  deliverables: DeliverableItem[];
  briefSections: BriefSection[];
  visualPages: VisualPageSpecV1[];
  versions: VersionSnapshot[];
  sourceRequestCount: number;
  exports: ExportRecordItem[];
}

export interface WorkspaceStats {
  totalProjects: number;
  inProgress: number;
  completedBriefs: number;
  pendingClarifications: number;
  requirementsAwaitingReview: number;
}

export function computeWorkspaceStats(projects: WorkspaceProject[]): WorkspaceStats {
  const active = projects.filter((p) => p.status !== "ARCHIVED");
  return {
    totalProjects: active.length,
    inProgress: active.filter(
      (p) =>
        p.status === "IN_PROGRESS" ||
        p.status === "NEEDS_REVIEW" ||
        p.status === "CLARIFICATION_PENDING" ||
        p.status === "ANALYSING",
    ).length,
    completedBriefs: active.filter((p) => p.status === "READY").length,
    pendingClarifications: active.reduce(
      (sum, p) =>
        sum +
        p.clarifications.filter((q) => q.status !== "RESOLVED" && q.status !== "ANSWERED").length,
      0,
    ),
    requirementsAwaitingReview: active.reduce(
      (sum, p) => sum + p.requirements.filter((r) => r.reviewStatus === "UNREVIEWED").length,
      0,
    ),
  };
}

export function computeProjectProgress(project: WorkspaceProject): number {
  const totalReqs = Math.max(1, project.requirements.length);
  const reviewedReqs = project.requirements.filter((r) => r.reviewStatus !== "UNREVIEWED").length;
  const totalQs = project.clarifications.length;
  const resolvedQs = project.clarifications.filter(
    (q) => q.status === "ANSWERED" || q.status === "RESOLVED",
  ).length;
  const reqScore = reviewedReqs / totalReqs;
  const qScore = totalQs === 0 ? 1 : resolvedQs / totalQs;
  const archScore =
    project.architecture.length === 0
      ? 0
      : project.architecture.filter((a) => a.status !== "PROPOSED").length /
        project.architecture.length;
  return Math.round((reqScore * 0.45 + qScore * 0.35 + archScore * 0.2) * 100);
}
