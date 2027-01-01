import { create } from "zustand";
import { precisionApi, type ApiWorkspace } from "@/lib/api/precision-api";
import { mapApiProjectSummary } from "@/lib/api/precision-mapper";
import {
  invalidatePrecisionProjectQueries,
  invalidatePrecisionWorkspaceQueries,
} from "@/lib/api/precision-query";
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
  ExportRecordItem,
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
  dataMode: "demo" | "live";
  workspaces: ApiWorkspace[];
  activeWorkspaceId: string;
  briefIdsByProject: Record<string, string>;
  syncLoading: boolean;
  syncError: string | null;

  projects: WorkspaceProject[];
  activeProjectId: string;
  activities: ActivityEvent[];
  notifications: WorkspaceNotification[];
  priyaOpen: boolean;
  commandOpen: boolean;
  priyaMessages: PriyaMessage[];

  // Live backend hydration controls
  prepareLiveSession: () => void;
  setLiveWorkspaces: (workspaces: ApiWorkspace[]) => void;
  setActiveWorkspaceId: (workspaceId: string) => void;
  hydrateLiveProjects: (projects: WorkspaceProject[], activities: ActivityEvent[]) => void;
  upsertLiveProjectBundle: (project: WorkspaceProject, activeBriefId: string | null) => void;
  setSyncStatus: (loading: boolean, error: string | null) => void;
  resetToDemoMode: () => void;

  // Navigation & shell UI
  setActiveProjectId: (id: string) => void;
  setPriyaOpen: (open: boolean) => void;
  setCommandOpen: (open: boolean) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addPriyaMessage: (role: "assistant" | "user", content: string) => void;

  // Projects CRUD (live PostgreSQL when dataMode === "live", demo otherwise)
  createProject: (input: { name: string; description: string; originalRequest: string }) => string;
  createProjectLive: (input: {
    name: string;
    description: string;
    originalRequest: string;
  }) => Promise<string>;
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
    patch: Partial<
      Pick<ClarificationQuestion, "question" | "reason" | "priority" | "status" | "clientAnswer">
    >,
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

  // Deliverables & Exports
  toggleDeliverableComplete: (projectId: string, deliverableId: string) => void;
  approveProposedDeliverable: (
    projectId: string,
    deliverableId: string,
    approvedByDecisionId: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  recordExportArtifact: (projectId: string, artifact: ExportRecordItem) => void;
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
  dataMode: "demo",
  workspaces: [],
  activeWorkspaceId: "",
  briefIdsByProject: {},
  syncLoading: false,
  syncError: null,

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

  prepareLiveSession: () =>
    set((s) =>
      s.dataMode === "live"
        ? s
        : {
            dataMode: "live",
            projects: [],
            activeProjectId: "",
            activities: [],
            notifications: [],
            syncLoading: true,
            syncError: null,
          },
    ),
  setLiveWorkspaces: (workspaces) =>
    set((s) => ({
      dataMode: "live",
      workspaces,
      notifications: s.dataMode === "live" ? s.notifications : [],
      activeWorkspaceId: workspaces.some((w) => w.id === s.activeWorkspaceId)
        ? s.activeWorkspaceId
        : (workspaces[0]?.id ?? ""),
    })),
  setActiveWorkspaceId: (workspaceId) => set({ activeWorkspaceId: workspaceId }),
  hydrateLiveProjects: (projects, activities) =>
    set((s) => {
      const existingById = new Map(
        s.projects.filter((p) => !p.isDemoFixture).map((p) => [p.id, p]),
      );
      const merged = projects.map((p) => {
        const prev = existingById.get(p.id);
        const hasLoadedBundle =
          prev &&
          (prev.originalRequest ||
            prev.requirements.length > 0 ||
            prev.gaps.length > 0 ||
            prev.architecture.length > 0);
        return hasLoadedBundle
          ? {
              ...prev,
              name: p.name,
              description: p.description,
              status: p.status,
              updatedAt: p.updatedAt,
            }
          : p;
      });
      return {
        dataMode: "live",
        projects: merged,
        activities,
        activeProjectId: merged.some((p) => p.id === s.activeProjectId)
          ? s.activeProjectId
          : (merged[0]?.id ?? ""),
      };
    }),
  upsertLiveProjectBundle: (project, activeBriefId) =>
    set((s) => {
      const exists = s.projects.some((p) => p.id === project.id);
      return {
        dataMode: "live",
        projects: exists
          ? s.projects.map((p) => (p.id === project.id ? project : p))
          : [project, ...s.projects],
        activeProjectId: project.id,
        briefIdsByProject: activeBriefId
          ? { ...s.briefIdsByProject, [project.id]: activeBriefId }
          : s.briefIdsByProject,
      };
    }),
  setSyncStatus: (syncLoading, syncError) => set({ syncLoading, syncError }),
  resetToDemoMode: () =>
    set((s) =>
      s.dataMode === "demo"
        ? s
        : {
            dataMode: "demo",
            workspaces: [],
            activeWorkspaceId: "",
            briefIdsByProject: {},
            syncLoading: false,
            syncError: null,
            projects: INITIAL_SAMPLE_PROJECTS,
            activeProjectId: INITIAL_SAMPLE_PROJECTS[0]?.id ?? "",
            activities: INITIAL_ACTIVITY,
            notifications: INITIAL_NOTIFICATIONS,
          },
    ),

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

  createProjectLive: async ({ name, description, originalRequest }) => {
    let wsId = get().activeWorkspaceId || get().workspaces[0]?.id;
    if (!wsId) {
      const freshWorkspaces = await precisionApi.listWorkspaces();
      if (freshWorkspaces.length > 0) {
        get().setLiveWorkspaces(freshWorkspaces);
        wsId = freshWorkspaces[0]!.id;
      }
    }
    if (!wsId) {
      throw new Error("No workspace available yet. Refresh and try again.");
    }
    const created = await precisionApi.createProject(wsId, {
      name,
      description,
      original_request: originalRequest,
    });
    const summary = mapApiProjectSummary(created);
    set((s) => ({
      projects: [{ ...summary, originalRequest, sourceRequestCount: 1 }, ...s.projects],
      activeProjectId: created.id,
      syncError: null,
    }));
    invalidatePrecisionWorkspaceQueries();
    return created.id;
  },

  updateProjectDetails: (projectId, patch) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p,
      ),
    }));
    if (get().dataMode === "live") {
      void precisionApi
        .updateProject(projectId, {
          name: patch.name,
          description: patch.description,
          lifecycle_status: patch.status,
        })
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Project update failed." }),
        );
    }
  },

  duplicateProject: (projectId) => {
    if (get().dataMode === "live") {
      set({
        syncError:
          "Use the server-backed Duplicate action in My Projects to duplicate a live project.",
      });
      return null;
    }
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

  archiveProject: (projectId, archived) => {
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const nextStatus: ProjectLifecycleStatus = archived ? "ARCHIVED" : "IN_PROGRESS";
        return { ...p, status: nextStatus, updatedAt: new Date().toISOString() };
      }),
    }));
    if (get().dataMode === "live") {
      void precisionApi
        .updateProject(projectId, { lifecycle_status: archived ? "ARCHIVED" : "IN_PROGRESS" })
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Archive update failed." }),
        );
    }
  },

  deleteProject: (projectId) => {
    if (get().dataMode === "live") {
      // Never optimistically remove live projects before server confirms deletion.
      void precisionApi
        .deleteProject(projectId)
        .then(() => {
          set((s) => {
            const remaining = s.projects.filter((p) => p.id !== projectId);
            const nextActive =
              s.activeProjectId === projectId ? (remaining[0]?.id ?? "") : s.activeProjectId;
            return { projects: remaining, activeProjectId: nextActive, syncError: null };
          });
          invalidatePrecisionWorkspaceQueries();
        })
        .catch((err: unknown) =>
          set({
            syncError:
              err instanceof Error
                ? err.message
                : "Project could not be deleted. Archive it instead to preserve immutable history.",
          }),
        );
      return;
    }
    set((s) => {
      const remaining = s.projects.filter((p) => p.id !== projectId);
      const nextActive =
        s.activeProjectId === projectId ? (remaining[0]?.id ?? "") : s.activeProjectId;
      return { projects: remaining, activeProjectId: nextActive };
    });
  },

  updateRequirementReview: (projectId, reqId, reviewStatus) => {
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          requirements: p.requirements.map((r) => (r.id === reqId ? { ...r, reviewStatus } : r)),
        };
      }),
    }));
    if (get().dataMode === "live") {
      void precisionApi
        .updateRequirement(projectId, reqId, { review_status: reviewStatus })
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Requirement update failed." }),
        );
    }
  },

  editRequirement: (projectId, reqId, patch) => {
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
    });
    if (get().dataMode === "live") {
      void precisionApi
        .updateRequirement(projectId, reqId, {
          title: patch.title,
          description: patch.description,
          state: patch.state,
          review_status: "EDITED",
          manually_edited: true,
        })
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Requirement edit failed." }),
        );
    }
  },

  reanalyzeProject: (projectId) => {
    if (get().dataMode === "live") {
      set({
        syncError:
          "Use the Run AI Analysis button in live mode so results persist and preserve manual edits.",
      });
      return;
    }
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
    }));
  },

  toggleGapResolved: (projectId, gapId) => {
    const existing = get()
      .projects.find((p) => p.id === projectId)
      ?.gaps.find((g) => g.id === gapId);
    const nextResolved = existing ? !existing.resolved : true;
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              gaps: p.gaps.map((g) => (g.id === gapId ? { ...g, resolved: nextResolved } : g)),
            },
      ),
    }));
    if (get().dataMode === "live") {
      void precisionApi
        .updateGap(projectId, gapId, nextResolved)
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Gap update failed." }),
        );
    }
  },

  addCustomQuestion: (projectId, input) => {
    const tempId = `Q-${Date.now()}`;
    const extKey = `Q-${String((get().projects.find((p) => p.id === projectId)?.clarifications.length ?? 0) + 1).padStart(2, "0")}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const next: ClarificationQuestion = {
      id:
        get().dataMode === "live"
          ? tempId
          : `Q-${String((get().projects.find((p) => p.id === projectId)?.clarifications.length ?? 0) + 1).padStart(2, "0")}`,
      question: input.question.trim(),
      relatedId: input.relatedId || "CUSTOM",
      reason: input.reason.trim() || "Custom question added by reviewer.",
      priority: input.priority,
      suggestedOptions: [],
      status: "DRAFT",
      clientAnswer: "",
      origin: "USER_CUSTOM",
    };
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              updatedAt: new Date().toISOString(),
              clarifications: [next, ...p.clarifications],
            },
      ),
    }));
    if (get().dataMode === "live") {
      void precisionApi
        .createClarification(projectId, {
          external_key: extKey,
          question_text: next.question,
          reason: next.reason,
          priority: next.priority,
          origin: "USER_CUSTOM",
        })
        .then((saved) => {
          set((s) => ({
            syncError: null,
            projects: s.projects.map((p) =>
              p.id !== projectId
                ? p
                : {
                    ...p,
                    clarifications: p.clarifications.map((q) =>
                      q.id === tempId ? { ...q, id: saved.id } : q,
                    ),
                  },
            ),
          }));
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Create question failed." }),
        );
    }
  },

  updateQuestion: (projectId, questionId, patch) => {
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
    });
    if (get().dataMode === "live") {
      void precisionApi
        .updateClarification(projectId, questionId, {
          status:
            patch.status ??
            (patch.clientAnswer && patch.clientAnswer.trim().length > 0 ? "ANSWERED" : undefined),
          client_answer: patch.clientAnswer,
          answer_actor: patch.clientAnswer ? "Workspace Member" : undefined,
          answer_role: patch.clientAnswer ? "OWNER" : undefined,
        })
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Question update failed." }),
        );
    }
  },

  removeQuestion: (projectId, questionId) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId
          ? p
          : { ...p, clarifications: p.clarifications.filter((q) => q.id !== questionId) },
      ),
    }));
    if (get().dataMode === "live") {
      void precisionApi
        .deleteClarification(projectId, questionId)
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Delete question failed." }),
        );
    }
  },

  setArchitectureStatus: (projectId, archId, status) => {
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
    });
    if (get().dataMode === "live") {
      void precisionApi
        .updateArchitectureNode(projectId, archId, { proposal_status: status })
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Architecture update failed." }),
        );
    }
  },

  setDecisionStatus: (projectId, decisionId, status, rationale) => {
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
                  actor: "Workspace Member",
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
    });
    if (get().dataMode === "live") {
      void precisionApi
        .updateDecision(projectId, decisionId, { status, rationale })
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Decision update failed." }),
        );
    }
  },

  saveBriefSection: (projectId, key, content) => {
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
    });
    if (get().dataMode === "live") {
      const briefId = get().briefIdsByProject[projectId];
      if (briefId) {
        void precisionApi
          .upsertBriefSection(projectId, briefId, key, {
            content_markdown: content,
            manually_edited: true,
          })
          .then(() => {
            set({ syncError: null });
            invalidatePrecisionProjectQueries(projectId);
          })
          .catch((err: unknown) =>
            set({ syncError: err instanceof Error ? err.message : "Brief section save failed." }),
          );
      }
    }
  },

  regenerateBriefPreservingEdits: (projectId) => {
    if (get().dataMode === "live") {
      set({
        syncError:
          "Use the AI Regenerate (keep edits) button in Brief Builder to run live brief generation.",
      });
      return;
    }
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
    }));
  },

  restoreVersion: (projectId, versionId) => {
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== projectId) return p;
        const snap = p.versions.find((v) => v.id === versionId);
        if (!snap) return p;
        const restoredBrief =
          snap.briefSnapshot.length > 0
            ? snap.briefSnapshot.map((sec) => ({ ...sec }))
            : p.briefSections.map((sec) => ({ ...sec }));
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
    }));
    if (get().dataMode === "live") {
      void precisionApi
        .restoreBlueprintVersion(projectId, versionId, {
          change_summary: "Restored historical blueprint snapshot.",
          change_reason: "User-initiated append-only restore.",
          actor_name: "Workspace Member",
        })
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Version restore failed." }),
        );
    }
  },

  toggleDeliverableComplete: (projectId, deliverableId) => {
    const existing = get()
      .projects.find((p) => p.id === projectId)
      ?.deliverables.find((d) => d.id === deliverableId);
    const nextDone = existing ? !existing.completed : true;
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              deliverables: p.deliverables.map((d) =>
                d.id === deliverableId ? { ...d, completed: nextDone } : d,
              ),
            },
      ),
    }));
    if (get().dataMode === "live") {
      void precisionApi
        .updateDeliverable(projectId, deliverableId, { completed: nextDone })
        .then(() => {
          set({ syncError: null });
          invalidatePrecisionProjectQueries(projectId);
        })
        .catch((err: unknown) =>
          set({ syncError: err instanceof Error ? err.message : "Deliverable update failed." }),
        );
    }
  },

  approveProposedDeliverable: async (projectId, deliverableId, approvedByDecisionId) => {
    const decisionId = approvedByDecisionId.trim();
    if (!decisionId) {
      const msg = "Promoting a deliverable to APPROVED requires an authorizing decision record.";
      set({ syncError: msg });
      return { ok: false, error: msg };
    }
    if (get().dataMode === "live") {
      try {
        // Server must confirm decision-linked approval before mutating local state.
        const saved = await precisionApi.updateDeliverable(projectId, deliverableId, {
          approval_state: "APPROVED",
          approved_by_decision_id: decisionId,
        });
        set((s) => ({
          syncError: null,
          projects: s.projects.map((p) =>
            p.id !== projectId
              ? p
              : {
                  ...p,
                  deliverables: p.deliverables.map((d) =>
                    d.id === deliverableId
                      ? {
                          ...d,
                          approvalState: saved.approval_state,
                          approvedByDecisionId: saved.approved_by_decision_id ?? decisionId,
                        }
                      : d,
                  ),
                },
          ),
        }));
        invalidatePrecisionProjectQueries(projectId);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Deliverable approval update failed.";
        set({ syncError: msg });
        return { ok: false, error: msg };
      }
    }
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId
          ? p
          : {
              ...p,
              deliverables: p.deliverables.map((d) =>
                d.id === deliverableId
                  ? { ...d, approvalState: "APPROVED", approvedByDecisionId: decisionId }
                  : d,
              ),
            },
      ),
    }));
    return { ok: true };
  },

  recordExportArtifact: (projectId, artifact) =>
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id !== projectId ? p : { ...p, exports: [artifact, ...p.exports] },
      ),
    })),
}));
