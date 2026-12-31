/**
 * Authoritative client-side sample data for the Precision public landing page.
 * - Strictly preserves product invariants: 3 requirement states (CONFIRMED, UNCLEAR, MISSING)
 *   plus separate PROPOSED state for AI suggestions.
 * - Uses the exact 9-section Brief & Handoff baseline from docs/product/FEATURE_SPECIFICATIONS.md.
 * - Contains ZERO fabricated testimonials, usage statistics, customer logos, or fake backend responses.
 */

export const NAV_LINKS = [
  { id: "home", label: "Home", href: "#home" },
  { id: "features", label: "Features", href: "#features" },
  { id: "how-it-works", label: "How It Works", href: "#how-it-works" },
  { id: "product-preview", label: "Product Preview", href: "#product-preview" },
  { id: "use-cases", label: "Use Cases", href: "#use-cases" },
] as const;

export const PROBLEM_SIGNALS = [
  {
    title: "Vague descriptions",
    detail: "Phrases like “fast”, “modern”, or “simple” hide real acceptance criteria.",
  },
  {
    title: "Incomplete requirements",
    detail: "Core behaviors are implied in conversation rather than written down.",
  },
  {
    title: "Missing user roles",
    detail: "Actors, boundaries, and permissions go unspecified until build week.",
  },
  {
    title: "Unclear workflows",
    detail: "Happy paths are mentioned while exceptions, states, and edge cases stay blank.",
  },
  {
    title: "Conflicting expectations",
    detail: "Two stakeholders describe the same feature with subtly incompatible rules.",
  },
  {
    title: "Undefined deliverables",
    detail: "Teams cannot tell what ships in v1 versus optional future ideas.",
  },
  {
    title: "Unanswered client questions",
    detail: "Open decisions get quietly filled with assumptions instead of client input.",
  },
] as const;

export interface FlowStage {
  readonly num: "01" | "02" | "03" | "04";
  readonly id: string;
  readonly label: string;
  readonly headline: string;
  readonly summary: string;
  readonly outputs: readonly string[];
  readonly guardrail: string;
}

export const PRECISION_FLOW_STAGES: readonly FlowStage[] = [
  {
    num: "01",
    id: "understand",
    label: "UNDERSTAND",
    headline: "Capture and preserve the original client request.",
    summary:
      "Paste raw client messages or project notes without silently rewriting them. Precision extracts candidate requirements tied to exact source character spans.",
    outputs: [
      "Immutable verbatim source record",
      "Candidate requirements with UNICODE_CODEPOINT offsets",
      "3-state classification: CONFIRMED, UNCLEAR, MISSING",
    ],
    guardrail: "No verified source evidence means a requirement cannot be marked CONFIRMED.",
  },
  {
    num: "02",
    id: "clarify",
    label: "CLARIFY",
    headline: "Expose ambiguity, gaps, and possible conflicts early.",
    summary:
      "Surface vague phrases, missing dimensions, and advisory contradiction warnings before engineering estimates or sprint plans depend on guesswork.",
    outputs: [
      "Separated UNCLEAR vs. MISSING registers",
      "Prioritized, non-repetitive client questions",
      "Human-reviewed conflict flags quoting both lines",
    ],
    guardrail: "Precision never invents or auto-completes client answers.",
  },
  {
    num: "03",
    id: "structure",
    label: "STRUCTURE",
    headline: "Propose connected product architecture for human review.",
    summary:
      "From reviewed requirements and approved decisions, Precision proposes user roles, portals, pages, modules, features, journeys, and dependencies.",
    outputs: [
      "Proposed portals, pages, modules & feature tree",
      "Schema-driven Visual Preview wireframe specs",
      "Explicit rationale linked to requirement IDs",
    ],
    guardrail: "Every AI proposal stays PROPOSED until a human accepts, edits, or rejects it.",
  },
  {
    num: "04",
    id: "blueprint",
    label: "BLUEPRINT",
    headline: "Deliver one connected, versioned, build-ready brief.",
    summary:
      "Bring source text, reviewed scope, client answers, deliverables, and architecture together into an editable 9-section brief backed by read-only version snapshots.",
    outputs: [
      "9-section editable project brief",
      "Confirmed-only official deliverables checklist",
      "Copy, Markdown (.md), and JSON (.json) exports",
    ],
    guardrail: "Historical versions stay read-only; restoring creates a new version.",
  },
] as const;

export interface ArchitectNode {
  readonly id: string;
  readonly kind: "ROLE" | "PORTAL" | "MODULE" | "FEATURE";
  readonly title: string;
  readonly detail: string;
  readonly linkedReq: string;
  readonly defaultStatus: "PROPOSED" | "ACCEPTED" | "EDITED" | "REJECTED";
}

export const ARCHITECT_NODES: readonly ArchitectNode[] = [
  {
    id: "arch-role-student",
    kind: "ROLE",
    title: "Student Actor",
    detail: "Reads attendance and marks only for their own enrolled courses.",
    linkedReq: "REQ-001 · REQ-002",
    defaultStatus: "ACCEPTED",
  },
  {
    id: "arch-portal-faculty",
    kind: "PORTAL",
    title: "Faculty Workspace",
    detail: "Structured update screens once editable fields & approval rules are confirmed.",
    linkedReq: "REQ-003 (UNCLEAR)",
    defaultStatus: "PROPOSED",
  },
  {
    id: "arch-portal-parent",
    kind: "PORTAL",
    title: "Parent Update Portal",
    detail: "Optional dedicated portal — alternative to email/SMS/WhatsApp delivery.",
    linkedReq: "REQ-004 (UNCLEAR)",
    defaultStatus: "PROPOSED",
  },
  {
    id: "arch-module-auth",
    kind: "MODULE",
    title: "Auth & RBAC Boundary",
    detail: "Login provider, SSO, and role permissions pending client decision.",
    linkedReq: "MISS-001 (MISSING)",
    defaultStatus: "PROPOSED",
  },
  {
    id: "arch-feature-reports",
    kind: "FEATURE",
    title: "Downloadable Result PDF",
    detail: "Suggested extension — not stated in the original client request.",
    linkedReq: "AI suggestion",
    defaultStatus: "PROPOSED",
  },
] as const;

export interface BriefSectionItem {
  readonly index: string;
  readonly title: string;
  readonly status: "CONFIRMED" | "UNCLEAR" | "MISSING" | "PROPOSED";
  readonly body: string;
}

/** Exact 9-section Brief & Handoff baseline from docs/product/FEATURE_SPECIFICATIONS.md. */
export const SAMPLE_BRIEF_SECTIONS: readonly BriefSectionItem[] = [
  {
    index: "01",
    title: "Project Summary",
    status: "CONFIRMED",
    body: "A college management system enabling students to view attendance and marks, faculty to update student information, and parents to receive updates.",
  },
  {
    index: "02",
    title: "Objectives",
    status: "CONFIRMED",
    body: "Centralize visibility of student attendance and marks while providing faculty update flows and parent update delivery.",
  },
  {
    index: "03",
    title: "Confirmed Scope",
    status: "CONFIRMED",
    body: "Student attendance visibility (REQ-001) and student marks visibility (REQ-002), both traced directly to the verbatim original request.",
  },
  {
    index: "04",
    title: "Deliverables",
    status: "CONFIRMED",
    body: "Confirmed deliverables only: Student attendance view and marks view. AI-suggested portals remain separate in the Proposals register.",
  },
  {
    index: "05",
    title: "Constraints",
    status: "MISSING",
    body: "To be confirmed — no browser targets, compliance rules, scale requirements, or existing system integrations stated.",
  },
  {
    index: "06",
    title: "Responsibilities",
    status: "UNCLEAR",
    body: "Faculty may update student information, but exact editable fields, reviewer roles, and audit ownership require confirmation.",
  },
  {
    index: "07",
    title: "Assumptions Requiring Confirmation",
    status: "PROPOSED",
    body: "Optional recommendation: evaluate a separate parent portal versus email/SMS/WhatsApp updates before approving scope.",
  },
  {
    index: "08",
    title: "Open Questions",
    status: "UNCLEAR",
    body: "1) Authentication method & SSO? 2) Which student fields can faculty edit? 3) Parent update delivery channel? 4) Target launch milestones?",
  },
  {
    index: "09",
    title: "Acceptance Criteria",
    status: "MISSING",
    body: "To be confirmed — no measurable performance, reporting, or sign-off criteria supplied in the source request.",
  },
] as const;

export interface VersionRecord {
  readonly version: string;
  readonly timestamp: string;
  readonly actor: string;
  readonly role: string;
  readonly summary: string;
  readonly rationale: string;
  readonly entities: readonly string[];
  readonly isCurrent: boolean;
}

export const SAMPLE_VERSION_HISTORY: readonly VersionRecord[] = [
  {
    version: "v1.2",
    timestamp: "Sample snapshot · Current",
    actor: "Product Lead (Demo)",
    role: "Reviewer",
    summary: "Accepted Student Actor boundary; kept Parent Portal as PROPOSED.",
    rationale: "Awaiting client decision on email/SMS/WhatsApp vs. dedicated login.",
    entities: ["REQ-001", "REQ-002", "PROP-001"],
    isCurrent: true,
  },
  {
    version: "v1.1",
    timestamp: "Sample snapshot · Read-only",
    actor: "Precision Analysis (Sample)",
    role: "Extraction Run",
    summary: "Mapped 2 CONFIRMED, 2 UNCLEAR, 2 MISSING items with evidence spans.",
    rationale: "Deterministic sample extraction pinned to UNICODE_CODEPOINT offsets.",
    entities: ["REQ-001", "REQ-002", "REQ-003", "REQ-004", "MISS-001", "MISS-002"],
    isCurrent: false,
  },
  {
    version: "v1.0",
    timestamp: "Sample snapshot · Read-only",
    actor: "Project Creator (Demo)",
    role: "Intake",
    summary: "Preserved original college management request verbatim.",
    rationale: "Immutable baseline created before extraction or review.",
    entities: ["SRC-001"],
    isCurrent: false,
  },
] as const;

export const BLUEPRINT_ENTITIES = [
  "Original Request",
  "Confirmed Requirements",
  "Unclear Requirements",
  "Missing Information",
  "Source Evidence",
  "Clarification Questions",
  "Approved Decisions",
  "Architecture Proposals",
  "Deliverables",
  "Project History",
] as const;

export const USE_CASES = [
  {
    id: "students",
    title: "Students & Project Builders",
    subtitle: "Academic ideas to clear specifications",
    body: "Turn rough capstone or hackathon descriptions into organized requirements, missing-scope checklists, and clear architecture plans before writing code.",
  },
  {
    id: "developers",
    title: "Independent Developers",
    subtitle: "Clarity before committing engineering hours",
    body: "Inspect exactly what is confirmed, ambiguous, or missing so estimates, data models, and implementation tasks rest on facts rather than guesswork.",
  },
  {
    id: "agencies",
    title: "Freelancers & Agencies",
    subtitle: "Fewer misunderstandings before delivery",
    body: "Send structured clarification questions and traceable briefs that separate approved scope from optional proposals — keeping delivery expectations aligned.",
  },
  {
    id: "founders",
    title: "Product Teams & Founders",
    subtitle: "Early vision to build-ready briefs",
    body: "Translate stakeholder notes into a living blueprint connecting decisions, deliverables, wireframe previews, and read-only version snapshots.",
  },
] as const;

export const PREVIEW_SCHEMA_SNIPPET = `{
  "schema_version": "visual-spec-v1",
  "root": {
    "type": "page",
    "id": "page-student-home",
    "title": "Student Dashboard",
    "children": [
      {
        "type": "stat_row",
        "id": "row-metrics",
        "items": ["Attendance", "Marks"]
      },
      {
        "type": "table",
        "id": "tbl-attendance",
        "columns": ["Course", "Present", "Total", "Percent"]
      }
    ]
  }
}`;

export function buildBriefMarkdown(): string {
  const lines = [
    "# Precision Project Brief (Sample)",
    "",
    "> Generated client-side from deterministic sample data. No live backend or LLM connected.",
    "",
  ];
  for (const sec of SAMPLE_BRIEF_SECTIONS) {
    lines.push(`## ${sec.index}. ${sec.title} [${sec.status}]`, "", sec.body, "");
  }
  return lines.join("\n");
}

export function buildBriefJson(): string {
  return JSON.stringify(
    {
      source: "precision-landing-client-side-sample",
      schema: "brief-baseline-9-sections",
      sections: SAMPLE_BRIEF_SECTIONS,
    },
    null,
    2,
  );
}
