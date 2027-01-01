"""Normalized SQLAlchemy 2.x ORM models for all Precision core product domains.

Preserves every Precision product invariant at the database boundary:
- Exact requirement states: CONFIRMED, UNCLEAR, MISSING.
- Canonical evidence span offset unit: UNICODE_CODEPOINT.
- Verbatim immutable source requests (original_text + SHA-256).
- Proposal lifecycle separate from confirmed scope: PROPOSED, ACCEPTED, EDITED, REJECTED.
- Visual Preview Studio stores schema-validated visual-spec-v1 JSON only (never JSX/HTML/JS).
- Official deliverables (APPROVED) strictly separated from AI proposals (PROPOSED).
- Historical Blueprint/Brief/Entity versions are immutable read-only records; restore appends.
- Every tenant-scoped row carries workspace_id for direct RLS enforcement.
- Uploaded file and export storage keys forbid local filesystem paths or traversal.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class WorkspaceInvitation(Base):
    """Invitation record for workspace collaboration (stores SHA-256 token hash only)."""

    __tablename__ = "workspace_invitations"
    __table_args__ = (
        CheckConstraint(
            "role IN ('ADMIN', 'EDITOR', 'VIEWER')",
            name="valid_invite_role",
        ),
        CheckConstraint(
            "status IN ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED')",
            name="valid_invite_status",
        ),
        CheckConstraint("char_length(token_hash) = 64", name="token_hash_sha256_len"),
        Index("ix_workspace_invitations_workspace_status", "workspace_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    email: Mapped[str] = mapped_column(String(320), nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="PENDING", server_default=text("'PENDING'")
    )
    invited_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    accepted_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class Project(Base):
    """Top-level discovery project owned within a Precision workspace."""

    __tablename__ = "projects"
    __table_args__ = (
        CheckConstraint("char_length(name) BETWEEN 1 AND 240", name="name_len"),
        CheckConstraint(
            "lifecycle_status IN ('DRAFT','ANALYSING','NEEDS_REVIEW',"
            "'CLARIFICATION_PENDING','IN_PROGRESS','READY','ARCHIVED')",
            name="valid_lifecycle_status",
        ),
        CheckConstraint(
            "job_state IN ('QUEUED','PROCESSING','NEEDS_REVIEW','COMPLETED','FAILED')",
            name="valid_job_state",
        ),
        CheckConstraint("current_version_number >= 1", name="version_positive"),
        Index("ix_projects_workspace_updated", "workspace_id", "updated_at"),
        Index("ix_projects_owner_id", "owner_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    lifecycle_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="DRAFT", server_default=text("'DRAFT'")
    )
    job_state: Mapped[str] = mapped_column(
        String(24), nullable=False, default="QUEUED", server_default=text("'QUEUED'")
    )
    settings_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    current_blueprint_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(
            "blueprint_versions.id",
            ondelete="SET NULL",
            use_alter=True,
            name="fk_projects_current_blueprint_version_id",
        ),
        nullable=True,
    )
    current_version_number: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default=text("1")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SourceRequest(Base):
    """Immutable verbatim client request version (original_text preserved byte-for-byte)."""

    __tablename__ = "source_requests"
    __table_args__ = (
        UniqueConstraint("project_id", "version_number", name="project_source_version"),
        CheckConstraint("version_number >= 1", name="version_positive"),
        CheckConstraint("char_length(original_text) >= 1", name="original_text_nonempty"),
        CheckConstraint("char_length(content_sha256) = 64", name="sha256_len"),
        CheckConstraint(
            "source_kind IN ('PASTED_TEXT','DOCUMENT_UPLOAD','API_IMPORT')",
            name="valid_source_kind",
        ),
        Index("ix_source_requests_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    original_text: Mapped[str] = mapped_column(Text, nullable=False)
    content_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    source_kind: Mapped[str] = mapped_column(
        String(24), nullable=False, default="PASTED_TEXT", server_default=text("'PASTED_TEXT'")
    )
    metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class SourceFile(Base):
    """Uploaded source document metadata & object-storage key (never local filesystem paths)."""

    __tablename__ = "source_files"
    __table_args__ = (
        CheckConstraint("byte_size > 0", name="byte_size_positive"),
        CheckConstraint("char_length(sha256_hash) = 64", name="sha256_len"),
        CheckConstraint(
            "storage_provider IN ('SUPABASE_STORAGE','S3','GCS','LOCAL_PRIVATE')",
            name="valid_storage_provider",
        ),
        CheckConstraint(
            "scan_status IN ('PENDING','CLEAN','REJECTED')",
            name="valid_scan_status",
        ),
        CheckConstraint(
            "storage_object_key NOT LIKE '/%' AND storage_object_key NOT LIKE '%..%' "
            "AND storage_object_key NOT LIKE '%\\\\%' AND storage_object_key NOT LIKE '%:%'",
            name="safe_storage_key",
        ),
        Index("ix_source_files_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    source_request_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("source_requests.id", ondelete="SET NULL"), nullable=True
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    content_type: Mapped[str] = mapped_column(String(128), nullable=False)
    byte_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    storage_provider: Mapped[str] = mapped_column(String(24), nullable=False)
    storage_object_key: Mapped[str] = mapped_column(String(512), nullable=False, unique=True)
    scan_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="PENDING", server_default=text("'PENDING'")
    )
    uploaded_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class AnalysisRun(Base):
    """Reproducible analysis provenance (model/prompt/schema/timings/validation result)."""

    __tablename__ = "analysis_runs"
    __table_args__ = (
        CheckConstraint(
            "status IN ('QUEUED','PROCESSING','NEEDS_REVIEW','COMPLETED','FAILED')",
            name="valid_status",
        ),
        CheckConstraint("duration_ms IS NULL OR duration_ms >= 0", name="duration_nonnegative"),
        Index("ix_analysis_runs_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    source_request_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("source_requests.id", ondelete="RESTRICT"), nullable=False
    )
    provider: Mapped[str] = mapped_column(String(64), nullable=False)
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)
    prompt_version: Mapped[str] = mapped_column(String(64), nullable=False)
    schema_version: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="QUEUED", server_default=text("'QUEUED'")
    )
    validation_passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    validation_summary_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class Requirement(Base):
    """Extracted or reviewed requirement strictly limited to CONFIRMED, UNCLEAR, or MISSING."""

    __tablename__ = "requirements"
    __table_args__ = (
        UniqueConstraint("project_id", "external_key", name="project_req_key"),
        CheckConstraint("char_length(title) BETWEEN 1 AND 240", name="title_len"),
        CheckConstraint(
            "state IN ('CONFIRMED','UNCLEAR','MISSING')",
            name="valid_req_state",
        ),
        CheckConstraint(
            "review_status IN ('UNREVIEWED','APPROVED','EDITED','DEFERRED')",
            name="valid_review_status",
        ),
        CheckConstraint("version_number >= 1", name="version_positive"),
        Index("ix_requirements_workspace_project_state", "workspace_id", "project_id", "state"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    external_key: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    state: Mapped[str] = mapped_column(String(16), nullable=False)
    review_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="UNREVIEWED", server_default=text("'UNREVIEWED'")
    )
    manually_edited: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    rationale: Mapped[str | None] = mapped_column(Text, nullable=True)
    why_it_matters: Mapped[str | None] = mapped_column(Text, nullable=True)
    impact: Mapped[str | None] = mapped_column(Text, nullable=True)
    clarification_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    suggested_question: Mapped[str | None] = mapped_column(Text, nullable=True)
    analysis_run_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("analysis_runs.id", ondelete="SET NULL"), nullable=True
    )
    approved_by_decision_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(
            "decisions.id",
            ondelete="SET NULL",
            use_alter=True,
            name="fk_requirements_approved_by_decision_id",
        ),
        nullable=True,
    )
    version_number: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default=text("1")
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class EvidenceSpan(Base):
    """Exact source quotation linked to a requirement using UNICODE_CODEPOINT offsets."""

    __tablename__ = "evidence_spans"
    __table_args__ = (
        CheckConstraint("offset_unit = 'UNICODE_CODEPOINT'", name="offset_unit_codepoint"),
        CheckConstraint("start_offset >= 0", name="start_nonnegative"),
        CheckConstraint("end_offset > start_offset", name="end_gt_start"),
        CheckConstraint("char_length(quote_text) >= 1", name="quote_nonempty"),
        CheckConstraint(
            "verification_status IN ('VERIFIED','PENDING','INVALID')",
            name="valid_verification_status",
        ),
        Index("ix_evidence_spans_workspace_req", "workspace_id", "requirement_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    requirement_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("requirements.id", ondelete="CASCADE"), nullable=False
    )
    source_request_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("source_requests.id", ondelete="RESTRICT"), nullable=False
    )
    offset_unit: Mapped[str] = mapped_column(
        String(24),
        nullable=False,
        default="UNICODE_CODEPOINT",
        server_default=text("'UNICODE_CODEPOINT'"),
    )
    start_offset: Mapped[int] = mapped_column(Integer, nullable=False)
    end_offset: Mapped[int] = mapped_column(Integer, nullable=False)
    quote_text: Mapped[str] = mapped_column(Text, nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="VERIFIED", server_default=text("'VERIFIED'")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class RequirementGap(Base):
    """Advisory gaps and potential conflicts pending human review."""

    __tablename__ = "requirement_gaps"
    __table_args__ = (
        UniqueConstraint("project_id", "external_key", name="project_gap_key"),
        CheckConstraint("kind IN ('GAP','CONFLICT')", name="valid_gap_kind"),
        CheckConstraint("priority IN ('HIGH','MEDIUM','LOW')", name="valid_gap_priority"),
        CheckConstraint(
            "provenance IN ('AI_ADVISORY','SAMPLE_ANALYSIS','HUMAN_RECORDED')",
            name="valid_gap_provenance",
        ),
        Index("ix_requirement_gaps_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    external_key: Mapped[str] = mapped_column(String(64), nullable=False)
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    priority: Mapped[str] = mapped_column(
        String(16), nullable=False, default="MEDIUM", server_default=text("'MEDIUM'")
    )
    why_it_matters: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    impact: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default=text("''"))
    suggested_resolution: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    related_requirement_ids: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    resolved: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    provenance: Mapped[str] = mapped_column(
        String(24),
        nullable=False,
        default="HUMAN_RECORDED",
        server_default=text("'HUMAN_RECORDED'"),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class RequirementDependency(Base):
    """Typed directed dependency edge between two project requirements."""

    __tablename__ = "requirement_dependencies"
    __table_args__ = (
        UniqueConstraint(
            "from_requirement_id",
            "to_requirement_id",
            "dependency_type",
            name="req_dep_edge",
        ),
        CheckConstraint("from_requirement_id <> to_requirement_id", name="no_self_dep"),
        CheckConstraint(
            "dependency_type IN ('BLOCKS','DEPENDS_ON','RELATES_TO','CONFLICTS_WITH')",
            name="valid_dep_type",
        ),
        Index("ix_req_deps_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    from_requirement_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("requirements.id", ondelete="CASCADE"), nullable=False
    )
    to_requirement_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("requirements.id", ondelete="CASCADE"), nullable=False
    )
    dependency_type: Mapped[str] = mapped_column(String(24), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class ClarificationQuestion(Base):
    """Clarification question with strict provenance rules (never fabricates client answers)."""

    __tablename__ = "clarification_questions"
    __table_args__ = (
        UniqueConstraint("project_id", "external_key", name="project_clarification_key"),
        CheckConstraint("priority IN ('HIGH','MEDIUM','LOW')", name="valid_priority"),
        CheckConstraint(
            "status IN ('DRAFT','READY_TO_SEND','SENT','ANSWERED','RESOLVED')",
            name="valid_status",
        ),
        CheckConstraint(
            "origin IN ('AI_GENERATED','GENERATED_SAMPLE','USER_CUSTOM')",
            name="valid_origin",
        ),
        CheckConstraint(
            "NOT (origin IN ('AI_GENERATED','GENERATED_SAMPLE') "
            "AND status IN ('ANSWERED','RESOLVED') "
            "AND (answer_actor IS NULL OR btrim(answer_actor) = ''))",
            name="no_fabricated_client_answer",
        ),
        Index("ix_clarification_questions_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    external_key: Mapped[str] = mapped_column(String(64), nullable=False)
    gap_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("requirement_gaps.id", ondelete="SET NULL"), nullable=True
    )
    requirement_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("requirements.id", ondelete="SET NULL"), nullable=True
    )
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default=text("''"))
    priority: Mapped[str] = mapped_column(
        String(16), nullable=False, default="MEDIUM", server_default=text("'MEDIUM'")
    )
    suggested_options_json: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="DRAFT", server_default=text("'DRAFT'")
    )
    origin: Mapped[str] = mapped_column(
        String(24), nullable=False, default="USER_CUSTOM", server_default=text("'USER_CUSTOM'")
    )
    client_answer: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    answer_actor: Mapped[str | None] = mapped_column(String(160), nullable=True)
    answer_role: Mapped[str | None] = mapped_column(String(64), nullable=True)
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    approved_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class ArchitectureNode(Base):
    """AI Product Architect node (roles, portals, pages, modules, features, journeys)."""

    __tablename__ = "architecture_nodes"
    __table_args__ = (
        UniqueConstraint("project_id", "external_key", name="project_arch_node_key"),
        CheckConstraint(
            "kind IN ('ROLE','PORTAL','MODULE','PAGE','FEATURE','JOURNEY')",
            name="valid_arch_kind",
        ),
        CheckConstraint(
            "proposal_status IN ('PROPOSED','ACCEPTED','EDITED','REJECTED')",
            name="valid_proposal_status",
        ),
        CheckConstraint("proposal_version >= 1", name="version_positive"),
        Index("ix_architecture_nodes_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    external_key: Mapped[str] = mapped_column(String(64), nullable=False)
    parent_node_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("architecture_nodes.id", ondelete="SET NULL"), nullable=True
    )
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    name: Mapped[str] = mapped_column(String(240), nullable=False)
    summary: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    technical_rationale: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    proposal_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="PROPOSED", server_default=text("'PROPOSED'")
    )
    proposal_version: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default=text("1")
    )
    related_requirement_ids: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    component_metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class ArchitectureEdge(Base):
    """Typed directed relationship between architecture nodes."""

    __tablename__ = "architecture_edges"
    __table_args__ = (
        UniqueConstraint("from_node_id", "to_node_id", "edge_type", name="arch_edge_unique"),
        CheckConstraint("from_node_id <> to_node_id", name="no_self_edge"),
        CheckConstraint(
            "edge_type IN ('CONTAINS','DEPENDS_ON','NAVIGATES_TO','USES_FEATURE','OWNED_BY_ROLE')",
            name="valid_edge_type",
        ),
        Index("ix_architecture_edges_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    from_node_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("architecture_nodes.id", ondelete="CASCADE"), nullable=False
    )
    to_node_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("architecture_nodes.id", ondelete="CASCADE"), nullable=False
    )
    edge_type: Mapped[str] = mapped_column(String(24), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class VisualPreviewSpec(Base):
    """Schema-validated visual-spec-v1 JSON wireframe (never stores runnable JSX/HTML/JS)."""

    __tablename__ = "visual_preview_specs"
    __table_args__ = (
        UniqueConstraint("project_id", "route_path", "version_number", name="preview_route_ver"),
        CheckConstraint("schema_version = 'visual-spec-v1'", name="valid_schema_version"),
        CheckConstraint("version_number >= 1", name="version_positive"),
        CheckConstraint("node_count >= 0", name="node_count_nonnegative"),
        CheckConstraint("byte_length BETWEEN 0 AND 65536", name="byte_length_limit"),
        CheckConstraint("max_depth_seen BETWEEN 0 AND 8", name="max_depth_limit"),
        Index("ix_visual_preview_specs_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    architecture_node_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("architecture_nodes.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    route_path: Mapped[str] = mapped_column(String(240), nullable=False)
    schema_version: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="visual-spec-v1",
        server_default=text("'visual-spec-v1'"),
    )
    version_number: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default=text("1")
    )
    spec_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    validation_valid: Mapped[bool] = mapped_column(Boolean, nullable=False)
    validation_errors_json: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    node_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    byte_length: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    max_depth_seen: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_manually_edited: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class DecisionRecord(Base):
    """Attributed client/team decision with multi-axis impact assessments."""

    __tablename__ = "decisions"
    __table_args__ = (
        UniqueConstraint("project_id", "external_key", name="project_decision_key"),
        CheckConstraint(
            "status IN ('PROPOSED','ACCEPTED','EDITED','REJECTED')",
            name="valid_decision_status",
        ),
        CheckConstraint("char_length(actor_name) >= 1", name="actor_name_nonempty"),
        CheckConstraint("char_length(actor_role) >= 1", name="actor_role_nonempty"),
        Index("ix_decisions_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    external_key: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False)
    options_json: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    rationale: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    scope_impact: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    timeline_impact: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    cost_impact: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    dependency_impact: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    architecture_impact: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    affected_entities_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    actor_name: Mapped[str] = mapped_column(String(160), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(64), nullable=False)
    decided_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class BlueprintVersion(Base):
    """Immutable unified project blueprint snapshot (restoration always inserts a new row)."""

    __tablename__ = "blueprint_versions"
    __table_args__ = (
        UniqueConstraint("project_id", "version_number", name="project_blueprint_ver"),
        CheckConstraint("version_number >= 1", name="version_positive"),
        CheckConstraint("read_only = true", name="must_be_read_only"),
        Index("ix_blueprint_versions_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    parent_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("blueprint_versions.id", ondelete="RESTRICT"), nullable=True
    )
    restored_from_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("blueprint_versions.id", ondelete="RESTRICT"), nullable=True
    )
    schema_version: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        default="precision-blueprint-v1",
        server_default=text("'precision-blueprint-v1'"),
    )
    snapshot_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    change_summary: Mapped[str] = mapped_column(String(500), nullable=False)
    change_reason: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    actor_name: Mapped[str] = mapped_column(String(160), nullable=False)
    read_only: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class BlueprintLink(Base):
    """Normalized traceability link connecting a blueprint version to core entities."""

    __tablename__ = "blueprint_links"
    __table_args__ = (
        UniqueConstraint(
            "blueprint_version_id",
            "entity_type",
            "entity_id",
            "relationship",
            name="blueprint_entity_link",
        ),
        CheckConstraint(
            "entity_type IN ('REQUIREMENT','EVIDENCE_SPAN','CLARIFICATION',"
            "'ARCHITECTURE_NODE','DECISION','DELIVERABLE','VISUAL_SPEC')",
            name="valid_entity_type",
        ),
        CheckConstraint(
            "relationship IN ('INCLUDES','DEPENDS_ON','PROPOSED_IN','APPROVED_BY')",
            name="valid_relationship",
        ),
        Index("ix_blueprint_links_workspace_version", "workspace_id", "blueprint_version_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    blueprint_version_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("blueprint_versions.id", ondelete="CASCADE"), nullable=False
    )
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)
    entity_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    relationship: Mapped[str] = mapped_column(String(24), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class Brief(Base):
    """Versioned professional project brief (9-section baseline, extensible)."""

    __tablename__ = "briefs"
    __table_args__ = (
        UniqueConstraint("project_id", "version_number", name="project_brief_ver"),
        CheckConstraint("version_number >= 1", name="version_positive"),
        CheckConstraint(
            "status IN ('DRAFT','REVIEW','APPROVED','SUPERSEDED')",
            name="valid_brief_status",
        ),
        Index("ix_briefs_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    blueprint_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("blueprint_versions.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="DRAFT", server_default=text("'DRAFT'")
    )
    read_only: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    restored_from_brief_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("briefs.id", ondelete="RESTRICT"), nullable=True
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    approved_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class BriefSection(Base):
    """Individual section inside a project brief (preserves manually edited content)."""

    __tablename__ = "brief_sections"
    __table_args__ = (
        UniqueConstraint("brief_id", "section_key", name="brief_section_key"),
        CheckConstraint("section_order >= 1", name="order_positive"),
        Index("ix_brief_sections_workspace_brief", "workspace_id", "brief_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    brief_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("briefs.id", ondelete="CASCADE"), nullable=False
    )
    section_key: Mapped[str] = mapped_column(String(64), nullable=False)
    section_title: Mapped[str] = mapped_column(String(200), nullable=False)
    section_order: Mapped[int] = mapped_column(Integer, nullable=False)
    content_markdown: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    approved_content_markdown: Mapped[str | None] = mapped_column(Text, nullable=True)
    manually_edited: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class Deliverable(Base):
    """Project deliverable keeping APPROVED checklist items separate from AI proposals."""

    __tablename__ = "deliverables"
    __table_args__ = (
        UniqueConstraint("project_id", "external_key", name="project_deliverable_key"),
        CheckConstraint("approval_state IN ('APPROVED','PROPOSED')", name="valid_approval_state"),
        CheckConstraint("priority IN ('HIGH','MEDIUM','LOW')", name="valid_priority"),
        CheckConstraint(
            "status IN ('NOT_STARTED','IN_PROGRESS','COMPLETED','BLOCKED')",
            name="valid_deliverable_status",
        ),
        Index("ix_deliverables_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    external_key: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    approval_state: Mapped[str] = mapped_column(
        String(16), nullable=False, default="PROPOSED", server_default=text("'PROPOSED'")
    )
    priority: Mapped[str] = mapped_column(
        String(16), nullable=False, default="MEDIUM", server_default=text("'MEDIUM'")
    )
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="NOT_STARTED", server_default=text("'NOT_STARTED'")
    )
    completed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    related_requirement_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("requirements.id", ondelete="SET NULL"), nullable=True
    )
    approved_by_decision_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("decisions.id", ondelete="SET NULL"), nullable=True
    )
    depends_on_ids: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default=text("''"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class ExportArtifact(Base):
    """Export record referencing secure object-storage keys (never local filesystem paths)."""

    __tablename__ = "export_artifacts"
    __table_args__ = (
        CheckConstraint("export_format IN ('MARKDOWN','JSON','PDF','DOCX')", name="valid_format"),
        CheckConstraint("status IN ('PENDING','READY','FAILED','EXPIRED')", name="valid_status"),
        CheckConstraint("byte_size IS NULL OR byte_size >= 0", name="byte_size_nonnegative"),
        CheckConstraint(
            "storage_object_key IS NULL OR ("
            "storage_object_key NOT LIKE '/%' AND storage_object_key NOT LIKE '%..%' "
            "AND storage_object_key NOT LIKE '%\\\\%' AND storage_object_key NOT LIKE '%:%')",
            name="safe_export_storage_key",
        ),
        Index("ix_export_artifacts_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    blueprint_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("blueprint_versions.id", ondelete="SET NULL"), nullable=True
    )
    brief_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("briefs.id", ondelete="SET NULL"), nullable=True
    )
    export_format: Mapped[str] = mapped_column(String(16), nullable=False)
    storage_object_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    content_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    byte_size: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="PENDING", server_default=text("'PENDING'")
    )
    sharing_metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class EntityVersion(Base):
    """Immutable attributed version history for projects, requirements, blueprints, and briefs."""

    __tablename__ = "entity_versions"
    __table_args__ = (
        UniqueConstraint("entity_type", "entity_id", "version_number", name="entity_ver_unique"),
        CheckConstraint(
            "entity_type IN ('PROJECT','REQUIREMENT','BLUEPRINT','BRIEF','VISUAL_SPEC')",
            name="valid_entity_type",
        ),
        CheckConstraint("version_number >= 1", name="version_positive"),
        CheckConstraint("read_only = true", name="must_be_read_only"),
        Index("ix_entity_versions_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    entity_type: Mapped[str] = mapped_column(String(24), nullable=False)
    entity_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), nullable=False)
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    parent_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("entity_versions.id", ondelete="RESTRICT"), nullable=True
    )
    restored_from_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("entity_versions.id", ondelete="RESTRICT"), nullable=True
    )
    snapshot_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    change_summary: Mapped[str] = mapped_column(String(500), nullable=False)
    change_reason: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    actor_name: Mapped[str] = mapped_column(String(160), nullable=False)
    read_only: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class ActivityEvent(Base):
    """Append-only workspace/project/approval/decision/version activity audit trail."""

    __tablename__ = "activity_events"
    __table_args__ = (
        CheckConstraint(
            "category IN ('PROFILE','WORKSPACE','PROJECT','SOURCE','REQUIREMENT',"
            "'CLARIFICATION','ARCHITECTURE','PREVIEW','DECISION','BLUEPRINT',"
            "'BRIEF','DELIVERABLE','EXPORT','VERSION')",
            name="valid_category",
        ),
        Index("ix_activity_events_workspace_time", "workspace_id", "occurred_at"),
        Index("ix_activity_events_project_time", "project_id", "occurred_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="SET NULL"), nullable=True
    )
    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="SET NULL"), nullable=True
    )
    category: Mapped[str] = mapped_column(String(24), nullable=False)
    action: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)
    entity_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    summary: Mapped[str] = mapped_column(String(500), nullable=False)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    request_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class PrivacyRequest(Base):
    """User-owned privacy export or account-deletion request record."""

    __tablename__ = "privacy_requests"
    __table_args__ = (
        CheckConstraint(
            "request_type IN ('EXPORT','ACCOUNT_DELETION')",
            name="valid_privacy_request_type",
        ),
        CheckConstraint(
            "status IN ('PENDING','COMPLETED','CANCELLED','BLOCKED_RETENTION')",
            name="valid_privacy_request_status",
        ),
        Index("ix_privacy_requests_user_time", "user_id", "requested_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    request_type: Mapped[str] = mapped_column(String(24), nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="PENDING", server_default=text("'PENDING'")
    )
    confirmation_phrase: Mapped[str | None] = mapped_column(String(64), nullable=True)
    dependency_summary_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    export_payload_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    export_object_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="", server_default=text("''"))
    requested_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SourceFileExtraction(Base):
    """Extracted document/OCR text kept separate from original immutable source file bytes."""

    __tablename__ = "source_file_extractions"
    __table_args__ = (
        CheckConstraint(
            "extraction_status IN ('PENDING','COMPLETED','NEEDS_REVIEW','FAILED')",
            name="valid_extraction_status",
        ),
        Index("ix_source_file_extractions_workspace_file", "workspace_id", "source_file_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    source_file_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("source_files.id", ondelete="CASCADE"), nullable=False
    )
    extractor_provider: Mapped[str] = mapped_column(String(64), nullable=False)
    extraction_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="PENDING", server_default=text("'PENDING'")
    )
    extracted_text: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=text("''")
    )
    page_provenance_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    confidence_note: Mapped[str] = mapped_column(
        String(240), nullable=False, default="", server_default=text("''")
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class ProjectComment(Base):
    """Persisted attributed review comment for collaboration foundations."""

    __tablename__ = "project_comments"
    __table_args__ = (
        CheckConstraint(
            "entity_type IN ('PROJECT','REQUIREMENT','CLARIFICATION','ARCHITECTURE_NODE',"
            "'DECISION','BLUEPRINT','BRIEF','DELIVERABLE','VISUAL_SPEC')",
            name="valid_comment_entity_type",
        ),
        CheckConstraint("status IN ('OPEN','RESOLVED')", name="valid_comment_status"),
        CheckConstraint("char_length(body) BETWEEN 1 AND 4000", name="body_len"),
        Index("ix_project_comments_workspace_project", "workspace_id", "project_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)
    entity_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True)
    author_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    author_name: Mapped[str] = mapped_column(String(160), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="OPEN", server_default=text("'OPEN'")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class AssistantConversation(Base):
    """Persisted Priya AI assistant thread scoped strictly to owning user and workspace."""

    __tablename__ = "assistant_conversations"
    __table_args__ = (
        CheckConstraint("status IN ('ACTIVE','ARCHIVED')", name="valid_conv_status"),
        CheckConstraint("char_length(title) BETWEEN 1 AND 160", name="title_len"),
        Index(
            "ix_assistant_conversations_owner_project",
            "workspace_id",
            "project_id",
            "user_id",
            "updated_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("user_profiles.user_id", ondelete="RESTRICT"), nullable=False
    )
    title: Mapped[str] = mapped_column(
        String(160),
        nullable=False,
        default="Priya Conversation",
        server_default=text("'Priya Conversation'"),
    )
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="ACTIVE", server_default=text("'ACTIVE'")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class AssistantMessage(Base):
    """Persisted user or Priya assistant message with provenance citations."""

    __tablename__ = "assistant_messages"
    __table_args__ = (
        CheckConstraint("role IN ('USER','ASSISTANT')", name="valid_msg_role"),
        CheckConstraint(
            "mode IN ('user_input','live_llm','context_grounded_fallback','system_notice')",
            name="valid_msg_mode",
        ),
        CheckConstraint("char_length(content) BETWEEN 1 AND 12000", name="content_len"),
        Index("ix_assistant_messages_conv_time", "conversation_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("assistant_conversations.id", ondelete="CASCADE"),
        nullable=False,
    )
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    mode: Mapped[str] = mapped_column(
        String(40),
        nullable=False,
        default="user_input",
        server_default=text("'user_input'"),
    )
    provider: Mapped[str | None] = mapped_column(String(64), nullable=True)
    model: Mapped[str | None] = mapped_column(String(80), nullable=True)
    citations_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
