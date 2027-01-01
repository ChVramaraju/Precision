import { describe, expect, it } from "vitest";
import { buildContextualPriyaReply } from "@/features/workspace/priya-panel";
import { validateVisualPageSpec } from "@/features/workspace/visual-spec-validator";
import { buildSampleProjectAnalysis } from "@/features/workspace/workspace-analyzer";
import { INITIAL_SAMPLE_PROJECTS } from "@/features/workspace/workspace-fixtures";
import { useWorkspaceStore } from "@/features/workspace/workspace-store";
import {
  findCodepointSpan,
  sliceByCodepoints,
  type VisualPageSpecV1,
} from "@/features/workspace/workspace-types";

describe("Precision workspace invariants, validator, and store workflows", () => {
  it("converts canonical UNICODE_CODEPOINT spans accurately around surrogate pairs", () => {
    const source = "🚀 Launch student attendance dashboard now";
    const span = findCodepointSpan(source, "student attendance");
    expect(span).not.toBeNull();
    expect(span?.offset_unit).toBe("UNICODE_CODEPOINT");
    // Rocket emoji is 1 Unicode codepoint (2 UTF-16 code units!)
    expect(sliceByCodepoints(source, span!.start, span!.end)).toBe("student attendance");
  });

  it("validates visual-spec-v1 with two-pass forward references and rejects invalid trees", () => {
    const validForwardRef: VisualPageSpecV1 = {
      id: "pg-1",
      schema_version: "visual-spec-v1",
      title: "Valid Forward Ref",
      route: "/valid",
      root: {
        id: "root",
        type: "page",
        children: [
          { id: "btn", type: "button", props: { label: "Jump" }, target_node_id: "later-card" },
          { id: "later-card", type: "card", props: { title: "Target" } },
        ],
      },
    };
    expect(validateVisualPageSpec(validForwardRef).valid).toBe(true);

    const nestedPage: VisualPageSpecV1 = {
      ...validForwardRef,
      root: { id: "r", type: "page", children: [{ id: "bad", type: "page" }] },
    };
    expect(validateVisualPageSpec(nestedPage).valid).toBe(false);

    const missingRef: VisualPageSpecV1 = {
      ...validForwardRef,
      root: {
        id: "r",
        type: "page",
        children: [{ id: "b", type: "button", target_node_id: "nope" }],
      },
    };
    expect(validateVisualPageSpec(missingRef).valid).toBe(false);
    expect(validateVisualPageSpec(missingRef).errors[0]).toContain("nope");

    const unknownType: VisualPageSpecV1 = {
      ...validForwardRef,
      root: { id: "r", type: "page", children: [{ id: "x", type: "arbitrary-script" }] },
    };
    expect(validateVisualPageSpec(unknownType).valid).toBe(false);

    const oversized: VisualPageSpecV1 = {
      ...validForwardRef,
      root: {
        id: "r",
        type: "page",
        children: [{ id: "big", type: "text", props: { text: "x".repeat(70_000) } }],
      },
    };
    expect(validateVisualPageSpec(oversized).valid).toBe(false);

    const legacyBodyAndForbidden: VisualPageSpecV1 = {
      ...validForwardRef,
      root: {
        id: "r",
        type: "page",
        children: [
          { id: "a1", type: "alert", props: { title: "Warn", body: "Legacy" } },
          { id: "c1", type: "card", props: { title: "Card", body: "Legacy" } },
          { id: "b1", type: "button", props: { label: "Go", onclick: "alert(1)" } },
          { id: "b2", type: "button", props: { label: "Link", href: "javascript:void(0)" } },
        ],
      },
    };
    const legacyCheck = validateVisualPageSpec(legacyBodyAndForbidden);
    expect(legacyCheck.valid).toBe(false);
    expect(legacyCheck.errors.join(" ")).toContain("body");
    expect(legacyCheck.errors.join(" ")).toContain("onclick");
    expect(legacyCheck.errors.join(" ")).toContain("href");

    const all24: VisualPageSpecV1 = {
      id: "all-24",
      schema_version: "visual-spec-v1",
      title: "All 24 Types",
      route: "/all",
      root: {
        id: "root",
        type: "page",
        props: { description: "Complete", layout: "single" },
        children: [
          { id: "n0", type: "section", props: { title: "Sec", tone: "subtle" } },
          { id: "n1", type: "header", props: { title: "Hdr", subtitle: "Sub" } },
          { id: "n2", type: "footer", props: { text: "Ftr" } },
          { id: "n3", type: "nav", props: { items: ["Home"] } },
          { id: "n4", type: "grid", props: { columns: 2 } },
          { id: "n5", type: "stack", props: { direction: "horizontal" } },
          { id: "n6", type: "card", props: { title: "Card", subtitle: "Sub" } },
          { id: "n7", type: "heading", props: { text: "Title", level: 2 } },
          { id: "n8", type: "text", props: { text: "Copy", muted: true } },
          { id: "n9", type: "badge", props: { text: "CONFIRMED" } },
          { id: "n10", type: "button", props: { label: "Next", href: "/next" } },
          { id: "n11", type: "input", props: { label: "Name", placeholder: "Ada" } },
          { id: "n12", type: "textarea", props: { label: "Notes", rows: 3 } },
          { id: "n13", type: "select", props: { label: "Role", options: ["Admin"] } },
          { id: "n14", type: "checkbox", props: { label: "Agree", checked: true } },
          { id: "n15", type: "table", props: { columns: ["A"], rows: ["1"] } },
          { id: "n16", type: "list", props: { items: ["One"] } },
          { id: "n17", type: "list-item", props: { text: "Row", meta: "Meta" } },
          { id: "n18", type: "tabs", props: { items: ["Tab 1"], active_index: 0 } },
          { id: "n19", type: "stat", props: { label: "Count", value: "3" } },
          { id: "n20", type: "divider", props: { label: "OR" } },
          { id: "n21", type: "alert", props: { title: "Alert", message: "Ok", tone: "info" } },
          { id: "n22", type: "avatar", props: { name: "Priya", initials: "PR" } },
        ],
      },
    };
    const allCheck = validateVisualPageSpec(all24);
    expect(allCheck.valid).toBe(true);
    expect(allCheck.nodeCount).toBe(24);

    for (const fixtureProject of INITIAL_SAMPLE_PROJECTS) {
      for (const page of fixtureProject.visualPages) {
        expect(validateVisualPageSpec(page).valid).toBe(true);
      }
    }
  });

  it("produces verified evidence spans and strictly 3 requirement states with no fake answers", () => {
    const src =
      "Build a college portal where students check attendance and parents receive updates.";
    const proj = buildSampleProjectAnalysis({
      id: "t-1",
      name: "Test Portal",
      description: "Test description",
      originalRequest: src,
      owner: "Tester",
    });
    expect(proj.originalRequest).toBe(src);
    for (const r of proj.requirements) {
      expect(["CONFIRMED", "UNCLEAR", "MISSING"]).toContain(r.state);
      if (r.evidence) {
        expect(sliceByCodepoints(src, r.evidence.start, r.evidence.end)).toBe(r.evidence.quote);
      }
    }
    expect(proj.clarifications.every((q) => q.clientAnswer === "")).toBe(true);
    expect(proj.briefSections.length).toBe(9);
  });

  it("preserves manual edits on re-analysis / regeneration and appends versions on restore", () => {
    const store = useWorkspaceStore.getState();
    const projectId = store.projects[0]!.id;
    const reqId = store.projects[0]!.requirements[0]!.id;

    store.editRequirement(projectId, reqId, {
      title: "Custom Human Title",
      description: "Preserved human description",
      state: "CONFIRMED",
    });
    store.reanalyzeProject(projectId);
    const reqAfter = useWorkspaceStore
      .getState()
      .projects.find((p) => p.id === projectId)!
      .requirements.find((r) => r.id === reqId)!;
    expect(reqAfter.title).toBe("Custom Human Title");

    store.saveBriefSection(projectId, "executive_summary", "Human-authored summary");
    const versionsBeforeRestore = useWorkspaceStore
      .getState()
      .projects.find((p) => p.id === projectId)!.versions.length;
    const oldestId = useWorkspaceStore
      .getState()
      .projects.find((p) => p.id === projectId)!
      .versions.at(-1)!.id;
    store.regenerateBriefPreservingEdits(projectId);
    expect(
      useWorkspaceStore
        .getState()
        .projects.find((p) => p.id === projectId)!
        .briefSections.find((s) => s.key === "executive_summary")!.content,
    ).toBe("Human-authored summary");

    store.restoreVersion(projectId, oldestId);
    const versionsAfterRestore = useWorkspaceStore
      .getState()
      .projects.find((p) => p.id === projectId)!.versions.length;
    expect(versionsAfterRestore).toBe(versionsBeforeRestore + 2);
  });

  it("formats structured multi-paragraph Priya replies using live project counts", () => {
    const project = useWorkspaceStore.getState().projects[0]!;
    const missingReply = buildContextualPriyaReply("What is missing?", project, "/workspace");
    expect(missingReply).toContain("MISSING");
    expect(missingReply).toContain("\n\n");
    expect(missingReply).toContain("1. Open **Requirements**");

    const summaryReply = buildContextualPriyaReply(
      "Give me a full project summary",
      project,
      "/workspace",
    );
    expect(summaryReply).toContain("CONFIRMED");
    expect(summaryReply).toContain("UNCLEAR");
    expect(summaryReply).toContain("live AI & voice backend pending");
  });
});
