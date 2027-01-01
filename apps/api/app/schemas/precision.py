"""Authoritative Pydantic v2 DTOs for Precision core database-backed REST APIs."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import Field

from app.domain.auth_policy import WorkspaceRole
from app.domain.enums import (
    ArchitectureKind,
    DeliverableApprovalState,
    GapKind,
    OffsetUnit,
    Priority,
    ProcessingJobState,
    ProjectLifecycleStatus,
    ProposalStatus,
    QuestionOrigin,
    QuestionStatus,
    RequirementState,
    ReviewStatus,
)
from app.schemas.common import StrictModel

SourceKind = Literal["PASTED_TEXT", "DOCUMENT_UPLOAD", "API_IMPORT"]
StorageProvider = Literal["SUPABASE_STORAGE", "S3", "GCS", "LOCAL_PRIVATE"]
ScanStatus = Literal["PENDING", "CLEAN", "REJECTED"]
EvidenceVerificationStatus = Literal["VERIFIED", "PENDING", "INVALID"]
BriefStatus = Literal["DRAFT", "REVIEW", "APPROVED", "SUPERSEDED"]
DeliverableStatus = Literal["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "BLOCKED"]
ExportFormat = Literal["MARKDOWN", "JSON", "PDF", "DOCX"]
ExportStatus = Literal["PENDING", "READY", "FAILED", "EXPIRED"]
VersionEntityType = Literal["PROJECT", "REQUIREMENT", "BLUEPRINT", "BRIEF", "VISUAL_SPEC"]
ActivityCategory = Literal[
    "PROFILE",
    "WORKSPACE",
    "PROJECT",
    "SOURCE",
    "REQUIREMENT",
    "CLARIFICATION",
    "ARCHITECTURE",
    "PREVIEW",
    "DECISION",
    "BLUEPRINT",
    "BRIEF",
    "DELIVERABLE",
    "EXPORT",
    "VERSION",
]


# --- Workspaces ---
class WorkspaceCreateRequest(StrictModel):
    name: str = Field(min_length=1, max_length=160)
    slug: str = Field(min_length=2, max_length=120, pattern=r"^[a-z0-9][a-z0-9\-]*$")


class WorkspaceUpdateRequest(StrictModel):
    name: str = Field(min_length=1, max_length=160)


class WorkspaceResponse(StrictModel):
    id: str
    name: str
    slug: str
    created_by: str
    is_personal: bool
    role: WorkspaceRole
    created_at: datetime
    updated_at: datetime


class WorkspaceMemberResponse(StrictModel):
    id: str
    workspace_id: str
    user_id: str
    display_name: str
    email: str | None = None
    role: WorkspaceRole
    created_at: datetime


# --- Projects ---
class ProjectCreateRequest(StrictModel):
    name: str = Field(min_length=1, max_length=240)
    description: str = Field(default="", max_length=4000)
    original_request: str | None = Field(default=None, min_length=1, max_length=200_000)
    settings_json: dict[str, Any] = Field(default_factory=dict)


class ProjectUpdateRequest(StrictModel):
    name: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    lifecycle_status: ProjectLifecycleStatus | None = None
    settings_json: dict[str, Any] | None = None


class ProjectResponse(StrictModel):
    id: str
    workspace_id: str
    owner_id: str
    name: str
    description: str
    lifecycle_status: ProjectLifecycleStatus
    job_state: ProcessingJobState
    settings_json: dict[str, Any]
    current_blueprint_version_id: str | None = None
    current_version_number: int
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None = None


# --- Source intake ---
class SourceRequestCreateRequest(StrictModel):
    original_text: str = Field(min_length=1, max_length=200_000)
    source_kind: SourceKind = "PASTED_TEXT"
    metadata_json: dict[str, Any] = Field(default_factory=dict)


class SourceRequestResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    version_number: int
    original_text: str
    content_sha256: str
    source_kind: SourceKind
    metadata_json: dict[str, Any]
    created_by: str
    created_at: datetime


class SourceFileCreateRequest(StrictModel):
    source_request_id: str | None = None
    original_filename: str = Field(min_length=1, max_length=255)
    content_type: str = Field(min_length=3, max_length=128)
    byte_size: int = Field(gt=0, le=100 * 1024 * 1024)
    sha256_hash: str = Field(min_length=64, max_length=64, pattern=r"^[a-fA-F0-9]{64}$")
    storage_provider: StorageProvider
    storage_object_key: str = Field(min_length=1, max_length=512)


class SourceFileResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    source_request_id: str | None = None
    original_filename: str
    content_type: str
    byte_size: int
    sha256_hash: str
    storage_provider: StorageProvider
    storage_object_key: str
    scan_status: ScanStatus
    uploaded_by: str
    created_at: datetime


# --- Requirements & Evidence ---
class EvidenceSpanCreateRequest(StrictModel):
    source_request_id: str
    offset_unit: Literal[OffsetUnit.UNICODE_CODEPOINT] = OffsetUnit.UNICODE_CODEPOINT
    start_offset: int = Field(ge=0)
    end_offset: int = Field(gt=0)
    quote_text: str = Field(min_length=1)


class EvidenceSpanResponse(StrictModel):
    id: str
    requirement_id: str
    source_request_id: str
    offset_unit: OffsetUnit
    start_offset: int
    end_offset: int
    quote_text: str
    verification_status: EvidenceVerificationStatus
    created_at: datetime


class RequirementCreateRequest(StrictModel):
    external_key: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(default="", max_length=8000)
    state: RequirementState
    rationale: str | None = None
    why_it_matters: str | None = None
    impact: str | None = None
    clarification_note: str | None = None
    suggested_question: str | None = None
    approved_by_decision_id: str | None = None
    evidence: EvidenceSpanCreateRequest | None = None


class RequirementUpdateRequest(StrictModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=8000)
    state: RequirementState | None = None
    review_status: ReviewStatus | None = None
    rationale: str | None = None
    why_it_matters: str | None = None
    impact: str | None = None
    clarification_note: str | None = None
    suggested_question: str | None = None
    approved_by_decision_id: str | None = None
    manually_edited: bool = True


class RequirementResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    external_key: str
    title: str
    description: str
    state: RequirementState
    review_status: ReviewStatus
    manually_edited: bool
    rationale: str | None = None
    why_it_matters: str | None = None
    impact: str | None = None
    clarification_note: str | None = None
    suggested_question: str | None = None
    approved_by_decision_id: str | None = None
    version_number: int
    evidence_spans: list[EvidenceSpanResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


# --- Gaps & Clarifications ---
class GapCreateRequest(StrictModel):
    external_key: str = Field(min_length=1, max_length=64)
    kind: GapKind
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(min_length=1, max_length=8000)
    priority: Priority = Priority.MEDIUM
    why_it_matters: str = ""
    impact: str = ""
    suggested_resolution: str = ""
    related_requirement_ids: list[str] = Field(default_factory=list)
    provenance: Literal["AI_ADVISORY", "SAMPLE_ANALYSIS", "HUMAN_RECORDED"] = "HUMAN_RECORDED"


class GapUpdateRequest(StrictModel):
    resolved: bool


class GapResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    external_key: str
    kind: GapKind
    title: str
    description: str
    priority: Priority
    why_it_matters: str
    impact: str
    suggested_resolution: str
    related_requirement_ids: list[str]
    resolved: bool
    provenance: str
    created_at: datetime
    updated_at: datetime


class ClarificationCreateRequest(StrictModel):
    external_key: str = Field(min_length=1, max_length=64)
    gap_id: str | None = None
    requirement_id: str | None = None
    question_text: str = Field(min_length=1, max_length=4000)
    reason: str = ""
    priority: Priority = Priority.MEDIUM
    suggested_options_json: list[str] = Field(default_factory=list)
    origin: QuestionOrigin = QuestionOrigin.USER_CUSTOM


class ClarificationUpdateRequest(StrictModel):
    question_text: str | None = Field(default=None, min_length=1, max_length=4000)
    reason: str | None = Field(default=None, max_length=4000)
    priority: Priority | None = None
    status: QuestionStatus | None = None
    client_answer: str | None = None
    answer_actor: str | None = Field(default=None, max_length=160)
    answer_role: str | None = Field(default=None, max_length=64)
    approve: bool = False


class ClarificationResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    external_key: str
    gap_id: str | None = None
    requirement_id: str | None = None
    question_text: str
    reason: str
    priority: Priority
    suggested_options_json: list[str]
    status: QuestionStatus
    origin: QuestionOrigin
    client_answer: str
    answer_actor: str | None = None
    answer_role: str | None = None
    answered_at: datetime | None = None
    approved_by: str | None = None
    approved_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


# --- Architecture ---
class ArchitectureNodeCreateRequest(StrictModel):
    external_key: str = Field(min_length=1, max_length=64)
    parent_node_id: str | None = None
    kind: ArchitectureKind
    name: str = Field(min_length=1, max_length=240)
    summary: str = ""
    technical_rationale: str = ""
    proposal_status: ProposalStatus = ProposalStatus.PROPOSED
    related_requirement_ids: list[str] = Field(default_factory=list)
    component_metadata_json: dict[str, Any] = Field(default_factory=dict)


class ArchitectureNodeUpdateRequest(StrictModel):
    name: str | None = Field(default=None, min_length=1, max_length=240)
    summary: str | None = None
    technical_rationale: str | None = None
    proposal_status: ProposalStatus | None = None
    related_requirement_ids: list[str] | None = None
    component_metadata_json: dict[str, Any] | None = None


class ArchitectureNodeResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    external_key: str
    parent_node_id: str | None = None
    kind: ArchitectureKind
    name: str
    summary: str
    technical_rationale: str
    proposal_status: ProposalStatus
    proposal_version: int
    related_requirement_ids: list[str]
    component_metadata_json: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class ArchitectureEdgeResponse(StrictModel):
    """Typed directed relationship between two architecture nodes in a project."""

    id: str
    workspace_id: str
    project_id: str
    from_node_id: str
    to_node_id: str
    edge_type: Literal[
        "CONTAINS",
        "DEPENDS_ON",
        "NAVIGATES_TO",
        "USES_FEATURE",
        "OWNED_BY_ROLE",
    ]
    created_at: datetime


# --- Visual Preview Studio ---
class VisualPreviewCreateRequest(StrictModel):
    architecture_node_id: str | None = None
    title: str = Field(min_length=1, max_length=240)
    route_path: str = Field(min_length=1, max_length=240)
    spec_json: dict[str, Any]
    is_manually_edited: bool = False
    metadata_json: dict[str, Any] = Field(default_factory=dict)


class VisualPreviewResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    architecture_node_id: str | None = None
    title: str
    route_path: str
    schema_version: str
    version_number: int
    spec_json: dict[str, Any]
    validation_valid: bool
    validation_errors_json: list[str]
    node_count: int
    byte_length: int
    max_depth_seen: int
    is_manually_edited: bool
    metadata_json: dict[str, Any]
    created_at: datetime
    updated_at: datetime


# --- Decisions ---
class DecisionCreateRequest(StrictModel):
    external_key: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(min_length=1, max_length=8000)
    status: ProposalStatus
    options_json: list[str] = Field(default_factory=list)
    rationale: str = ""
    scope_impact: str = ""
    timeline_impact: str = ""
    cost_impact: str = ""
    dependency_impact: str = ""
    architecture_impact: str = ""
    affected_entities_json: dict[str, Any] = Field(default_factory=dict)
    actor_name: str = Field(min_length=1, max_length=160)
    actor_role: str = Field(min_length=1, max_length=64)


class DecisionUpdateRequest(StrictModel):
    status: ProposalStatus
    rationale: str | None = None
    scope_impact: str | None = None
    timeline_impact: str | None = None
    cost_impact: str | None = None
    dependency_impact: str | None = None
    architecture_impact: str | None = None
    actor_name: str | None = Field(default=None, min_length=1, max_length=160)
    actor_role: str | None = Field(default=None, min_length=1, max_length=64)


class DecisionResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    external_key: str
    title: str
    description: str
    status: ProposalStatus
    options_json: list[str]
    rationale: str
    scope_impact: str
    timeline_impact: str
    cost_impact: str
    dependency_impact: str
    architecture_impact: str
    affected_entities_json: dict[str, Any]
    actor_user_id: str | None = None
    actor_name: str
    actor_role: str
    decided_at: datetime
    created_at: datetime


# --- Blueprints & Versions ---
class BlueprintCreateRequest(StrictModel):
    change_summary: str = Field(min_length=1, max_length=500)
    change_reason: str = ""
    snapshot_json: dict[str, Any]
    actor_name: str = Field(min_length=1, max_length=160)


class VersionRestoreRequest(StrictModel):
    change_summary: str = Field(min_length=1, max_length=500)
    change_reason: str = ""
    actor_name: str = Field(min_length=1, max_length=160)


class BlueprintVersionResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    version_number: int
    parent_version_id: str | None = None
    restored_from_version_id: str | None = None
    schema_version: str
    snapshot_json: dict[str, Any]
    change_summary: str
    change_reason: str
    actor_user_id: str | None = None
    actor_name: str
    read_only: bool
    created_at: datetime


class EntityVersionResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    entity_type: VersionEntityType
    entity_id: str
    version_number: int
    parent_version_id: str | None = None
    restored_from_version_id: str | None = None
    snapshot_json: dict[str, Any]
    change_summary: str
    change_reason: str
    actor_user_id: str | None = None
    actor_name: str
    read_only: bool
    created_at: datetime


# --- Briefs ---
class BriefSectionUpdateRequest(StrictModel):
    section_title: str | None = Field(default=None, min_length=1, max_length=200)
    content_markdown: str
    approved_content_markdown: str | None = None
    manually_edited: bool = True


class BriefSectionResponse(StrictModel):
    id: str
    brief_id: str
    section_key: str
    section_title: str
    section_order: int
    content_markdown: str
    approved_content_markdown: str | None = None
    manually_edited: bool
    updated_at: datetime


class BriefCreateRequest(StrictModel):
    title: str = Field(min_length=1, max_length=240)
    blueprint_version_id: str | None = None


class BriefResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    blueprint_version_id: str | None = None
    title: str
    version_number: int
    status: BriefStatus
    read_only: bool
    sections: list[BriefSectionResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


# --- Deliverables & Exports ---
class DeliverableCreateRequest(StrictModel):
    external_key: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=240)
    description: str = ""
    approval_state: DeliverableApprovalState = DeliverableApprovalState.PROPOSED
    priority: Priority = Priority.MEDIUM
    related_requirement_id: str | None = None
    approved_by_decision_id: str | None = None
    depends_on_ids: list[str] = Field(default_factory=list)
    notes: str = ""


class DeliverableUpdateRequest(StrictModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = Field(default=None, max_length=4000)
    priority: Priority | None = None
    approval_state: DeliverableApprovalState | None = None
    status: DeliverableStatus | None = None
    completed: bool | None = None
    approved_by_decision_id: str | None = None
    notes: str | None = None


class DeliverableResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    external_key: str
    title: str
    description: str
    approval_state: DeliverableApprovalState
    priority: Priority
    status: DeliverableStatus
    completed: bool
    related_requirement_id: str | None = None
    approved_by_decision_id: str | None = None
    depends_on_ids: list[str]
    notes: str
    created_at: datetime
    updated_at: datetime


class ExportCreateRequest(StrictModel):
    blueprint_version_id: str | None = None
    brief_id: str | None = None
    export_format: ExportFormat
    storage_object_key: str | None = Field(default=None, max_length=512)
    content_sha256: str | None = Field(default=None, min_length=64, max_length=64)
    byte_size: int | None = Field(default=None, ge=0)
    sharing_metadata_json: dict[str, Any] = Field(default_factory=dict)


class ExportArtifactResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str
    blueprint_version_id: str | None = None
    brief_id: str | None = None
    export_format: ExportFormat
    storage_object_key: str | None = None
    content_sha256: str | None = None
    byte_size: int | None = None
    status: ExportStatus
    sharing_metadata_json: dict[str, Any]
    created_by: str
    created_at: datetime


# --- Activity ---
class ActivityEventResponse(StrictModel):
    id: str
    workspace_id: str
    project_id: str | None = None
    actor_user_id: str | None = None
    category: ActivityCategory
    action: str
    entity_type: str
    entity_id: str | None = None
    summary: str
    metadata_json: dict[str, Any]
    request_id: str | None = None
    occurred_at: datetime


class ProjectBundleResponse(StrictModel):
    """Single tenant-authorized aggregate payload for all Precision project workspace views."""

    project: ProjectResponse
    source_requests: list[SourceRequestResponse]
    source_files: list[SourceFileResponse]
    requirements: list[RequirementResponse]
    gaps: list[GapResponse]
    clarifications: list[ClarificationResponse]
    architecture_nodes: list[ArchitectureNodeResponse]
    architecture_edges: list[ArchitectureEdgeResponse] = Field(default_factory=list)
    visual_previews: list[VisualPreviewResponse]
    decisions: list[DecisionResponse]
    blueprint_versions: list[BlueprintVersionResponse]
    briefs: list[BriefResponse]
    deliverables: list[DeliverableResponse]
    exports: list[ExportArtifactResponse]
    versions: list[EntityVersionResponse]
    activities: list[ActivityEventResponse]


class VersionCompareResponse(StrictModel):
    """Read-only comparison of two immutable blueprint or entity versions."""

    left_version_id: str
    left_version_number: int
    right_version_id: str
    right_version_number: int
    changed_keys: list[str]
    left_snapshot: dict[str, Any]
    right_snapshot: dict[str, Any]
