/**
 * Canonical requirement states (invariant: exactly three states).
 * Must match AGENTS.md and future packages/contracts OpenAPI definitions.
 */
export const REQUIREMENT_STATES = ["CONFIRMED", "UNCLEAR", "MISSING"] as const;
export type RequirementState = (typeof REQUIREMENT_STATES)[number];

/** Proposal lifecycle statuses — kept strictly separate from requirement states. */
export const PROPOSAL_STATUSES = ["PROPOSED", "ACCEPTED", "EDITED", "REJECTED"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

/** Operational job/review statuses per UX_UI_DESIGN_SYSTEM.md. */
export const WORKFLOW_STATUSES = ["PENDING", "PROCESSING", "FAILED", "NEEDS_REVIEW"] as const;
export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];

export type SemanticStatus = RequirementState | ProposalStatus | WorkflowStatus;

export const SEMANTIC_STATUS_LABELS: Record<SemanticStatus, string> = {
  CONFIRMED: "Confirmed by request",
  UNCLEAR: "Unclear in request",
  MISSING: "Not specified",
  PROPOSED: "AI proposal — awaiting approval",
  ACCEPTED: "Accepted",
  EDITED: "Edited",
  REJECTED: "Rejected",
  PENDING: "Pending",
  PROCESSING: "Processing",
  FAILED: "Failed",
  NEEDS_REVIEW: "Needs review",
};
