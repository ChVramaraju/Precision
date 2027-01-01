"""Strict Pydantic schemas for Stage 3.3-3.6 APIs (CRUD, privacy, files, AI, exports, collab)."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.domain.enums import ArchitectureKind, ProposalStatus, RequirementState


class StrictStage3Model(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)


# --- Stage 3.3: Edges, dependencies, blueprint links, analysis runs ---
EdgeType = Literal["CONTAINS", "DEPENDS_ON", "NAVIGATES_TO", "USES_FEATURE", "OWNED_BY_ROLE"]
DependencyType = Literal["BLOCKS", "DEPENDS_ON", "RELATES_TO", "CONFLICTS_WITH"]
BlueprintEntityType = Literal[
    "REQUIREMENT",
    "EVIDENCE_SPAN",
    "CLARIFICATION",
    "ARCHITECTURE_NODE",
    "DECISION",
    "DELIVERABLE",
    "VISUAL_SPEC",
]
BlueprintRelationship = Literal["INCLUDES", "DEPENDS_ON", "PROPOSED_IN", "APPROVED_BY"]


class ArchitectureEdgeCreateRequest(StrictStage3Model):
    from_node_id: str
    to_node_id: str
    edge_type: EdgeType


class RequirementDependencyCreateRequest(StrictStage3Model):
    from_requirement_id: str
    to_requirement_id: str
    dependency_type: DependencyType


class RequirementDependencyResponse(StrictStage3Model):
    id: str
    workspace_id: str
    project_id: str
    from_requirement_id: str
    to_requirement_id: str
    dependency_type: DependencyType
    created_at: datetime


class BlueprintLinkCreateRequest(StrictStage3Model):
    blueprint_version_id: str
    entity_type: BlueprintEntityType
    entity_id: str
    relationship: BlueprintRelationship


class BlueprintLinkResponse(StrictStage3Model):
    id: str
    workspace_id: str
    project_id: str
    blueprint_version_id: str
    entity_type: BlueprintEntityType
    entity_id: str
    relationship: BlueprintRelationship
    created_at: datetime


class AnalysisRunResponse(StrictStage3Model):
    id: str
    workspace_id: str
    project_id: str
    source_request_id: str
    provider: str
    model_name: str
    prompt_version: str
    schema_version: str
    status: Literal["QUEUED", "PROCESSING", "NEEDS_REVIEW", "COMPLETED", "FAILED"]
    validation_passed: bool | None = None
    validation_summary_json: dict[str, Any]
    duration_ms: int | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    created_by: str
    created_at: datetime


class ArchitectureNodeContentUpdateRequest(StrictStage3Model):
    name: str | None = Field(default=None, min_length=1, max_length=240)
    summary: str | None = None
    technical_rationale: str | None = None
    proposal_status: ProposalStatus | None = None
    related_requirement_ids: list[str] | None = None


class GapEditRequest(StrictStage3Model):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = None
    why_it_matters: str | None = None
    impact: str | None = None
    suggested_resolution: str | None = None
    resolved: bool | None = None


# --- Stage 3.4: Privacy requests & workspace invitations ---
PrivacyRequestType = Literal["EXPORT", "ACCOUNT_DELETION"]
PrivacyRequestStatus = Literal["PENDING", "COMPLETED", "CANCELLED", "BLOCKED_RETENTION"]


class PrivacyDeletionCreateRequest(StrictStage3Model):
    confirmation_phrase: str = Field(min_length=1, max_length=64)
    notes: str = Field(default="", max_length=500)


class PrivacyRequestResponse(StrictStage3Model):
    id: str
    user_id: str
    request_type: PrivacyRequestType
    status: PrivacyRequestStatus
    dependency_summary_json: dict[str, Any]
    export_payload_sha256: str | None = None
    notes: str
    requested_at: datetime
    resolved_at: datetime | None = None


class PrivacyExportPayloadResponse(StrictStage3Model):
    request: PrivacyRequestResponse
    export_data: dict[str, Any]


class WorkspaceInvitationCreateRequest(StrictStage3Model):
    email: str = Field(min_length=3, max_length=320)
    role: Literal["ADMIN", "EDITOR", "VIEWER"] = "VIEWER"
    expires_days: int = Field(default=7, ge=1, le=30)


class WorkspaceInvitationResponse(StrictStage3Model):
    id: str
    workspace_id: str
    email: str
    role: Literal["ADMIN", "EDITOR", "VIEWER"]
    status: Literal["PENDING", "ACCEPTED", "REVOKED", "EXPIRED"]
    expires_at: datetime
    created_at: datetime


# --- Stage 3.4 & 3.6: File extraction & collaboration comments ---
class SourceFileExtractionResponse(StrictStage3Model):
    id: str
    workspace_id: str
    project_id: str
    source_file_id: str
    extractor_provider: str
    extraction_status: Literal["PENDING", "COMPLETED", "NEEDS_REVIEW", "FAILED"]
    extracted_text: str
    page_provenance_json: list[dict[str, Any]]
    confidence_note: str
    error_message: str | None = None
    created_at: datetime


class SignedDownloadResponse(StrictStage3Model):
    file_id: str
    download_url: str
    expires_in_seconds: int
    provider: str


CommentEntityType = Literal[
    "PROJECT",
    "REQUIREMENT",
    "CLARIFICATION",
    "ARCHITECTURE_NODE",
    "DECISION",
    "BLUEPRINT",
    "BRIEF",
    "DELIVERABLE",
    "VISUAL_SPEC",
]


class ProjectCommentCreateRequest(StrictStage3Model):
    entity_type: CommentEntityType = "PROJECT"
    entity_id: str | None = None
    body: str = Field(min_length=1, max_length=4000)


class ProjectCommentUpdateRequest(StrictStage3Model):
    body: str | None = Field(default=None, min_length=1, max_length=4000)
    status: Literal["OPEN", "RESOLVED"] | None = None


class ProjectCommentResponse(StrictStage3Model):
    id: str
    workspace_id: str
    project_id: str
    entity_type: CommentEntityType
    entity_id: str | None = None
    author_user_id: str
    author_name: str
    body: str
    status: Literal["OPEN", "RESOLVED"]
    created_at: datetime
    updated_at: datetime


# --- Stage 3.5 & 3.6: AI Intelligence, Priya Assistant, Voice, RAG ---
class AiStatusResponse(StrictStage3Model):
    llm_configured: bool
    llm_provider: str
    llm_model: str
    ocr_engine_configured: bool
    pdf_docx_text_extraction_available: bool
    voice_configured: bool
    voice_provider: str
    embeddings_configured: bool
    retrieval_mode: Literal["lexical_tenant_safe", "pgvector_semantic"]
    smtp_configured: bool
    object_storage_provider: str


class AiAnalyzeRequest(StrictStage3Model):
    source_request_id: str | None = None


class AiDecisionImpactRequest(StrictStage3Model):
    decision_id: str


class AiExtractedRequirementCandidate(StrictStage3Model):
    external_key: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=240)
    description: str = ""
    state: RequirementState
    evidence_quote: str | None = None
    start_offset: int | None = None
    end_offset: int | None = None
    why_it_matters: str = ""
    impact: str = ""
    suggested_question: str = ""


class AiProposedNodeCandidate(StrictStage3Model):
    external_key: str = Field(min_length=1, max_length=64)
    kind: ArchitectureKind
    name: str = Field(min_length=1, max_length=240)
    summary: str = ""
    technical_rationale: str = ""
    related_requirement_ids: list[str] = Field(default_factory=list)


class AiOperationSummaryResponse(StrictStage3Model):
    analysis_run_id: str | None = None
    provider: str
    model: str
    prompt_version: str
    schema_version: str
    status: Literal["NEEDS_REVIEW", "COMPLETED", "FAILED"]
    persisted_count: int
    rejected_count: int
    preserved_manual_edits: int = 0
    notes: list[str] = Field(default_factory=list)


class RetrievalHitResponse(StrictStage3Model):
    source_type: str
    source_id: str
    title: str
    snippet: str
    score: float


class AssistantChatRequest(StrictStage3Model):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: str | None = None
    active_route: str | None = Field(default=None, max_length=200)


class AssistantChatResponse(StrictStage3Model):
    mode: Literal["live_llm", "context_grounded_fallback"]
    provider: str
    model: str
    reply: str
    citations: list[RetrievalHitResponse]
    disclaimer: str
    conversation_id: str | None = None
    user_message_id: str | None = None
    assistant_message_id: str | None = None


class AssistantConversationCreateRequest(StrictStage3Model):
    title: str = Field(default="Priya Conversation", min_length=1, max_length=160)


class AssistantConversationResponse(StrictStage3Model):
    id: str
    workspace_id: str
    project_id: str | None = None
    user_id: str
    title: str
    status: Literal["ACTIVE", "ARCHIVED"]
    created_at: datetime
    updated_at: datetime


class AssistantMessageResponse(StrictStage3Model):
    id: str
    conversation_id: str
    role: Literal["USER", "ASSISTANT"]
    content: str
    mode: Literal["user_input", "live_llm", "context_grounded_fallback", "system_notice"]
    provider: str | None = None
    model: str | None = None
    citations_json: list[dict[str, Any]] = Field(default_factory=list)
    created_at: datetime


class VoiceSynthesizeRequest(StrictStage3Model):
    text: str = Field(min_length=1, max_length=2500)
    voice_id: str | None = None
    language_code: str = "en-IN"
    user_message: str = ""
    consent_confirmed: bool = False


class IntegrationProviderStatusItem(StrictStage3Model):
    key: str
    label: str
    status: Literal["LIVE-VERIFIED", "CONFIGURED", "NOT_CONFIGURED", "BLOCKED", "ERROR"]
    detail: str
    required_env_vars: list[str] = Field(default_factory=list)


class IntegrationStatusDashboardResponse(StrictStage3Model):
    providers: list[IntegrationProviderStatusItem]


class ExportGenerateRequest(StrictStage3Model):
    export_format: Literal["MARKDOWN", "JSON", "PDF", "DOCX"]
