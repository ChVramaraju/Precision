import { create } from "zustand";
import type { ProposalStatus, RequirementState } from "@/types/status";
import { buildSampleProjectAnalysis } from "./workspace-analyzer";
import {
  INITIAL_ACTIVITY,
  INITIAL_NOTIFICATIONS,
  INITIAL_SAMPLE_PROJECTS,
} from "./workspace-fixtures";
import type {
  ActivityEvent,
  BriefSectionKey,
  ClarificationQuestion,
  ProjectLifecycleStatus,
  QuestionStatus,
  ReviewStatus,
  VersionSnapshot,
  WorkspaceNotification,
  WorkspaceProject,
} from "./workspace-types";

export interface PriyaMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  timestamp: string;
}

interface WorkspaceState {
  projects: WorkspaceProject[];
  activeProjectId: string;
  activities: ActivityEvent[];
  notifications: WorkspaceNotification[];
  priyaOpen: boolean;
  commandOpen: boolean;
  priyaMessages: PriyaMessage[];

  // Navigation & shell UI
  setActiveProjectId: (id: string) => void;
  setPriyaOpen: (open: boolean) => void;
  setCommandOpen: (open: boolean) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addPriyaMessage: (role: "assistant" | "user", content: string) => void;

  // Projects CRUD (in-memory demo session; backend persistence pending)
  createProject: (input: { name: string; description: string; originalRequest: string }) => string;
  updateProjectDetails: (
    projectId: string,
    patch: Partial<Pick<WorkspaceProject, "name" | "description" | "status">>,
  ) => void;
  duplicateProject: (projectId: string) => string | null;
  archiveProject: (projectId: string, archived: boolean) => void;
  deleteProject: (projectId: string) => void;

  // Requirements & human review (preserves manual edits during re-analysis)
  updateRequirementReview: (projectId: string, reqId: string, reviewStatus: ReviewStatus) => void;
  editRequirement: (
    projectId: string,
    reqId: string,
    patch: { title: string; description: string; state: RequirementState },
  ) => void;
  reanalyzeProject: (projectId: string) => void;
  toggleGapResolved: (projectId: string, gapId: string) => void;

  // Clarifications
  addCustomQuestion: (
    projectId: string,
    input: {
      question: string;
      relatedId: string;
      reason: string;
      priority: "HIGH" | "MEDIUM" | "LOW";
    },
  ) => void;
  updateQuestion: (
    projectId: string,
    questionId: string,
    patch: Partial<Pick<ClarificationQuestion, "question" | "status" | "clientAnswer">>,
  ) => void;
  removeQuestion: (projectId: string, questionId: string) => void;

  // Architecture & Decisions
  setArchitectureStatus: (projectId: string, archId: string, status: ProposalStatus) => void;
  setDecisionStatus: (
    projectId: string,
    decisionId: string,
    status: ProposalStatus,
    rationale?: string,
  ) => void;

  // Brief Builder & Versioning (non-destructive history!)
  saveBriefSection: (projectId: string, key: BriefSectionKey, content: string) => void;
  regenerateBriefPreservingEdits: (projectId: string) => void;
  restoreVersion: (projectId: string, versionId: string) => void;

  // Deliverables
  toggleDeliverableComplete: (projectId: string, deliverableId: string) => void;
  approveProposedDeliverable: (projectId: string, deliverableId: string) => void;
}

const makeAct = (
  projectId: string,
  projectName: string,
  summary: string,
  kind: ActivityEvent["kind"],
): ActivityEvent => ({
  id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  projectId,
  projectName,
  summary,
  actor: "Demo Reviewer",
  timestamp: "Just now",
  kind,
});

function appendVersion(
  project: WorkspaceProject,
  area: VersionSnapshot["area"],
  summary: string,
): VersionSnapshot[] {
  const nextNum = project.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
  return [
    {
      id: `VER-${nextNum}`,
      versionNumber: nextNum,
      area,
      summary,
      author: "Demo Reviewer",
      createdAt: new Date().toISOString(),
      briefSnapshot: project.briefSections.map((s) => ({ ...s })),
    },
    ...project.versions,
  ];
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  projects: INITIAL_SAMPLE_PROJECTS,
  activeProjectId: INITIAL_SAMPLE_PROJECTS[0]?.id ?? "",
  activities: INITIAL_ACTIVITY,
  notifications: INITIAL_NOTIFICATIONS,
  priyaOpen: true,
  commandOpen: false,
  priyaMessages: [
    {
      id: "priya-welcome",
      role: "assistant",
      content: [
        "Hi — I'm **Priya**, your Precision assistant.",
        "I can walk you through the active project using your live workspace records:",
        "- **Confirmed & Missing:** Inspect verified `UNICODE_CODEPOINT` evidence and open gaps.",
        "- **Clarifications:** Review draft questions before recording client answers.",
        "- **Architecture & Brief:** Compare proposals separately from approved scope.",
        'Try asking **"What is missing?"** or **"Give me a full project summary."** (Interactive demo — live AI & voice backend pending.)',
      ].join("\n\n"),
      timestamp: "Now",
    },
  ],

  setActiveProjectId: (id) => set({ activeProjectId: id }),
  setPriyaOpen: (open) => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("precision.priya.open", String(open));
      }
    } catch {
      // Storage blocked; keep in-memory state.
    }
    set({ priyaOpen: open });
  },
  setCommandOpen: (open) => set({ commandOpen: open }),
  markNotificationRead: (id) =>
    set((s) => ({
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    })),
  markAllNotificationsRead: () =>
    set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
  addPriyaMessage: (role, content) =>
    set((s) => ({
      priyaMessages: [
        ...s.priyaMessages,
        {
          id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          role,
          content,
          timestamp: "Just now",
        },
      ],
    })),

  createProject: ({ name, description, originalRequest }) => {
    const id = `proj-${Date.now()}`;
    const project = buildSampleProjectAnalysis({
      id,
      name,
      description,
      originalRequest,
      owner: "Demo Reviewer",
    });
    set((s) => ({
      projects: [project, ...s.projects],
      activeProjectId: id,
      activities: [
        makeAct(id, name, "Project created & sample analysis prepared", "PROJECT"),
        ...s.activities,
      ].slice(0, 12),
      notifications: [
        {
          id: `NOTIF-${Date.now()}`,
          title: "Sample analysis ready for review",
          detail: `${name} created with ${project.requirements.length} classified requirements.`,
          projectId: id,
          timestamp: "Just now",
          read: false,
          tone: "success",
        },
        ...s.notifications,
      ],
    }));
    return id;
  },

  updateProjectDetails: (projectId, patch) =>
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p,
      ),
    })),

  duplicateProject: (projectId) => {
    const target = get().projects.find((p) => p.id === projectId);
    if (!target) return null;
    const newId = `proj-${Date.now()}`;
    const copy: WorkspaceProject = {
      ...structuredClone(target),
      id: newId,
      name: `${target.name} (Copy)`,
      status: "DRAFT",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    set((s) => ({
      projects: [copy, ...s.projects],
      activities: [
        makeAct(newId, copy.name, "Project duplicated", "PROJECT"),
        ...s.activities,
      ].slice(0, 12),
    }));
    return newId;
  },

  archiveProject: (projectId, archived) =>
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const nextStatus: ProjectLifecycleStatus = archived ? "ARCHIVED" : "IN_PROGRESS";
        return { ...p, status: nextStatus, updatedAt: new Date().toISOString() };
      }),
    })),

  deleteProject: (projectId) =>
    set((s) => {
      const remaining = s.projects.filter((p) => p.id !== projectId);
      const nextActive =
        s.activeProjectId === projectId ? (remaining[0]?.id ?? "") : s.activeProjectId;
      return { projects: remaining, activeProjectId: nextActive };
    }),

  updateRequirementReview: (projectId, reqId, reviewStatus) =>
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          requirements: p.requirements.map((r) => (r.id === reqId ? { ...r, reviewStatus } : r)),
        };
      }),
    })),

  editRequirement: (projectId, reqId, patch) =>
    set((s) => {
      const target = s.projects.find((p) => p.id === projectId);
      return {
        projects: s.projects.map((p) => {
          if (p.id !== projectId) return p;
          const updated: WorkspaceProject = {
            ...p,
            updatedAt: new Date().toISOString(),
            requirements: p.requirements.map((r) =>
              r.id === reqId ? { ...r, ...patch, reviewStatus: "EDITED", manuallyEdited: true } : r,
            ),
          };
          return {
            ...updated,
            versions: appendVersion(
              updated,
              "REQUIREMENTS",
              `Manually edited ${reqId} (${patch.state}).`,
            ),
          };
        }),
        activities: target
          ? [
              makeAct(projectId, target.name, `Requirement ${reqId} edited`, "REQUIREMENTS"),
              ...s.activities,
            ].slice(0, 12)
          : s.activities,
      };
    }),

  reanalyzeProject: (projectId) =>
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const fresh = buildSampleProjectAnalysis({
          id: p.id,
          name: p.name,
          description: p.description,
          originalRequest: p.originalRequest,
          owner: p.owner,
        });
        // Preserve ALL human-edited requirements verbatim!
        const preservedById = new Map(
          p.requirements.filter((r) => r.manuallyEdited).map((r) => [r.id, r]),
        );
        const mergedReqs = fresh.requirements.map((r) => preservedById.get(r.id) ?? r);
        for (const [id, manualReq] of preservedById) {
          if (!mergedReqs.some((r) => r.id === id)) mergedReqs.push(manualReq);
        }
        return {
          ...p,
          requirements: mergedReqs,
          updatedAt: new Date().toISOString(),
          jobState: "NEEDS_REVIEW",
          versions: appendVersion(
            p,
            "REQUIREMENTS",
            "Re-ran sample analysis while preserving manually edited requirements.",
          ),
        };
      }),
    })),

  toggleGapResolved: (projectId, gapId) =>
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              gaps: p.gaps.map((g) => (g.id === gapId ? { ...g, resolved: !g.resolved } : g)),
            },
      ),
    })),

  addCustomQuestion: (projectId, input) =>
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const next: ClarificationQuestion = {
          id: `Q-${String(p.clarifications.length + 1).padStart(2, "0")}`,
          question: input.question.trim(),
          relatedId: input.relatedId || "CUSTOM",
          reason: input.reason.trim() || "Custom question added by reviewer.",
          priority: input.priority,
          suggestedOptions: [],
          status: "DRAFT",
          clientAnswer: "",
          origin: "USER_CUSTOM",
        };
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          clarifications: [next, ...p.clarifications],
        };
      }),
    })),

  updateQuestion: (projectId, questionId, patch) =>
    set((s) => {
      const target = s.projects.find((p) => p.id === projectId);
      return {
        projects: s.projects.map((p) => {
          if (p.id !== projectId) return p;
          return {
            ...p,
            updatedAt: new Date().toISOString(),
            clarifications: p.clarifications.map((q) => {
              if (q.id !== questionId) return q;
              const nextStatus: QuestionStatus =
                patch.status ??
                (patch.clientAnswer && patch.clientAnswer.trim().length > 0
                  ? "ANSWERED"
                  : q.status);
              return {
                ...q,
                ...patch,
                status: nextStatus,
                answeredAt:
                  patch.clientAnswer && patch.clientAnswer.trim().length > 0
                    ? new Date().toISOString()
                    : q.answeredAt,
              };
            }),
          };
        }),
        activities:
          target && patch.clientAnswer
            ? [
                makeAct(
                  projectId,
                  target.name,
                  `Recorded response for ${questionId}`,
                  "CLARIFICATION",
                ),
                ...s.activities,
              ].slice(0, 12)
            : s.activities,
      };
    }),

  removeQuestion: (projectId, questionId) =>
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId
          ? p
          : { ...p, clarifications: p.clarifications.filter((q) => q.id !== questionId) },
      ),
    })),

  setArchitectureStatus: (projectId, archId, status) =>
    set((s) => {
      const target = s.projects.find((p) => p.id === projectId);
      return {
        projects: s.projects.map((p) => {
          if (p.id !== projectId) return p;
          const nextArch = p.architecture.map((a) => (a.id === archId ? { ...a, status } : a));
          const updated = { ...p, architecture: nextArch, updatedAt: new Date().toISOString() };
          return {
            ...updated,
            versions: appendVersion(updated, "ARCHITECTURE", `${archId} marked ${status}.`),
          };
        }),
        activities: target
          ? [
              makeAct(projectId, target.name, `Architecture ${archId} -> ${status}`, "BLUEPRINT"),
              ...s.activities,
            ].slice(0, 12)
          : s.activities,
      };
    }),

  setDecisionStatus: (projectId, decisionId, status, rationale) =>
    set((s) => {
      const target = s.projects.find((p) => p.id === projectId);
      return {
        projects: s.projects.map((p) => {
          if (p.id !== projectId) return p;
          const nextDecisions = p.decisions.map((d) =>
            d.id === decisionId
              ? {
                  ...d,
                  status,
                  rationale: rationale ?? d.rationale,
                  actor: "Demo Reviewer",
                  updatedAt: new Date().toISOString(),
                }
              : d,
          );
          const updated = { ...p, decisions: nextDecisions, updatedAt: new Date().toISOString() };
          return {
            ...updated,
            versions: appendVersion(
              updated,
              "DECISIONS",
              `Decision ${decisionId} marked ${status}.`,
            ),
          };
        }),
        activities: target
          ? [
              makeAct(projectId, target.name, `Decision ${decisionId} -> ${status}`, "DECISION"),
              ...s.activities,
            ].slice(0, 12)
          : s.activities,
      };
    }),

  saveBriefSection: (projectId, key, content) =>
    set((s) => {
      const target = s.projects.find((p) => p.id === projectId);
      return {
        projects: s.projects.map((p) => {
          if (p.id !== projectId) return p;
          const nextSections = p.briefSections.map((sec) =>
            sec.key === key
              ? {
                  ...sec,
                  content,
                  source: "HUMAN_EDITED" as const,
                  manuallyEdited: true,
                  updatedAt: new Date().toISOString(),
                }
              : sec,
          );
          const updated = {
            ...p,
            briefSections: nextSections,
            updatedAt: new Date().toISOString(),
          };
          return {
            ...updated,
            versions: appendVersion(updated, "BRIEF", `Saved manual edit to section "${key}".`),
          };
        }),
        activities: target
          ? [
              makeAct(projectId, target.name, `Brief section saved (${key})`, "BRIEF"),
              ...s.activities,
            ].slice(0, 12)
          : s.activities,
      };
    }),

  regenerateBriefPreservingEdits: (projectId) =>
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const fresh = buildSampleProjectAnalysis({
          id: p.id,
          name: p.name,
          description: p.description,
          originalRequest: p.originalRequest,
          owner: p.owner,
        });
        const merged = p.briefSections.map((sec) => {
          if (sec.manuallyEdited) return sec;
          const candidate = fresh.briefSections.find((f) => f.key === sec.key);
          return candidate ?? sec;
        });
        const updated = { ...p, briefSections: merged, updatedAt: new Date().toISOString() };
        return {
          ...updated,
          versions: appendVersion(
            updated,
            "BRIEF",
            "Regenerated non-edited brief sections (manual edits preserved).",
          ),
        };
      }),
    })),

  restoreVersion: (projectId, versionId) =>
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const snap = p.versions.find((v) => v.id === versionId);
        if (!snap) return p;
        const restoredBrief = snap.briefSnapshot.map((sec) => ({ ...sec }));
        const updated = {
          ...p,
          briefSections: restoredBrief,
          updatedAt: new Date().toISOString(),
        };
        // Non-destructive invariant: restoring ALWAYS appends a NEW version!
        return {
          ...updated,
          versions: appendVersion(
            updated,
            "BRIEF",
            `Restored snapshot from v${snap.versionNumber} as a new version.`,
          ),
        };
      }),
    })),

  toggleDeliverableComplete: (projectId, deliverableId) =>
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              deliverables: p.deliverables.map((d) =>
                d.id === deliverableId ? { ...d, completed: !d.completed } : d,
              ),
            },
      ),
    })),

  approveProposedDeliverable: (projectId, deliverableId) =>
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              deliverables: p.deliverables.map((d) =>
                d.id === deliverableId ? { ...d, approvalState: "APPROVED" } : d,
              ),
            },
      ),
    })),
}));
