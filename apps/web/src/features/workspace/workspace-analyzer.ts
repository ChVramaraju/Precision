import {
  BRIEF_SECTION_KEYS,
  findCodepointSpan,
  type ArchitectureProposal,
  type BriefSection,
  type ClarificationQuestion,
  type DecisionRecord,
  type DeliverableItem,
  type GapOrConflict,
  type RequirementItem,
  type VisualPageSpecV1,
  type WorkspaceProject,
} from "./workspace-types";

/**
 * Deterministic client-side sample analyzer used ONLY while live AI/LLM endpoints
 * are pending. Strictly enforces Precision's invariants:
 * - Preserves original source text verbatim
 * - Produces exactly 3 requirement states (CONFIRMED, UNCLEAR, MISSING)
 * - Every CONFIRMED / UNCLEAR requirement references a verified UNICODE_CODEPOINT span
 * - Never fabricates client answers or silently marks proposals accepted
 */
export function buildSampleProjectAnalysis(params: {
  id: string;
  name: string;
  description: string;
  originalRequest: string;
  owner: string;
}): WorkspaceProject {
  const now = new Date().toISOString();
  const src = params.originalRequest.trim();
  const lower = src.toLowerCase();

  const requirements: RequirementItem[] = [];
  const gaps: GapOrConflict[] = [];
  const clarifications: ClarificationQuestion[] = [];
  let reqSeq = 1;

  const pushConfirmed = (title: string, desc: string, phrase: string) => {
    const span = findCodepointSpan(src, phrase);
    if (!span) return;
    requirements.push({
      id: `REQ-${String(reqSeq++).padStart(3, "0")}`,
      title,
      description: desc,
      state: "CONFIRMED",
      evidence: span,
      reviewStatus: "UNREVIEWED",
      manuallyEdited: false,
    });
  };

  const pushUnclear = (
    title: string,
    desc: string,
    phrase: string,
    note: string,
    question: string,
  ) => {
    const span = findCodepointSpan(src, phrase);
    if (!span) return;
    const id = `REQ-${String(reqSeq++).padStart(3, "0")}`;
    requirements.push({
      id,
      title,
      description: desc,
      state: "UNCLEAR",
      evidence: span,
      clarificationNote: note,
      suggestedQuestion: question,
      whyItMatters: note,
      reviewStatus: "UNREVIEWED",
      manuallyEdited: false,
    });
    clarifications.push({
      id: `Q-${String(clarifications.length + 1).padStart(2, "0")}`,
      question,
      relatedId: id,
      reason: note,
      priority: "HIGH",
      suggestedOptions: ["Define exact rules", "Defer to phase 2"],
      status: "DRAFT",
      clientAnswer: "",
      origin: "GENERATED_SAMPLE",
    });
  };

  // Detect explicit phrases present verbatim in the request
  const featureKeywords: Array<[string, string, string]> = [
    ["student", "Student-facing workflows", "Core student views and records mentioned in request."],
    ["faculty", "Faculty management", "Faculty actions referenced explicitly in the request."],
    ["attendance", "Attendance tracking", "Attendance capture or visibility requested."],
    ["examination", "Examination features", "Examination workflows mentioned in request."],
    ["marks", "Marks & grading views", "Marks or academic result visibility stated."],
    ["report", "Reporting capabilities", "Reports mentioned in the project request."],
    ["booking", "Booking workflow", "Scheduling or booking capability mentioned."],
    ["patient", "Patient portal views", "Patient-related functionality requested."],
    ["library", "Library catalog & loans", "Library operations referenced in request."],
    ["hostel", "Hostel management", "Hostel operations referenced in request."],
    ["event", "Event registration", "Event workflows mentioned in request."],
  ];

  for (const [kw, title, desc] of featureKeywords) {
    if (lower.includes(kw)) {
      pushConfirmed(title, desc, kw);
    }
  }

  // Fallback sentence confirmation if request uses domain-specific wording
  if (requirements.length === 0) {
    const firstSentence = src.split(/[.!?\n]/)[0]?.trim() || src.slice(0, 80);
    pushConfirmed(
      "Primary stated request",
      "Verbatim opening objective captured directly from the source request.",
      firstSentence,
    );
  }

  if (lower.includes("parent")) {
    pushUnclear(
      "Parent updates & delivery",
      "Mentions parents without defining accounts or delivery channel.",
      "parent",
      "Do parents get separate logins, or only email/SMS/WhatsApp updates?",
      "Should parents receive a separate authenticated portal or automated notification updates (email, SMS, or WhatsApp)?",
    );
  }

  if (lower.includes("update") || lower.includes("manage") || lower.includes("edit")) {
    const kw = lower.includes("update") ? "update" : lower.includes("manage") ? "manage" : "edit";
    pushUnclear(
      "Modification permissions & audit",
      "Editable fields and approval rules are not defined.",
      kw,
      "Who is allowed to edit records, and is an approval or audit trail required?",
      "Which exact fields can be modified, by which role, and should edits require approval or history logs?",
    );
  }

  // Mandatory MISSING baseline checks whenever omitted from source
  const missingChecks: Array<[string, string, string, string, string]> = [
    [
      "auth",
      "Authentication & SSO rules",
      "No sign-in mechanism, password policy, or SSO provider specified.",
      "Security and account access cannot be architected until authentication is chosen.",
      "How should users authenticate (email/password, Google OAuth, institutional SSO, or MFA)?",
    ],
    [
      "role",
      "Role & permission matrix",
      "Exact access boundaries between actors are not defined.",
      "Prevents unintended data exposure across portals and admin actions.",
      "Which exact roles exist and what read/write permissions belong to each role?",
    ],
    [
      "export",
      "Reporting & export formats",
      "Required file formats and scheduled report expectations are missing.",
      "Determines export pipeline scope and layout effort.",
      "Do stakeholders require CSV, PDF, or printed report exports, and how often?",
    ],
  ];

  for (const [token, title, desc, impact, question] of missingChecks) {
    if (!lower.includes(token)) {
      const id = `REQ-${String(reqSeq++).padStart(3, "0")}`;
      requirements.push({
        id,
        title,
        description: desc,
        state: "MISSING",
        evidence: null,
        whyItMatters: impact,
        impact,
        suggestedQuestion: question,
        reviewStatus: "UNREVIEWED",
        manuallyEdited: false,
      });
      gaps.push({
        id: `GAP-${String(gaps.length + 1).padStart(2, "0")}`,
        kind: "GAP",
        title,
        description: desc,
        relatedRequirementIds: [id],
        whyItMatters: impact,
        impact,
        suggestedResolution:
          "Confirm decision with stakeholder before engineering sprint planning.",
        resolved: false,
        provenance: "SAMPLE_ANALYSIS",
      });
      clarifications.push({
        id: `Q-${String(clarifications.length + 1).padStart(2, "0")}`,
        question,
        relatedId: id,
        reason: impact,
        priority: token === "auth" || token === "role" ? "HIGH" : "MEDIUM",
        suggestedOptions: [],
        status: "DRAFT",
        clientAnswer: "",
        origin: "GENERATED_SAMPLE",
      });
    }
  }

  const confirmedReqs = requirements.filter((r) => r.state === "CONFIRMED");

  const architecture: ArchitectureProposal[] = [
    {
      id: "ARCH-01",
      kind: "ROLE",
      name: "Primary End User Role",
      summary: "Scoped read/interact role mapped to explicitly requested workflows.",
      rationale: "Derived directly from confirmed source statements; requires role review.",
      status: "PROPOSED",
      relatedRequirementIds: confirmedReqs.slice(0, 2).map((r) => r.id),
      dependsOnIds: [],
    },
    {
      id: "ARCH-02",
      kind: "PORTAL",
      name: "Core Operations Portal",
      summary: "Dedicated workspace covering confirmed management and review screens.",
      rationale: "Groups related workflows into one coherent portal until roles are finalized.",
      status: "PROPOSED",
      relatedRequirementIds: confirmedReqs.map((r) => r.id),
      dependsOnIds: ["ARCH-01"],
    },
    {
      id: "ARCH-03",
      kind: "MODULE",
      name: "Authentication & Access Boundary",
      summary: "Pending sign-in provider, session cookies, and server-side RBAC enforcement.",
      rationale: "Required before exposing protected project records.",
      status: "PROPOSED",
      relatedRequirementIds: requirements.filter((r) => r.state === "MISSING").map((r) => r.id),
      dependsOnIds: [],
    },
  ];

  const decisions: DecisionRecord[] = [
    {
      id: "DEC-01",
      title: "Select authentication & role provisioning model",
      description:
        "Decide between email/password, Google OAuth, or institutional SSO prior to build.",
      relatedRequirementIds: requirements.filter((r) => r.state === "MISSING").map((r) => r.id),
      affectedModules: ["Authentication & Access Boundary", "Core Operations Portal"],
      dependencies: ["Role & permission matrix"],
      advisoryImpact:
        "Advisory only — affects onboarding friction, backend session architecture, and security review scope.",
      alternatives: ["Email + Google OAuth", "Institutional SSO (OIDC/SAML)"],
      rationale: "No authentication policy was stated in the original client request.",
      status: "PROPOSED",
      actor: "Sample Analyzer",
      updatedAt: now,
    },
  ];

  const deliverables: DeliverableItem[] = [
    ...confirmedReqs.slice(0, 3).map((r, i) => ({
      id: `DEL-${String(i + 1).padStart(2, "0")}`,
      title: r.title,
      description: r.description,
      relatedRequirementId: r.id,
      priority: i === 0 ? ("HIGH" as const) : ("MEDIUM" as const),
      completed: false,
      notes: "Confirmed directly from original request text.",
      approvalState: "APPROVED" as const,
    })),
    {
      id: `DEL-P01`,
      title: "Role-based access matrix & audit log",
      description: "Proposed security deliverable awaiting explicit human approval.",
      relatedRequirementId: requirements.find((r) => r.state === "MISSING")?.id ?? "REQ-001",
      priority: "HIGH",
      completed: false,
      notes: "AI-suggested deliverable — kept separate until approved.",
      approvalState: "PROPOSED",
    },
  ];

  const briefSections: BriefSection[] = BRIEF_SECTION_KEYS.map(({ key, title }) => {
    let content = "";
    switch (key) {
      case "executive_summary":
        content = `${params.name}: ${params.description}\n\nOriginal request captured verbatim for traceable discovery.`;
        break;
      case "project_goals":
        content = `Source Request:\n"${src}"`;
        break;
      case "target_users":
        content = "Proposed roles remain pending confirmation in the Clarification Center.";
        break;
      case "confirmed_scope":
        content =
          confirmedReqs.map((r) => `- ${r.id}: ${r.title}`).join("\n") || "- Pending review.";
        break;
      case "unclear_missing":
        content = requirements
          .filter((r) => r.state !== "CONFIRMED")
          .map((r) => `- [${r.state}] ${r.id}: ${r.title}`)
          .join("\n");
        break;
      case "clarification_questions":
        content = clarifications.map((q) => `- ${q.id}: ${q.question}`).join("\n");
        break;
      case "architecture_overview":
        content = architecture.map((a) => `- [${a.status}] ${a.name}: ${a.summary}`).join("\n");
        break;
      case "deliverables_checklist":
        content = deliverables
          .filter((d) => d.approvalState === "APPROVED")
          .map((d) => `- [ ] ${d.title}`)
          .join("\n");
        break;
      case "next_steps":
        content =
          "Review all UNCLEAR and MISSING items, send approved clarification questions, and promote only approved proposals into official scope.";
        break;
    }
    return {
      key,
      title,
      content,
      source: "GENERATED_SAMPLE",
      manuallyEdited: false,
      updatedAt: now,
    };
  });

  const visualPages: VisualPageSpecV1[] = [
    {
      id: "page-overview",
      schema_version: "visual-spec-v1",
      title: `${params.name} Overview`,
      route: "/app/overview",
      root: {
        id: "root",
        type: "page",
        children: [
          {
            id: "hdr",
            type: "header",
            props: { title: params.name, subtitle: "Proposed workspace layout preview" },
          },
          {
            id: "stats",
            type: "grid",
            props: { columns: 2 },
            children: [
              {
                id: "st-1",
                type: "stat",
                props: { label: "Confirmed Items", value: String(confirmedReqs.length) },
              },
              {
                id: "st-2",
                type: "stat",
                props: { label: "Open Questions", value: String(clarifications.length) },
              },
            ],
          },
          {
            id: "act",
            type: "card",
            props: { title: "Primary Workflow", subtitle: params.description },
            children: [
              {
                id: "cta",
                type: "button",
                props: { label: "Review Requirements" },
                target_node_id: "hdr",
              },
            ],
          },
        ],
      },
    },
  ];

  return {
    id: params.id,
    name: params.name,
    description: params.description,
    originalRequest: src,
    owner: params.owner,
    status: "NEEDS_REVIEW",
    jobState: "NEEDS_REVIEW",
    createdAt: now,
    updatedAt: now,
    isDemoFixture: true,
    requirements,
    gaps,
    clarifications,
    architecture,
    decisions,
    deliverables,
    briefSections,
    visualPages,
    versions: [
      {
        id: "VER-1",
        versionNumber: 1,
        area: "REQUIREMENTS",
        summary: "Initial sample analysis generated from verbatim pasted request.",
        author: "Sample Analyzer (AI pending)",
        createdAt: now,
        briefSnapshot: briefSections.map((s) => ({ ...s })),
      },
    ],
    sourceRequestCount: 1,
    exports: [],
  };
}
