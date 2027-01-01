"""Authoritative Pydantic DTOs for Precision domain entities and Visual Spec v1."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import Field, field_validator, model_validator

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


class EvidenceSpanDTO(StrictModel):
    """Traceable source quotation using canonical UNICODE_CODEPOINT offsets."""

    offset_unit: Literal[OffsetUnit.UNICODE_CODEPOINT] = OffsetUnit.UNICODE_CODEPOINT
    start: int = Field(ge=0)
    end: int = Field(gt=0)
    quote: str = Field(min_length=1)

    @model_validator(mode="after")
    def validate_bounds(self) -> EvidenceSpanDTO:
        if self.end <= self.start:
            raise ValueError("Evidence span 'end' must be greater than 'start'.")
        return self


class RequirementDTO(StrictModel):
    """Requirement DTO strictly limited to CONFIRMED, UNCLEAR, or MISSING."""

    id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(max_length=4000)
    state: RequirementState
    evidence: EvidenceSpanDTO | None = None
    clarification_note: str | None = None
    suggested_question: str | None = None
    why_it_matters: str | None = None
    impact: str | None = None
    review_status: ReviewStatus = ReviewStatus.UNREVIEWED
    manually_edited: bool = False
    approved_by_decision_id: str | None = None

    @model_validator(mode="after")
    def validate_evidence_policy(self) -> RequirementDTO:
        if self.state == RequirementState.MISSING and self.evidence is not None:
            raise ValueError("MISSING requirements must not carry fabricated evidence.")
        return self


class GapOrConflictDTO(StrictModel):
    id: str = Field(min_length=1, max_length=64)
    kind: GapKind
    title: str = Field(min_length=1, max_length=240)
    description: str
    related_requirement_ids: list[str] = Field(default_factory=list)
    why_it_matters: str
    impact: str
    suggested_resolution: str
    resolved: bool = False
    provenance: Literal["AI_ADVISORY", "SAMPLE_ANALYSIS", "HUMAN_RECORDED"]


class ClarificationQuestionDTO(StrictModel):
    id: str = Field(min_length=1, max_length=64)
    question: str = Field(min_length=1, max_length=2000)
    related_id: str
    reason: str
    priority: Priority
    suggested_options: list[str] = Field(default_factory=list)
    status: QuestionStatus = QuestionStatus.DRAFT
    client_answer: str = ""
    answered_at: datetime | None = None
    answered_by: str | None = None
    origin: QuestionOrigin = QuestionOrigin.USER_CUSTOM


class ArchitectureProposalDTO(StrictModel):
    id: str = Field(min_length=1, max_length=64)
    kind: ArchitectureKind
    name: str = Field(min_length=1, max_length=240)
    summary: str
    rationale: str
    status: ProposalStatus = ProposalStatus.PROPOSED
    related_requirement_ids: list[str] = Field(default_factory=list)
    depends_on_ids: list[str] = Field(default_factory=list)


class DecisionRecordDTO(StrictModel):
    id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=240)
    description: str
    related_requirement_ids: list[str] = Field(default_factory=list)
    affected_modules: list[str] = Field(default_factory=list)
    dependencies: list[str] = Field(default_factory=list)
    advisory_impact: str = ""
    alternatives: list[str] = Field(default_factory=list)
    rationale: str = ""
    status: ProposalStatus
    actor: str = Field(min_length=1)
    actor_role: str = Field(min_length=1)
    updated_at: datetime


class DeliverableDTO(StrictModel):
    id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=240)
    description: str
    related_requirement_id: str
    priority: Priority
    completed: bool = False
    notes: str = ""
    approval_state: DeliverableApprovalState = DeliverableApprovalState.PROPOSED


class BriefSectionDTO(StrictModel):
    key: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=200)
    content: str = ""
    manually_edited: bool = False


class VersionSnapshotDTO(StrictModel):
    id: str = Field(min_length=1, max_length=64)
    version_number: int = Field(ge=1)
    schema_version: str = Field(default="precision-snapshot-v1")
    created_at: datetime
    actor: str = Field(min_length=1)
    summary: str
    read_only: bool = True
    restored_from_version_id: str | None = None

    @field_validator("read_only")
    @classmethod
    def enforce_read_only(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Historical version snapshots must remain read-only.")
        return value


class ProjectContractDTO(StrictModel):
    id: str = Field(min_length=1, max_length=64)
    workspace_id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=240)
    description: str = ""
    original_request: str = Field(min_length=1)
    owner_id: str = Field(min_length=1, max_length=64)
    status: ProjectLifecycleStatus = ProjectLifecycleStatus.DRAFT
    job_state: ProcessingJobState = ProcessingJobState.QUEUED
    created_at: datetime
    updated_at: datetime
    requirements: list[RequirementDTO] = Field(default_factory=list)
    gaps: list[GapOrConflictDTO] = Field(default_factory=list)
    clarifications: list[ClarificationQuestionDTO] = Field(default_factory=list)
    architecture: list[ArchitectureProposalDTO] = Field(default_factory=list)
    decisions: list[DecisionRecordDTO] = Field(default_factory=list)
    deliverables: list[DeliverableDTO] = Field(default_factory=list)
    brief_sections: list[BriefSectionDTO] = Field(default_factory=list)
    versions: list[VersionSnapshotDTO] = Field(default_factory=list)


class VisualSpecValidationRequest(StrictModel):
    """Raw JSON visual specification submitted for authoritative backend validation."""

    spec: dict[str, Any] = Field(
        ...,
        description="Candidate visual-spec-v1 JSON object (validated with strict two-pass rules).",
    )


class VisualSpecValidationResponse(StrictModel):
    """Deterministic validation result for visual-spec-v1 payloads."""

    valid: bool
    schema_version: str = "visual-spec-v1"
    errors: list[str] = Field(default_factory=list)
    node_count: int = Field(ge=0)
    byte_length: int = Field(ge=0)
    max_depth_seen: int = Field(ge=0)
    limits: dict[str, int]
