import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import {
  mapApiActivity,
  mapApiProjectBundle,
  mapApiProjectSummary,
} from "@/lib/api/precision-mapper";
import type { ApiProjectBundle } from "@/lib/api/precision-api";
import {
  invalidatePrecisionProjectQueries,
  registerPrecisionQueryClient,
} from "@/lib/api/precision-query";
import { useWorkspaceStore } from "@/features/workspace/workspace-store";

describe("Precision API mappers & live store hydration", () => {
  const sampleBundle: ApiProjectBundle = {
    project: {
      id: "11111111-1111-4111-8111-111111111111",
      workspace_id: "22222222-2222-4222-8222-222222222222",
      owner_id: "33333333-3333-4333-8333-333333333333",
      name: "Hospital Booking Portal",
      description: "Live DB project",
      lifecycle_status: "DRAFT",
      job_state: "QUEUED",
      settings_json: {},
      current_blueprint_version_id: "44444444-4444-4444-8444-444444444444",
      current_version_number: 1,
      created_at: "2027-01-01T06:00:00Z",
      updated_at: "2027-01-01T06:00:00Z",
      archived_at: null,
    },
    source_requests: [
      {
        id: "55555555-5555-4555-8555-555555555555",
        workspace_id: "22222222-2222-4222-8222-222222222222",
        project_id: "11111111-1111-4111-8111-111111111111",
        version_number: 1,
        original_text: "Patients must book clinic appointments online.",
        content_sha256: "a".repeat(64),
        source_kind: "PASTED_TEXT",
        metadata_json: {},
        created_by: "33333333-3333-4333-8333-333333333333",
        created_at: "2027-01-01T06:00:00Z",
      },
    ],
    requirements: [
      {
        id: "66666666-6666-4666-8666-666666666666",
        workspace_id: "22222222-2222-4222-8222-222222222222",
        project_id: "11111111-1111-4111-8111-111111111111",
        external_key: "REQ-001",
        title: "Online appointment booking",
        description: "Confirmed requirement",
        state: "CONFIRMED",
        review_status: "UNREVIEWED",
        manually_edited: false,
        rationale: null,
        why_it_matters: null,
        impact: null,
        clarification_note: null,
        suggested_question: null,
        approved_by_decision_id: null,
        version_number: 1,
        evidence_spans: [
          {
            id: "77777777-7777-4777-8777-777777777777",
            requirement_id: "66666666-6666-4666-8666-666666666666",
            source_request_id: "55555555-5555-4555-8555-555555555555",
            offset_unit: "UNICODE_CODEPOINT",
            start_offset: 14,
            end_offset: 38,
            quote_text: "book clinic appointments",
            verification_status: "VERIFIED",
            created_at: "2027-01-01T06:00:00Z",
          },
        ],
        created_at: "2027-01-01T06:00:00Z",
        updated_at: "2027-01-01T06:00:00Z",
      },
    ],
    gaps: [],
    clarifications: [],
    architecture_nodes: [],
    visual_previews: [],
    decisions: [],
    blueprint_versions: [
      {
        id: "44444444-4444-4444-8444-444444444444",
        workspace_id: "22222222-2222-4222-8222-222222222222",
        project_id: "11111111-1111-4111-8111-111111111111",
        version_number: 1,
        parent_version_id: null,
        restored_from_version_id: null,
        schema_version: "precision-blueprint-v1",
        snapshot_json: { project_name: "Hospital Booking Portal" },
        change_summary: "Initial baseline",
        change_reason: "",
        actor_user_id: "33333333-3333-4333-8333-333333333333",
        actor_name: "Venkata Rama Raju",
        read_only: true,
        created_at: "2027-01-01T06:00:00Z",
      },
    ],
    briefs: [
      {
        id: "88888888-8888-4888-8888-888888888888",
        workspace_id: "22222222-2222-4222-8222-222222222222",
        project_id: "11111111-1111-4111-8111-111111111111",
        blueprint_version_id: null,
        title: "Hospital Booking Portal — Brief",
        version_number: 1,
        status: "DRAFT",
        read_only: false,
        sections: [],
        created_at: "2027-01-01T06:00:00Z",
        updated_at: "2027-01-01T06:00:00Z",
      },
    ],
    deliverables: [
      {
        id: "99999999-9999-4999-8999-999999999999",
        workspace_id: "22222222-2222-4222-8222-222222222222",
        project_id: "11111111-1111-4111-8111-111111111111",
        external_key: "DEL-1",
        title: "Booking flow",
        description: "Official item",
        approval_state: "APPROVED",
        priority: "HIGH",
        status: "NOT_STARTED",
        completed: false,
        related_requirement_id: null,
        approved_by_decision_id: null,
        depends_on_ids: [],
        notes: "",
        created_at: "2027-01-01T06:00:00Z",
        updated_at: "2027-01-01T06:00:00Z",
      },
    ],
    exports: [],
    versions: [],
    activities: [],
  };

  it("maps authoritative API bundle cleanly without demo flags", () => {
    const mapped = mapApiProjectBundle(sampleBundle, "Venkata Rama Raju");
    expect(mapped.isDemoFixture).toBe(false);
    expect(mapped.owner).toBe("Venkata Rama Raju");
    expect(mapped.originalRequest).toBe("Patients must book clinic appointments online.");
    expect(mapped.requirements[0]?.state).toBe("CONFIRMED");
    expect(mapped.requirements[0]?.evidence?.offset_unit).toBe("UNICODE_CODEPOINT");
    expect(mapped.briefSections).toHaveLength(9);
    expect(mapped.deliverables[0]?.approvalState).toBe("APPROVED");
    expect(mapped.versions[0]?.versionNumber).toBe(1);
  });

  it("switches workspace store cleanly between live and demo modes", () => {
    const store = useWorkspaceStore.getState();
    const summary = mapApiProjectSummary(sampleBundle.project, "Venkata Rama Raju");
    store.hydrateLiveProjects(
      [summary],
      [
        mapApiActivity(
          {
            id: "act-1",
            workspace_id: sampleBundle.project.workspace_id,
            project_id: sampleBundle.project.id,
            actor_user_id: sampleBundle.project.owner_id,
            category: "PROJECT",
            action: "PROJECT_CREATED",
            entity_type: "PROJECT",
            entity_id: sampleBundle.project.id,
            summary: "Created project.",
            occurred_at: "2027-01-01T06:00:00Z",
          },
          "Hospital Booking Portal",
        ),
      ],
    );
    expect(useWorkspaceStore.getState().dataMode).toBe("live");
    expect(useWorkspaceStore.getState().projects).toHaveLength(1);
    expect(useWorkspaceStore.getState().projects[0]?.isDemoFixture).toBe(false);

    useWorkspaceStore.getState().resetToDemoMode();
    expect(useWorkspaceStore.getState().dataMode).toBe("demo");
    expect(useWorkspaceStore.getState().projects[0]?.isDemoFixture).toBe(true);
  });

  it("maps architecture edges, decision affected entities, export history, source count, and avoids fake brief snapshots", () => {
    const richBundle: ApiProjectBundle = {
      ...sampleBundle,
      source_requests: [],
      architecture_nodes: [
        {
          id: "node-a",
          workspace_id: sampleBundle.project.workspace_id,
          project_id: sampleBundle.project.id,
          external_key: "PORTAL-1",
          parent_node_id: null,
          kind: "PORTAL",
          name: "Patient Portal",
          summary: "Booking UI",
          technical_rationale: "Self-service",
          proposal_status: "PROPOSED",
          proposal_version: 1,
          related_requirement_ids: ["66666666-6666-4666-8666-666666666666"],
          component_metadata_json: {},
          created_at: "2027-01-01T06:00:00Z",
          updated_at: "2027-01-01T06:00:00Z",
        },
        {
          id: "node-b",
          workspace_id: sampleBundle.project.workspace_id,
          project_id: sampleBundle.project.id,
          external_key: "MOD-AUTH",
          parent_node_id: null,
          kind: "MODULE",
          name: "Auth Module",
          summary: "OIDC session",
          technical_rationale: "Security",
          proposal_status: "ACCEPTED",
          proposal_version: 1,
          related_requirement_ids: [],
          component_metadata_json: {},
          created_at: "2027-01-01T06:00:00Z",
          updated_at: "2027-01-01T06:00:00Z",
        },
      ],
      architecture_edges: [
        {
          id: "edge-1",
          workspace_id: sampleBundle.project.workspace_id,
          project_id: sampleBundle.project.id,
          from_node_id: "node-a",
          to_node_id: "node-b",
          edge_type: "DEPENDS_ON",
          created_at: "2027-01-01T06:00:00Z",
        },
      ],
      decisions: [
        {
          id: "dec-1",
          workspace_id: sampleBundle.project.workspace_id,
          project_id: sampleBundle.project.id,
          external_key: "DEC-1",
          title: "Approve portal scope",
          description: "Approve patient booking portal",
          status: "ACCEPTED",
          options_json: ["Web only", "Web + Mobile"],
          rationale: "Confirmed by owner",
          scope_impact: "Adds portal",
          timeline_impact: "TBD",
          cost_impact: "TBD",
          dependency_impact: "Requires Auth",
          architecture_impact: "New portal",
          affected_entities_json: {
            affected_modules: ["Patient Portal"],
            related_requirement_ids: ["REQ-001"],
            dependencies: ["MOD-AUTH"],
          },
          actor_user_id: sampleBundle.project.owner_id,
          actor_name: "Venkata Rama Raju",
          actor_role: "OWNER",
          decided_at: "2027-01-01T06:10:00Z",
          created_at: "2027-01-01T06:10:00Z",
        },
      ],
      deliverables: [
        {
          ...sampleBundle.deliverables[0]!,
          approval_state: "APPROVED",
          approved_by_decision_id: "dec-1",
        },
      ],
      exports: [
        {
          id: "exp-1",
          workspace_id: sampleBundle.project.workspace_id,
          project_id: sampleBundle.project.id,
          export_format: "MARKDOWN",
          status: "READY",
          byte_size: 2048,
          created_at: "2027-01-01T06:20:00Z",
        },
      ],
    };

    const mapped = mapApiProjectBundle(richBundle, "Venkata Rama Raju");
    expect(mapped.sourceRequestCount).toBe(0);
    expect(mapped.architecture[0]?.dependsOnIds).toEqual(["DEPENDS_ON:MOD-AUTH"]);
    expect(mapped.decisions[0]?.affectedModules).toEqual(["Patient Portal"]);
    expect(mapped.decisions[0]?.relatedRequirementIds).toEqual(["REQ-001"]);
    expect(mapped.decisions[0]?.dependencies).toEqual(["MOD-AUTH"]);
    expect(mapped.deliverables[0]?.approvedByDecisionId).toBe("dec-1");
    expect(mapped.exports).toHaveLength(1);
    expect(mapped.exports[0]?.byteSize).toBe(2048);
    expect(mapped.versions[0]?.briefSnapshot).toEqual([]);
    expect(mapped.versions[0]?.snapshotJson).toEqual({ project_name: "Hospital Booking Portal" });
  });

  it("requires authorizing decision ID on deliverable approval and invalidates project queries", async () => {
    const store = useWorkspaceStore.getState();
    const res = await store.approveProposedDeliverable("proj-1", "del-1", "");
    expect(res.ok).toBe(false);
    expect(res.error).toContain("decision");

    const qc = new QueryClient();
    const spy = vi.spyOn(qc, "invalidateQueries");
    registerPrecisionQueryClient(qc);
    invalidatePrecisionProjectQueries("proj-1");
    expect(spy).toHaveBeenCalledTimes(3);
    registerPrecisionQueryClient(null);
  });
});
