import {
  BRIEF_SECTION_KEYS,
  findCodepointSpan,
  type ActivityEvent,
  type BriefSection,
  type VisualPageSpecV1,
  type WorkspaceNotification,
  type WorkspaceProject,
} from "./workspace-types";

const COLLEGE_SOURCE =
  "I need a college management system where students can check attendance and marks, faculty can update student information, and parents can receive updates.";

const COLLEGE_VISUAL_PAGES: VisualPageSpecV1[] = [
  {
    id: "student-dashboard",
    schema_version: "visual-spec-v1",
    title: "Student Dashboard",
    route: "/student/dashboard",
    root: {
      id: "page-root",
      type: "page",
      children: [
        {
          id: "top-header",
          type: "header",
          props: {
            title: "Student Portal",
            subtitle: "Attendance, marks & term overview (sample wireframe)",
          },
        },
        {
          id: "kpi-grid",
          type: "grid",
          props: { columns: 3 },
          children: [
            { id: "kpi-att", type: "stat", props: { label: "Attendance Rule", value: "Pending" } },
            { id: "kpi-marks", type: "stat", props: { label: "Published Marks", value: "View" } },
            { id: "kpi-alert", type: "stat", props: { label: "Parent Updates", value: "Unclear" } },
          ],
        },
        {
          id: "notice-bar",
          type: "alert",
          props: {
            title: "Proposed Layout — Not Confirmed Scope",
            message:
              "Attendance threshold calculations and download formats remain open for client clarification.",
          },
          target_node_id: "details-card",
        },
        {
          id: "details-card",
          type: "card",
          props: {
            title: "Course Attendance & Marks",
            subtitle:
              "Read-only student table scoped to the authenticated student's enrolled subjects.",
          },
          children: [
            {
              id: "marks-table",
              type: "table",
              props: {
                columns: ["Course", "Attendance", "Marks", "Status"],
                rows: ["Data Structures|92%|Pending|Enrolled", "DBMS|88%|Pending|Enrolled"],
              },
            },
            {
              id: "jump-btn",
              type: "button",
              props: { label: "Request Clarification" },
              target_node_id: "top-header",
            },
          ],
        },
      ],
    },
  },
  {
    id: "faculty-update",
    schema_version: "visual-spec-v1",
    title: "Faculty Record Editor",
    route: "/faculty/records",
    root: {
      id: "fac-root",
      type: "page",
      children: [
        {
          id: "fac-hdr",
          type: "header",
          props: { title: "Faculty Workspace", subtitle: "Update permitted student fields" },
        },
        {
          id: "fac-card",
          type: "card",
          props: {
            title: "Student Record Form",
            subtitle: "Editable field list requires approval before backend schema locking.",
          },
          children: [
            {
              id: "inp-student",
              type: "input",
              props: { label: "Student ID", placeholder: "CS-2026-001" },
            },
            {
              id: "inp-att",
              type: "select",
              props: { label: "Attendance State", options: ["Present", "Absent", "Excused"] },
            },
            {
              id: "inp-notes",
              type: "textarea",
              props: { label: "Faculty Remarks", placeholder: "Optional review note" },
            },
            {
              id: "chk-audit",
              type: "checkbox",
              props: { label: "Require audit trail entry on save (proposed)" },
            },
            {
              id: "save-btn",
              type: "button",
              props: { label: "Save Update" },
              target_node_id: "fac-hdr",
            },
          ],
        },
      ],
    },
  },
];

function makeCollegeBrief(): BriefSection[] {
  const ts = "2026-12-30T10:15:00.000Z";
  const contentMap: Record<(typeof BRIEF_SECTION_KEYS)[number]["key"], string> = {
    executive_summary:
      "Build a college management platform enabling students to check attendance and marks, faculty to update student records, and parents to receive timely updates.",
    project_goals: `Original client request (preserved verbatim):\n"${COLLEGE_SOURCE}"`,
    target_users:
      "Confirmed actors: Students, Faculty, Parents (update recipients).\nProposed actor awaiting review: Administrator (departmental oversight).",
    confirmed_scope:
      "- REQ-001: Student attendance visibility\n- REQ-002: Student marks visibility\n- REQ-003: Faculty ability to update student records",
    unclear_missing:
      "- [UNCLEAR] REQ-004: Parent update channel (portal vs. email/SMS/WhatsApp)\n- [UNCLEAR] REQ-005: Exact fields faculty can edit & approval workflow\n- [MISSING] REQ-006: Authentication & SSO policy\n- [MISSING] REQ-007: Attendance calculation formula & thresholds\n- [MISSING] REQ-008: Role permissions & multi-department structure",
    clarification_questions:
      "- Q-01: Should parents receive separate accounts or notification messages only?\n- Q-02: Which student fields may faculty update, and is audit logging required?\n- Q-03: How will students, faculty, and admins authenticate?",
    architecture_overview:
      "- [ACCEPTED] Student Portal (attendance & marks views)\n- [PROPOSED] Faculty Workspace (record editor & batch attendance)\n- [PROPOSED] Parent Update Portal (optional alternative to messaging)\n- [PROPOSED] Admin Dashboard (departments, RBAC & audit log)",
    deliverables_checklist:
      "- [ ] Student attendance & marks views (REQ-001, REQ-002)\n- [ ] Faculty student record update flow (REQ-003)\n(Proposed deliverables held separately until human approval.)",
    next_steps:
      "1. Resolve open questions Q-01 through Q-03 with stakeholders.\n2. Approve or reject proposed Parent Portal & Admin Dashboard.\n3. Re-export approved Markdown/JSON brief for sprint estimation.",
  };

  return BRIEF_SECTION_KEYS.map(({ key, title }) => ({
    key,
    title,
    content: contentMap[key],
    source: "GENERATED_SAMPLE",
    manuallyEdited: false,
    updatedAt: ts,
  }));
}

const COLLEGE_BRIEF = makeCollegeBrief();

const COLLEGE_PROJECT: WorkspaceProject = {
  id: "proj-college",
  name: "College Management System",
  description: "Student, Faculty, Attendance, Examination & Reports discovery workspace.",
  originalRequest: COLLEGE_SOURCE,
  owner: "Sample Workspace",
  status: "IN_PROGRESS",
  jobState: "NEEDS_REVIEW",
  createdAt: "2026-12-28T09:00:00.000Z",
  updatedAt: "2026-12-30T11:40:00.000Z",
  isDemoFixture: true,
  requirements: [
    {
      id: "REQ-001",
      title: "Student attendance visibility",
      description: "Students can inspect their attendance records inside the platform.",
      state: "CONFIRMED",
      evidence: findCodepointSpan(COLLEGE_SOURCE, "students can check attendance"),
      reviewStatus: "APPROVED",
      manuallyEdited: false,
    },
    {
      id: "REQ-002",
      title: "Student marks visibility",
      description: "Students can view published subject marks and academic results.",
      state: "CONFIRMED",
      evidence: findCodepointSpan(COLLEGE_SOURCE, "attendance and marks"),
      reviewStatus: "APPROVED",
      manuallyEdited: false,
    },
    {
      id: "REQ-003",
      title: "Faculty student record updates",
      description: "Faculty members can update student information.",
      state: "CONFIRMED",
      evidence: findCodepointSpan(COLLEGE_SOURCE, "faculty can update student information"),
      reviewStatus: "UNREVIEWED",
      manuallyEdited: false,
    },
    {
      id: "REQ-004",
      title: "Parent update delivery channel",
      description: "States parents can receive updates without specifying login or channel.",
      state: "UNCLEAR",
      evidence: findCodepointSpan(COLLEGE_SOURCE, "parents can receive updates"),
      clarificationNote: "Email, SMS, WhatsApp, or dedicated parent login portal?",
      whyItMatters: "A separate parent portal multiplies authentication and privacy scope.",
      suggestedQuestion:
        "Do parents need separate login accounts, or automated updates via email, SMS, or WhatsApp?",
      reviewStatus: "UNREVIEWED",
      manuallyEdited: false,
    },
    {
      id: "REQ-005",
      title: "Faculty editable field boundaries",
      description: "Mentions updating student information without listing permitted fields.",
      state: "UNCLEAR",
      evidence: findCodepointSpan(COLLEGE_SOURCE, "update student information"),
      clarificationNote: "Attendance only, marks, contact info, or academic standing?",
      whyItMatters: "Defines validation rules, approvals, and audit logging requirements.",
      suggestedQuestion:
        "Which exact fields can faculty edit, and should sensitive edits require admin approval?",
      reviewStatus: "UNREVIEWED",
      manuallyEdited: false,
    },
    {
      id: "REQ-006",
      title: "Authentication & SSO rules",
      description: "No sign-in mechanism, password policy, or SSO requirement provided.",
      state: "MISSING",
      evidence: null,
      whyItMatters: "Core access security and onboarding depend on the identity provider.",
      impact: "Blocks backend session schema and RBAC implementation.",
      suggestedQuestion:
        "How should students, faculty, and parents sign in (email/password, Google OAuth, or institutional SSO)?",
      reviewStatus: "UNREVIEWED",
      manuallyEdited: false,
    },
    {
      id: "REQ-007",
      title: "Attendance calculation rules",
      description: "Percentage formula, medical leave exemptions, and thresholds omitted.",
      state: "MISSING",
      evidence: null,
      whyItMatters: "Incorrect calculations trigger student disputes and exam eligibility bugs.",
      impact: "Directly impacts data model and automated warning alerts.",
      suggestedQuestion:
        "How is attendance percentage computed (per subject or overall) and how are excused absences handled?",
      reviewStatus: "UNREVIEWED",
      manuallyEdited: false,
    },
  ],
  gaps: [
    {
      id: "GAP-01",
      kind: "GAP",
      title: "Missing authentication & role-permission matrix",
      description: "Sign-in policy and cross-department admin permissions are absent.",
      relatedRequirementIds: ["REQ-006"],
      whyItMatters: "Student records contain sensitive personal and academic data.",
      impact: "Blocks database RLS policies and backend endpoint guards.",
      suggestedResolution: "Record stakeholder decision on auth provider and role matrix.",
      resolved: false,
      provenance: "SAMPLE_ANALYSIS",
    },
    {
      id: "GAP-02",
      kind: "CONFLICT",
      title: "Parent updates: passive alerts vs. interactive portal",
      description:
        "Phrase implies one-way updates, while institutional stakeholders often expect two-way parent accounts.",
      relatedRequirementIds: ["REQ-004"],
      whyItMatters: "Advisory check only — similarity alone does not prove contradiction.",
      impact: "Could add authentication, consent, and portal UI scope if two-way access is needed.",
      suggestedResolution: "Confirm delivery model via clarification question Q-01.",
      resolved: false,
      provenance: "SAMPLE_ANALYSIS",
    },
  ],
  clarifications: [
    {
      id: "Q-01",
      question:
        "Should parents receive a dedicated login portal, or automated updates via email, SMS, or WhatsApp?",
      relatedId: "REQ-004",
      reason: "Channel and login decision determines parent-portal scope and privacy requirements.",
      priority: "HIGH",
      suggestedOptions: [
        "Email & SMS alerts only",
        "Separate Parent Portal",
        "Both portal & alerts",
      ],
      status: "READY_TO_SEND",
      clientAnswer: "",
      origin: "GENERATED_SAMPLE",
    },
    {
      id: "Q-02",
      question:
        "Which exact student fields may faculty update, and should edits require approval or audit history?",
      relatedId: "REQ-005",
      reason: "Prevents unauthorized edits to sensitive marks or personal details.",
      priority: "HIGH",
      suggestedOptions: ["Attendance & remarks only", "Attendance & marks with audit log"],
      status: "DRAFT",
      clientAnswer: "",
      origin: "GENERATED_SAMPLE",
    },
    {
      id: "Q-03",
      question:
        "How should users authenticate (email/password, Google OAuth, or institutional SSO)?",
      relatedId: "REQ-006",
      reason: "Determines session security and onboarding integration.",
      priority: "HIGH",
      suggestedOptions: ["Email + Google OAuth", "Institutional SSO (OIDC)"],
      status: "DRAFT",
      clientAnswer: "",
      origin: "GENERATED_SAMPLE",
    },
  ],
  architecture: [
    {
      id: "ARCH-01",
      kind: "ROLE",
      name: "Student Actor",
      summary: "Authenticated read-only access to own enrolled attendance and marks.",
      rationale: "Directly grounded in REQ-001 and REQ-002.",
      status: "ACCEPTED",
      relatedRequirementIds: ["REQ-001", "REQ-002"],
      dependsOnIds: [],
    },
    {
      id: "ARCH-02",
      kind: "PORTAL",
      name: "Faculty Workspace",
      summary: "Attendance capture and student record editing views.",
      rationale: "Supports REQ-003; exact field permissions await Q-02.",
      status: "PROPOSED",
      relatedRequirementIds: ["REQ-003", "REQ-005"],
      dependsOnIds: ["ARCH-01"],
    },
    {
      id: "ARCH-03",
      kind: "PORTAL",
      name: "Parent Update Portal",
      summary: "Optional dedicated view if messaging alerts alone are insufficient.",
      rationale: "Alternative proposal pending stakeholder decision on Q-01.",
      status: "PROPOSED",
      relatedRequirementIds: ["REQ-004"],
      dependsOnIds: ["ARCH-01"],
    },
    {
      id: "ARCH-04",
      kind: "MODULE",
      name: "Attendance Engine",
      summary: "Stores session records and computes threshold status once rules are confirmed.",
      rationale: "Depends on REQ-007 attendance formula.",
      status: "PROPOSED",
      relatedRequirementIds: ["REQ-001", "REQ-007"],
      dependsOnIds: ["ARCH-02"],
    },
    {
      id: "ARCH-05",
      kind: "MODULE",
      name: "Administrator & Audit Module",
      summary: "Department configuration, role boundaries, and immutable edit history.",
      rationale: "Recommended governance module — separate from confirmed scope.",
      status: "PROPOSED",
      relatedRequirementIds: ["REQ-006"],
      dependsOnIds: [],
    },
    {
      id: "ARCH-06",
      kind: "JOURNEY",
      name: "Faculty Updates Attendance → Student Views Summary",
      summary: "End-to-end record flow linking write permission checks to student read views.",
      rationale: "Core operational journey connecting REQ-001 and REQ-003.",
      status: "PROPOSED",
      relatedRequirementIds: ["REQ-001", "REQ-003"],
      dependsOnIds: ["ARCH-02", "ARCH-04"],
    },
  ],
  decisions: [
    {
      id: "DEC-01",
      title: "Add separate Parent Portal vs. outbound notifications",
      description: "Evaluate whether parents need interactive login access or periodic alerts.",
      relatedRequirementIds: ["REQ-004"],
      affectedModules: ["Parent Update Portal", "Authentication & Access Boundary"],
      dependencies: ["Q-01 stakeholder answer", "Guardian consent policy"],
      advisoryImpact:
        "Advisory only — choosing a dedicated portal expands authentication, privacy review, and UI scope compared to notification-only delivery.",
      alternatives: ["Email/SMS/WhatsApp alerts only", "Read-only Parent Portal", "Hybrid"],
      rationale: "Pending Q-01 clarification; no exact timeline or cost assumed.",
      status: "PROPOSED",
      actor: "Sample Workspace",
      updatedAt: "2026-12-30T10:30:00.000Z",
    },
    {
      id: "DEC-02",
      title: "Require immutable audit trail on marks edits",
      description: "Record before/after values, actor, and timestamp when faculty modify marks.",
      relatedRequirementIds: ["REQ-003", "REQ-005"],
      affectedModules: ["Faculty Workspace", "Administrator & Audit Module"],
      dependencies: ["Q-02 field approval rules"],
      advisoryImpact:
        "Advisory only — improves academic integrity and rollback visibility with modest schema complexity.",
      alternatives: ["Full edit audit table", "Admin-only approval queue"],
      rationale: "Common educational compliance expectation — requires explicit human approval.",
      status: "PROPOSED",
      actor: "Sample Workspace",
      updatedAt: "2026-12-30T10:45:00.000Z",
    },
  ],
  deliverables: [
    {
      id: "DEL-01",
      title: "Student attendance & marks views",
      description: "Read-only dashboard scoped to enrolled courses.",
      relatedRequirementId: "REQ-001",
      priority: "HIGH",
      completed: false,
      notes: "Traceable to REQ-001 and REQ-002.",
      approvalState: "APPROVED",
    },
    {
      id: "DEL-02",
      title: "Faculty student record update workflow",
      description: "Validated edit interface with role enforcement.",
      relatedRequirementId: "REQ-003",
      priority: "HIGH",
      completed: false,
      notes: "Final editable field set pending Q-02.",
      approvalState: "APPROVED",
    },
    {
      id: "DEL-P01",
      title: "Parent portal & notification preferences",
      description: "Proposed deliverable — promote only if Q-01 confirms portal access.",
      relatedRequirementId: "REQ-004",
      priority: "MEDIUM",
      completed: false,
      notes: "AI-suggested deliverable held separate from official checklist.",
      approvalState: "PROPOSED",
    },
    {
      id: "DEL-P02",
      title: "Department admin dashboard & audit log",
      description: "Proposed administrative governance screens.",
      relatedRequirementId: "REQ-006",
      priority: "MEDIUM",
      completed: false,
      notes: "Awaiting explicit owner approval.",
      approvalState: "PROPOSED",
    },
  ],
  briefSections: COLLEGE_BRIEF,
  visualPages: COLLEGE_VISUAL_PAGES,
  versions: [
    {
      id: "VER-1",
      versionNumber: 1,
      area: "REQUIREMENTS",
      summary: "Initial verbatim intake captured and sample analysis created.",
      author: "Sample Analyzer (AI pending)",
      createdAt: "2026-12-28T09:05:00.000Z",
      briefSnapshot: COLLEGE_BRIEF.map((s) => ({ ...s })),
    },
    {
      id: "VER-2",
      versionNumber: 2,
      area: "ARCHITECTURE",
      summary: "Student Actor role accepted by reviewer; portal proposals held separate.",
      author: "Sample Reviewer",
      createdAt: "2026-12-30T11:40:00.000Z",
      briefSnapshot: COLLEGE_BRIEF.map((s) => ({ ...s })),
    },
  ],
  sourceRequestCount: 1,
  exports: [],
};

function makeCompactFixture(
  id: string,
  name: string,
  description: string,
  source: string,
  status: WorkspaceProject["status"],
  updatedAt: string,
  openQuestions: number,
): WorkspaceProject {
  const reqs = [
    {
      id: "REQ-001",
      title: "Core stated workflow",
      description,
      state: "CONFIRMED" as const,
      evidence: findCodepointSpan(source, source.split(",")[0] ?? source),
      reviewStatus: status === "READY" ? ("APPROVED" as const) : ("UNREVIEWED" as const),
      manuallyEdited: false,
    },
    {
      id: "REQ-002",
      title: "Authentication & access control",
      description: "Sign-in policy and role matrix pending confirmation.",
      state: "MISSING" as const,
      evidence: null,
      whyItMatters: "Required before protecting customer records.",
      reviewStatus: status === "READY" ? ("APPROVED" as const) : ("UNREVIEWED" as const),
      manuallyEdited: false,
    },
  ];
  const brief: BriefSection[] = BRIEF_SECTION_KEYS.map(({ key, title }) => ({
    key,
    title,
    content: key === "executive_summary" ? `${name}: ${description}` : `Source: "${source}"`,
    source: "GENERATED_SAMPLE",
    manuallyEdited: false,
    updatedAt,
  }));

  return {
    id,
    name,
    description,
    originalRequest: source,
    owner: "Sample Workspace",
    status,
    jobState: status === "READY" ? "COMPLETED" : "NEEDS_REVIEW",
    createdAt: updatedAt,
    updatedAt,
    isDemoFixture: true,
    requirements: reqs,
    gaps: [],
    clarifications: Array.from({ length: openQuestions }, (_, i) => ({
      id: `Q-0${i + 1}`,
      question: `Clarification item ${i + 1} for ${name}: confirm access rules and workflow exceptions.`,
      relatedId: "REQ-002",
      reason: "Details absent from initial request.",
      priority: "MEDIUM" as const,
      suggestedOptions: ["Define exact rule", "Defer to phase 2"],
      status: status === "READY" ? ("RESOLVED" as const) : ("DRAFT" as const),
      clientAnswer: "",
      origin: "GENERATED_SAMPLE" as const,
    })),
    architecture: [
      {
        id: "ARCH-01",
        kind: "PORTAL",
        name: `${name} Portal`,
        summary: description,
        rationale: "Starter portal proposal awaiting review.",
        status: status === "READY" ? "ACCEPTED" : "PROPOSED",
        relatedRequirementIds: ["REQ-001"],
        dependsOnIds: [],
      },
    ],
    decisions: [],
    deliverables: [
      {
        id: "DEL-01",
        title: `${name} core scope`,
        description,
        relatedRequirementId: "REQ-001",
        priority: "HIGH",
        completed: status === "READY",
        notes: "Sample fixture deliverable.",
        approvalState: "APPROVED",
      },
    ],
    briefSections: brief,
    visualPages: [
      {
        id: "overview",
        schema_version: "visual-spec-v1",
        title: `${name} Overview`,
        route: "/overview",
        root: {
          id: "root",
          type: "page",
          children: [
            { id: "h", type: "header", props: { title: name, subtitle: description } },
            {
              id: "c",
              type: "card",
              props: { title: "Sample Status", subtitle: "Ready for discovery." },
            },
          ],
        },
      },
    ],
    versions: [
      {
        id: "VER-1",
        versionNumber: 1,
        area: "BLUEPRINT",
        summary: "Sample fixture initialized.",
        author: "Sample Analyzer (AI pending)",
        createdAt: updatedAt,
        briefSnapshot: brief.map((s) => ({ ...s })),
      },
    ],
    sourceRequestCount: 1,
    exports: [],
  };
}

export const INITIAL_SAMPLE_PROJECTS: WorkspaceProject[] = [
  COLLEGE_PROJECT,
  makeCompactFixture(
    "proj-library",
    "Smart Library Platform",
    "Digital library with books, loans, users and analytics.",
    "Digital library platform for borrowing books, tracking overdue returns, and viewing usage summaries.",
    "IN_PROGRESS",
    "2026-12-30T09:20:00.000Z",
    1,
  ),
  makeCompactFixture(
    "proj-hostel",
    "Hostel Management System",
    "Room allocation, leave approvals, mess schedules and fee tracking.",
    "Build a hostel system for room allocation, student leave requests, mess menus, and fee receipts.",
    "NEEDS_REVIEW",
    "2026-12-29T16:45:00.000Z",
    3,
  ),
  makeCompactFixture(
    "proj-events",
    "Event Management Portal",
    "Campus events, registrations, attendance check-in and certificates.",
    "Portal for publishing campus events, collecting registrations, and issuing verified certificates.",
    "READY",
    "2026-12-28T14:10:00.000Z",
    0,
  ),
];

export const INITIAL_ACTIVITY: ActivityEvent[] = [
  {
    id: "ACT-1",
    projectId: "proj-college",
    projectName: "College Management System",
    summary: "Requirements analysed (sample fixture)",
    actor: "Sample Analyzer",
    timestamp: "2h ago",
    kind: "REQUIREMENTS",
  },
  {
    id: "ACT-2",
    projectId: "proj-hostel",
    projectName: "Hostel Management System",
    summary: "3 clarification questions drafted",
    actor: "Sample Analyzer",
    timestamp: "5h ago",
    kind: "CLARIFICATION",
  },
  {
    id: "ACT-3",
    projectId: "proj-library",
    projectName: "Smart Library Platform",
    summary: "Architecture proposal prepared for review",
    actor: "Sample Analyzer",
    timestamp: "7h ago",
    kind: "BLUEPRINT",
  },
  {
    id: "ACT-4",
    projectId: "proj-events",
    projectName: "Event Management Portal",
    summary: "9-section project brief baseline prepared",
    actor: "Sample Reviewer",
    timestamp: "1d ago",
    kind: "BRIEF",
  },
];

export const INITIAL_NOTIFICATIONS: WorkspaceNotification[] = [
  {
    id: "NOTIF-1",
    title: "Requirements awaiting review",
    detail: "College Management System has 6 unreviewed requirements and 3 open questions.",
    projectId: "proj-college",
    timestamp: "2h ago",
    read: false,
    tone: "warning",
  },
  {
    id: "NOTIF-2",
    title: "Open clarifications pending",
    detail: "Hostel Management System has 3 draft questions ready for editing.",
    projectId: "proj-hostel",
    timestamp: "5h ago",
    read: false,
    tone: "info",
  },
  {
    id: "NOTIF-3",
    title: "Demo workspace active",
    detail:
      "All records shown are clearly labelled sample fixtures until backend persistence connects.",
    timestamp: "Now",
    read: true,
    tone: "info",
  },
];
