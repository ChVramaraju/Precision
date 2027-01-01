"""Precision core domain schema (22 normalized tables), immutability triggers, and RLS.

Revision ID: 0002_precision_core_rls
Revises: 0001_auth_identity_and_rls
Create Date: 2027-01-01

Preserves 0001_auth_identity_and_rls and all 17 existing identity RLS policies unchanged.
Never drops, truncates, or alters existing identity table data.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002_precision_core_rls"
down_revision: str | None = "0001_auth_identity_and_rls"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_CORE_TABLES: tuple[str, ...] = (
    "workspace_invitations",
    "projects",
    "source_requests",
    "source_files",
    "analysis_runs",
    "requirements",
    "evidence_spans",
    "requirement_gaps",
    "requirement_dependencies",
    "clarification_questions",
    "architecture_nodes",
    "architecture_edges",
    "visual_preview_specs",
    "decisions",
    "blueprint_versions",
    "blueprint_links",
    "briefs",
    "brief_sections",
    "deliverables",
    "export_artifacts",
    "entity_versions",
    "activity_events",
)

_WRITER_TABLES: tuple[str, ...] = (
    "projects",
    "source_files",
    "analysis_runs",
    "requirements",
    "evidence_spans",
    "requirement_gaps",
    "requirement_dependencies",
    "clarification_questions",
    "architecture_nodes",
    "architecture_edges",
    "visual_preview_specs",
    "decisions",
    "blueprint_links",
    "briefs",
    "brief_sections",
    "deliverables",
    "export_artifacts",
)

_APPEND_ONLY_TABLES: tuple[str, ...] = (
    "blueprint_versions",
    "entity_versions",
    "activity_events",
)

_ADMIN_DELETE_TABLES: tuple[str, ...] = (
    "projects",
    "requirements",
    "requirement_gaps",
    "requirement_dependencies",
    "clarification_questions",
    "architecture_nodes",
    "architecture_edges",
    "visual_preview_specs",
    "deliverables",
    "workspace_invitations",
)


def upgrade() -> None:
    jsonb = postgresql.JSONB(astext_type=sa.Text())
    now_default = sa.text("now()")
    empty_obj = sa.text("'{}'::jsonb")
    empty_arr = sa.text("'[]'::jsonb")

    # 1. workspace_invitations
    op.create_table(
        "workspace_invitations",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("role", sa.String(length=16), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column(
            "status", sa.String(length=16), server_default=sa.text("'PENDING'"), nullable=False
        ),
        sa.Column("invited_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("accepted_by", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "role IN ('ADMIN', 'EDITOR', 'VIEWER')",
            name=op.f("ck_workspace_invitations_valid_invite_role"),
        ),
        sa.CheckConstraint(
            "status IN ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED')",
            name=op.f("ck_workspace_invitations_valid_invite_status"),
        ),
        sa.CheckConstraint(
            "char_length(token_hash) = 64",
            name=op.f("ck_workspace_invitations_token_hash_sha256_len"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_workspace_invitations_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["invited_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_workspace_invitations_invited_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["accepted_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_workspace_invitations_accepted_by_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_workspace_invitations")),
        sa.UniqueConstraint("token_hash", name=op.f("uq_workspace_invitations_token_hash")),
    )
    op.create_index(
        "ix_workspace_invitations_workspace_status",
        "workspace_invitations",
        ["workspace_id", "status"],
    )

    # 2. projects (current_blueprint_version_id FK added after blueprint_versions)
    op.create_table(
        "projects",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=240), nullable=False),
        sa.Column("description", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column(
            "lifecycle_status",
            sa.String(length=32),
            server_default=sa.text("'DRAFT'"),
            nullable=False,
        ),
        sa.Column(
            "job_state", sa.String(length=24), server_default=sa.text("'QUEUED'"), nullable=False
        ),
        sa.Column("settings_json", jsonb, server_default=empty_obj, nullable=False),
        sa.Column("current_blueprint_version_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column(
            "current_version_number", sa.Integer(), server_default=sa.text("1"), nullable=False
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "char_length(name) BETWEEN 1 AND 240", name=op.f("ck_projects_name_len")
        ),
        sa.CheckConstraint(
            "lifecycle_status IN ('DRAFT','ANALYSING','NEEDS_REVIEW',"
            "'CLARIFICATION_PENDING','IN_PROGRESS','READY','ARCHIVED')",
            name=op.f("ck_projects_valid_lifecycle_status"),
        ),
        sa.CheckConstraint(
            "job_state IN ('QUEUED','PROCESSING','NEEDS_REVIEW','COMPLETED','FAILED')",
            name=op.f("ck_projects_valid_job_state"),
        ),
        sa.CheckConstraint(
            "current_version_number >= 1", name=op.f("ck_projects_version_positive")
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_projects_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["owner_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_projects_owner_id_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_projects")),
    )
    op.create_index("ix_projects_workspace_updated", "projects", ["workspace_id", "updated_at"])
    op.create_index("ix_projects_owner_id", "projects", ["owner_id"])

    # 3. source_requests
    op.create_table(
        "source_requests",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("original_text", sa.Text(), nullable=False),
        sa.Column("content_sha256", sa.String(length=64), nullable=False),
        sa.Column(
            "source_kind",
            sa.String(length=24),
            server_default=sa.text("'PASTED_TEXT'"),
            nullable=False,
        ),
        sa.Column("metadata_json", jsonb, server_default=empty_obj, nullable=False),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint("version_number >= 1", name=op.f("ck_source_requests_version_positive")),
        sa.CheckConstraint(
            "char_length(original_text) >= 1",
            name=op.f("ck_source_requests_original_text_nonempty"),
        ),
        sa.CheckConstraint(
            "char_length(content_sha256) = 64", name=op.f("ck_source_requests_sha256_len")
        ),
        sa.CheckConstraint(
            "source_kind IN ('PASTED_TEXT','DOCUMENT_UPLOAD','API_IMPORT')",
            name=op.f("ck_source_requests_valid_source_kind"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_source_requests_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_source_requests_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_source_requests_created_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_source_requests")),
        sa.UniqueConstraint("project_id", "version_number", name="project_source_version"),
    )
    op.create_index(
        "ix_source_requests_workspace_project", "source_requests", ["workspace_id", "project_id"]
    )

    # 4. source_files
    op.create_table(
        "source_files",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("source_request_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("content_type", sa.String(length=128), nullable=False),
        sa.Column("byte_size", sa.BigInteger(), nullable=False),
        sa.Column("sha256_hash", sa.String(length=64), nullable=False),
        sa.Column("storage_provider", sa.String(length=24), nullable=False),
        sa.Column("storage_object_key", sa.String(length=512), nullable=False),
        sa.Column(
            "scan_status", sa.String(length=16), server_default=sa.text("'PENDING'"), nullable=False
        ),
        sa.Column("uploaded_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint("byte_size > 0", name=op.f("ck_source_files_byte_size_positive")),
        sa.CheckConstraint(
            "char_length(sha256_hash) = 64", name=op.f("ck_source_files_sha256_len")
        ),
        sa.CheckConstraint(
            "storage_provider IN ('SUPABASE_STORAGE','S3','GCS')",
            name=op.f("ck_source_files_valid_storage_provider"),
        ),
        sa.CheckConstraint(
            "scan_status IN ('PENDING','CLEAN','REJECTED')",
            name=op.f("ck_source_files_valid_scan_status"),
        ),
        sa.CheckConstraint(
            "storage_object_key NOT LIKE '/%' AND storage_object_key NOT LIKE '%..%' "
            "AND storage_object_key NOT LIKE '%\\\\%' AND storage_object_key NOT LIKE '%:%'",
            name=op.f("ck_source_files_safe_storage_key"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_source_files_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_source_files_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["source_request_id"],
            ["source_requests.id"],
            name=op.f("fk_source_files_source_request_id_source_requests"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["uploaded_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_source_files_uploaded_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_source_files")),
        sa.UniqueConstraint("storage_object_key", name=op.f("uq_source_files_storage_object_key")),
    )
    op.create_index(
        "ix_source_files_workspace_project", "source_files", ["workspace_id", "project_id"]
    )

    # 5. analysis_runs
    op.create_table(
        "analysis_runs",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("source_request_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("provider", sa.String(length=64), nullable=False),
        sa.Column("model_name", sa.String(length=120), nullable=False),
        sa.Column("prompt_version", sa.String(length=64), nullable=False),
        sa.Column("schema_version", sa.String(length=64), nullable=False),
        sa.Column(
            "status", sa.String(length=24), server_default=sa.text("'QUEUED'"), nullable=False
        ),
        sa.Column("validation_passed", sa.Boolean(), nullable=True),
        sa.Column("validation_summary_json", jsonb, server_default=empty_obj, nullable=False),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "status IN ('QUEUED','PROCESSING','NEEDS_REVIEW','COMPLETED','FAILED')",
            name=op.f("ck_analysis_runs_valid_status"),
        ),
        sa.CheckConstraint(
            "duration_ms IS NULL OR duration_ms >= 0",
            name=op.f("ck_analysis_runs_duration_nonnegative"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_analysis_runs_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_analysis_runs_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["source_request_id"],
            ["source_requests.id"],
            name=op.f("fk_analysis_runs_source_request_id_source_requests"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_analysis_runs_created_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_analysis_runs")),
    )
    op.create_index(
        "ix_analysis_runs_workspace_project", "analysis_runs", ["workspace_id", "project_id"]
    )

    # 6. requirements (approved_by_decision_id FK added after decisions)
    op.create_table(
        "requirements",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("external_key", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("description", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("state", sa.String(length=16), nullable=False),
        sa.Column(
            "review_status",
            sa.String(length=16),
            server_default=sa.text("'UNREVIEWED'"),
            nullable=False,
        ),
        sa.Column("manually_edited", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("rationale", sa.Text(), nullable=True),
        sa.Column("why_it_matters", sa.Text(), nullable=True),
        sa.Column("impact", sa.Text(), nullable=True),
        sa.Column("clarification_note", sa.Text(), nullable=True),
        sa.Column("suggested_question", sa.Text(), nullable=True),
        sa.Column("analysis_run_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("approved_by_decision_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("version_number", sa.Integer(), server_default=sa.text("1"), nullable=False),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("updated_by", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "char_length(title) BETWEEN 1 AND 240", name=op.f("ck_requirements_title_len")
        ),
        sa.CheckConstraint(
            "state IN ('CONFIRMED','UNCLEAR','MISSING')",
            name=op.f("ck_requirements_valid_req_state"),
        ),
        sa.CheckConstraint(
            "review_status IN ('UNREVIEWED','APPROVED','EDITED','DEFERRED')",
            name=op.f("ck_requirements_valid_review_status"),
        ),
        sa.CheckConstraint("version_number >= 1", name=op.f("ck_requirements_version_positive")),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_requirements_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_requirements_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["analysis_run_id"],
            ["analysis_runs.id"],
            name=op.f("fk_requirements_analysis_run_id_analysis_runs"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_requirements_created_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["updated_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_requirements_updated_by_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_requirements")),
        sa.UniqueConstraint("project_id", "external_key", name="project_req_key"),
    )
    op.create_index(
        "ix_requirements_workspace_project_state",
        "requirements",
        ["workspace_id", "project_id", "state"],
    )

    # 7. evidence_spans
    op.create_table(
        "evidence_spans",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("requirement_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("source_request_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "offset_unit",
            sa.String(length=24),
            server_default=sa.text("'UNICODE_CODEPOINT'"),
            nullable=False,
        ),
        sa.Column("start_offset", sa.Integer(), nullable=False),
        sa.Column("end_offset", sa.Integer(), nullable=False),
        sa.Column("quote_text", sa.Text(), nullable=False),
        sa.Column(
            "verification_status",
            sa.String(length=16),
            server_default=sa.text("'VERIFIED'"),
            nullable=False,
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "offset_unit = 'UNICODE_CODEPOINT'",
            name=op.f("ck_evidence_spans_offset_unit_codepoint"),
        ),
        sa.CheckConstraint("start_offset >= 0", name=op.f("ck_evidence_spans_start_nonnegative")),
        sa.CheckConstraint(
            "end_offset > start_offset", name=op.f("ck_evidence_spans_end_gt_start")
        ),
        sa.CheckConstraint(
            "char_length(quote_text) >= 1", name=op.f("ck_evidence_spans_quote_nonempty")
        ),
        sa.CheckConstraint(
            "verification_status IN ('VERIFIED','PENDING','INVALID')",
            name=op.f("ck_evidence_spans_valid_verification_status"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_evidence_spans_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_evidence_spans_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["requirement_id"],
            ["requirements.id"],
            name=op.f("fk_evidence_spans_requirement_id_requirements"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["source_request_id"],
            ["source_requests.id"],
            name=op.f("fk_evidence_spans_source_request_id_source_requests"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_evidence_spans")),
    )
    op.create_index(
        "ix_evidence_spans_workspace_req", "evidence_spans", ["workspace_id", "requirement_id"]
    )

    # 8. requirement_gaps
    op.create_table(
        "requirement_gaps",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("external_key", sa.String(length=64), nullable=False),
        sa.Column("kind", sa.String(length=16), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column(
            "priority", sa.String(length=16), server_default=sa.text("'MEDIUM'"), nullable=False
        ),
        sa.Column("why_it_matters", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("impact", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("suggested_resolution", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("related_requirement_ids", jsonb, server_default=empty_arr, nullable=False),
        sa.Column("resolved", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column(
            "provenance",
            sa.String(length=24),
            server_default=sa.text("'HUMAN_RECORDED'"),
            nullable=False,
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "kind IN ('GAP','CONFLICT')", name=op.f("ck_requirement_gaps_valid_gap_kind")
        ),
        sa.CheckConstraint(
            "priority IN ('HIGH','MEDIUM','LOW')",
            name=op.f("ck_requirement_gaps_valid_gap_priority"),
        ),
        sa.CheckConstraint(
            "provenance IN ('AI_ADVISORY','SAMPLE_ANALYSIS','HUMAN_RECORDED')",
            name=op.f("ck_requirement_gaps_valid_gap_provenance"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_requirement_gaps_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_requirement_gaps_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_requirement_gaps")),
        sa.UniqueConstraint("project_id", "external_key", name="project_gap_key"),
    )
    op.create_index(
        "ix_requirement_gaps_workspace_project", "requirement_gaps", ["workspace_id", "project_id"]
    )

    # 9. requirement_dependencies
    op.create_table(
        "requirement_dependencies",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("from_requirement_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("to_requirement_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("dependency_type", sa.String(length=24), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "from_requirement_id <> to_requirement_id",
            name=op.f("ck_requirement_dependencies_no_self_dep"),
        ),
        sa.CheckConstraint(
            "dependency_type IN ('BLOCKS','DEPENDS_ON','RELATES_TO','CONFLICTS_WITH')",
            name=op.f("ck_requirement_dependencies_valid_dep_type"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_requirement_dependencies_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_requirement_dependencies_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["from_requirement_id"],
            ["requirements.id"],
            name=op.f("fk_requirement_dependencies_from_requirement_id_requirements"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["to_requirement_id"],
            ["requirements.id"],
            name=op.f("fk_requirement_dependencies_to_requirement_id_requirements"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_requirement_dependencies")),
        sa.UniqueConstraint(
            "from_requirement_id", "to_requirement_id", "dependency_type", name="req_dep_edge"
        ),
    )
    op.create_index(
        "ix_req_deps_workspace_project", "requirement_dependencies", ["workspace_id", "project_id"]
    )

    # 10. clarification_questions
    op.create_table(
        "clarification_questions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("external_key", sa.String(length=64), nullable=False),
        sa.Column("gap_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("requirement_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("question_text", sa.Text(), nullable=False),
        sa.Column("reason", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column(
            "priority", sa.String(length=16), server_default=sa.text("'MEDIUM'"), nullable=False
        ),
        sa.Column("suggested_options_json", jsonb, server_default=empty_arr, nullable=False),
        sa.Column(
            "status", sa.String(length=24), server_default=sa.text("'DRAFT'"), nullable=False
        ),
        sa.Column(
            "origin", sa.String(length=24), server_default=sa.text("'USER_CUSTOM'"), nullable=False
        ),
        sa.Column("client_answer", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("answer_actor", sa.String(length=160), nullable=True),
        sa.Column("answer_role", sa.String(length=64), nullable=True),
        sa.Column("answered_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("approved_by", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "priority IN ('HIGH','MEDIUM','LOW')",
            name=op.f("ck_clarification_questions_valid_priority"),
        ),
        sa.CheckConstraint(
            "status IN ('DRAFT','READY_TO_SEND','SENT','ANSWERED','RESOLVED')",
            name=op.f("ck_clarification_questions_valid_status"),
        ),
        sa.CheckConstraint(
            "origin IN ('AI_GENERATED','GENERATED_SAMPLE','USER_CUSTOM')",
            name=op.f("ck_clarification_questions_valid_origin"),
        ),
        sa.CheckConstraint(
            "NOT (origin IN ('AI_GENERATED','GENERATED_SAMPLE') "
            "AND status IN ('ANSWERED','RESOLVED') "
            "AND (answer_actor IS NULL OR btrim(answer_actor) = ''))",
            name=op.f("ck_clarification_questions_no_fabricated_client_answer"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_clarification_questions_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_clarification_questions_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["gap_id"],
            ["requirement_gaps.id"],
            name=op.f("fk_clarification_questions_gap_id_requirement_gaps"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["requirement_id"],
            ["requirements.id"],
            name=op.f("fk_clarification_questions_requirement_id_requirements"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["approved_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_clarification_questions_approved_by_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_clarification_questions")),
        sa.UniqueConstraint("project_id", "external_key", name="project_clarification_key"),
    )
    op.create_index(
        "ix_clarification_questions_workspace_project",
        "clarification_questions",
        ["workspace_id", "project_id"],
    )

    # 11. architecture_nodes
    op.create_table(
        "architecture_nodes",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("external_key", sa.String(length=64), nullable=False),
        sa.Column("parent_node_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("kind", sa.String(length=16), nullable=False),
        sa.Column("name", sa.String(length=240), nullable=False),
        sa.Column("summary", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("technical_rationale", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column(
            "proposal_status",
            sa.String(length=16),
            server_default=sa.text("'PROPOSED'"),
            nullable=False,
        ),
        sa.Column("proposal_version", sa.Integer(), server_default=sa.text("1"), nullable=False),
        sa.Column("related_requirement_ids", jsonb, server_default=empty_arr, nullable=False),
        sa.Column("component_metadata_json", jsonb, server_default=empty_obj, nullable=False),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("updated_by", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "kind IN ('ROLE','PORTAL','MODULE','PAGE','FEATURE','JOURNEY')",
            name=op.f("ck_architecture_nodes_valid_arch_kind"),
        ),
        sa.CheckConstraint(
            "proposal_status IN ('PROPOSED','ACCEPTED','EDITED','REJECTED')",
            name=op.f("ck_architecture_nodes_valid_proposal_status"),
        ),
        sa.CheckConstraint(
            "proposal_version >= 1", name=op.f("ck_architecture_nodes_version_positive")
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_architecture_nodes_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_architecture_nodes_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["parent_node_id"],
            ["architecture_nodes.id"],
            name=op.f("fk_architecture_nodes_parent_node_id_architecture_nodes"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_architecture_nodes_created_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["updated_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_architecture_nodes_updated_by_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_architecture_nodes")),
        sa.UniqueConstraint("project_id", "external_key", name="project_arch_node_key"),
    )
    op.create_index(
        "ix_architecture_nodes_workspace_project",
        "architecture_nodes",
        ["workspace_id", "project_id"],
    )

    # 12. architecture_edges
    op.create_table(
        "architecture_edges",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("from_node_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("to_node_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("edge_type", sa.String(length=24), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "from_node_id <> to_node_id", name=op.f("ck_architecture_edges_no_self_edge")
        ),
        sa.CheckConstraint(
            "edge_type IN ('CONTAINS','DEPENDS_ON','NAVIGATES_TO','USES_FEATURE','OWNED_BY_ROLE')",
            name=op.f("ck_architecture_edges_valid_edge_type"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_architecture_edges_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_architecture_edges_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["from_node_id"],
            ["architecture_nodes.id"],
            name=op.f("fk_architecture_edges_from_node_id_architecture_nodes"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["to_node_id"],
            ["architecture_nodes.id"],
            name=op.f("fk_architecture_edges_to_node_id_architecture_nodes"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_architecture_edges")),
        sa.UniqueConstraint("from_node_id", "to_node_id", "edge_type", name="arch_edge_unique"),
    )
    op.create_index(
        "ix_architecture_edges_workspace_project",
        "architecture_edges",
        ["workspace_id", "project_id"],
    )

    # 13. visual_preview_specs
    op.create_table(
        "visual_preview_specs",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("architecture_node_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("route_path", sa.String(length=240), nullable=False),
        sa.Column(
            "schema_version",
            sa.String(length=32),
            server_default=sa.text("'visual-spec-v1'"),
            nullable=False,
        ),
        sa.Column("version_number", sa.Integer(), server_default=sa.text("1"), nullable=False),
        sa.Column("spec_json", jsonb, nullable=False),
        sa.Column("validation_valid", sa.Boolean(), nullable=False),
        sa.Column("validation_errors_json", jsonb, server_default=empty_arr, nullable=False),
        sa.Column("node_count", sa.Integer(), nullable=False),
        sa.Column("byte_length", sa.Integer(), nullable=False),
        sa.Column("max_depth_seen", sa.Integer(), nullable=False),
        sa.Column(
            "is_manually_edited", sa.Boolean(), server_default=sa.text("false"), nullable=False
        ),
        sa.Column("metadata_json", jsonb, server_default=empty_obj, nullable=False),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "schema_version = 'visual-spec-v1'",
            name=op.f("ck_visual_preview_specs_valid_schema_version"),
        ),
        sa.CheckConstraint(
            "version_number >= 1", name=op.f("ck_visual_preview_specs_version_positive")
        ),
        sa.CheckConstraint(
            "node_count >= 0", name=op.f("ck_visual_preview_specs_node_count_nonnegative")
        ),
        sa.CheckConstraint(
            "byte_length BETWEEN 0 AND 65536",
            name=op.f("ck_visual_preview_specs_byte_length_limit"),
        ),
        sa.CheckConstraint(
            "max_depth_seen BETWEEN 0 AND 8", name=op.f("ck_visual_preview_specs_max_depth_limit")
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_visual_preview_specs_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_visual_preview_specs_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["architecture_node_id"],
            ["architecture_nodes.id"],
            name=op.f("fk_visual_preview_specs_architecture_node_id_architecture_nodes"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_visual_preview_specs_created_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_visual_preview_specs")),
        sa.UniqueConstraint("project_id", "route_path", "version_number", name="preview_route_ver"),
    )
    op.create_index(
        "ix_visual_preview_specs_workspace_project",
        "visual_preview_specs",
        ["workspace_id", "project_id"],
    )

    # 14. decisions
    op.create_table(
        "decisions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("external_key", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("options_json", jsonb, server_default=empty_arr, nullable=False),
        sa.Column("rationale", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("scope_impact", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("timeline_impact", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("cost_impact", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("dependency_impact", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("architecture_impact", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("affected_entities_json", jsonb, server_default=empty_obj, nullable=False),
        sa.Column("actor_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("actor_name", sa.String(length=160), nullable=False),
        sa.Column("actor_role", sa.String(length=64), nullable=False),
        sa.Column(
            "decided_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "status IN ('PROPOSED','ACCEPTED','EDITED','REJECTED')",
            name=op.f("ck_decisions_valid_decision_status"),
        ),
        sa.CheckConstraint(
            "char_length(actor_name) >= 1", name=op.f("ck_decisions_actor_name_nonempty")
        ),
        sa.CheckConstraint(
            "char_length(actor_role) >= 1", name=op.f("ck_decisions_actor_role_nonempty")
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_decisions_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_decisions_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["actor_user_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_decisions_actor_user_id_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_decisions")),
        sa.UniqueConstraint("project_id", "external_key", name="project_decision_key"),
    )
    op.create_index("ix_decisions_workspace_project", "decisions", ["workspace_id", "project_id"])
    op.create_foreign_key(
        "fk_requirements_approved_by_decision_id",
        "requirements",
        "decisions",
        ["approved_by_decision_id"],
        ["id"],
        ondelete="SET NULL",
    )

    # 15. blueprint_versions
    op.create_table(
        "blueprint_versions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("parent_version_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("restored_from_version_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column(
            "schema_version",
            sa.String(length=64),
            server_default=sa.text("'precision-blueprint-v1'"),
            nullable=False,
        ),
        sa.Column("snapshot_json", jsonb, nullable=False),
        sa.Column("change_summary", sa.String(length=500), nullable=False),
        sa.Column("change_reason", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("actor_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("actor_name", sa.String(length=160), nullable=False),
        sa.Column("read_only", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "version_number >= 1", name=op.f("ck_blueprint_versions_version_positive")
        ),
        sa.CheckConstraint(
            "read_only = true", name=op.f("ck_blueprint_versions_must_be_read_only")
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_blueprint_versions_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_blueprint_versions_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["parent_version_id"],
            ["blueprint_versions.id"],
            name=op.f("fk_blueprint_versions_parent_version_id_blueprint_versions"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["restored_from_version_id"],
            ["blueprint_versions.id"],
            name=op.f("fk_blueprint_versions_restored_from_version_id_blueprint_versions"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["actor_user_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_blueprint_versions_actor_user_id_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_blueprint_versions")),
        sa.UniqueConstraint("project_id", "version_number", name="project_blueprint_ver"),
    )
    op.create_index(
        "ix_blueprint_versions_workspace_project",
        "blueprint_versions",
        ["workspace_id", "project_id"],
    )
    op.create_foreign_key(
        "fk_projects_current_blueprint_version_id",
        "projects",
        "blueprint_versions",
        ["current_blueprint_version_id"],
        ["id"],
        ondelete="SET NULL",
    )

    # 16. blueprint_links
    op.create_table(
        "blueprint_links",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("blueprint_version_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("entity_type", sa.String(length=32), nullable=False),
        sa.Column("entity_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("relationship", sa.String(length=24), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "entity_type IN ('REQUIREMENT','EVIDENCE_SPAN','CLARIFICATION',"
            "'ARCHITECTURE_NODE','DECISION','DELIVERABLE','VISUAL_SPEC')",
            name=op.f("ck_blueprint_links_valid_entity_type"),
        ),
        sa.CheckConstraint(
            "relationship IN ('INCLUDES','DEPENDS_ON','PROPOSED_IN','APPROVED_BY')",
            name=op.f("ck_blueprint_links_valid_relationship"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_blueprint_links_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_blueprint_links_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["blueprint_version_id"],
            ["blueprint_versions.id"],
            name=op.f("fk_blueprint_links_blueprint_version_id_blueprint_versions"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_blueprint_links")),
        sa.UniqueConstraint(
            "blueprint_version_id",
            "entity_type",
            "entity_id",
            "relationship",
            name="blueprint_entity_link",
        ),
    )
    op.create_index(
        "ix_blueprint_links_workspace_version",
        "blueprint_links",
        ["workspace_id", "blueprint_version_id"],
    )

    # 17. briefs
    op.create_table(
        "briefs",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("blueprint_version_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column(
            "status", sa.String(length=16), server_default=sa.text("'DRAFT'"), nullable=False
        ),
        sa.Column("read_only", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("restored_from_brief_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("approved_by", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint("version_number >= 1", name=op.f("ck_briefs_version_positive")),
        sa.CheckConstraint(
            "status IN ('DRAFT','REVIEW','APPROVED','SUPERSEDED')",
            name=op.f("ck_briefs_valid_brief_status"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_briefs_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_briefs_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["blueprint_version_id"],
            ["blueprint_versions.id"],
            name=op.f("fk_briefs_blueprint_version_id_blueprint_versions"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["restored_from_brief_id"],
            ["briefs.id"],
            name=op.f("fk_briefs_restored_from_brief_id_briefs"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_briefs_created_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["approved_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_briefs_approved_by_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_briefs")),
        sa.UniqueConstraint("project_id", "version_number", name="project_brief_ver"),
    )
    op.create_index("ix_briefs_workspace_project", "briefs", ["workspace_id", "project_id"])

    # 18. brief_sections
    op.create_table(
        "brief_sections",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("brief_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("section_key", sa.String(length=64), nullable=False),
        sa.Column("section_title", sa.String(length=200), nullable=False),
        sa.Column("section_order", sa.Integer(), nullable=False),
        sa.Column("content_markdown", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("approved_content_markdown", sa.Text(), nullable=True),
        sa.Column("manually_edited", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("updated_by", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint("section_order >= 1", name=op.f("ck_brief_sections_order_positive")),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_brief_sections_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_brief_sections_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["brief_id"],
            ["briefs.id"],
            name=op.f("fk_brief_sections_brief_id_briefs"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["updated_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_brief_sections_updated_by_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_brief_sections")),
        sa.UniqueConstraint("brief_id", "section_key", name="brief_section_key"),
    )
    op.create_index(
        "ix_brief_sections_workspace_brief", "brief_sections", ["workspace_id", "brief_id"]
    )

    # 19. deliverables
    op.create_table(
        "deliverables",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("external_key", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("description", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column(
            "approval_state",
            sa.String(length=16),
            server_default=sa.text("'PROPOSED'"),
            nullable=False,
        ),
        sa.Column(
            "priority", sa.String(length=16), server_default=sa.text("'MEDIUM'"), nullable=False
        ),
        sa.Column(
            "status", sa.String(length=16), server_default=sa.text("'NOT_STARTED'"), nullable=False
        ),
        sa.Column("completed", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("related_requirement_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("approved_by_decision_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("depends_on_ids", jsonb, server_default=empty_arr, nullable=False),
        sa.Column("notes", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "approval_state IN ('APPROVED','PROPOSED')",
            name=op.f("ck_deliverables_valid_approval_state"),
        ),
        sa.CheckConstraint(
            "priority IN ('HIGH','MEDIUM','LOW')", name=op.f("ck_deliverables_valid_priority")
        ),
        sa.CheckConstraint(
            "status IN ('NOT_STARTED','IN_PROGRESS','COMPLETED','BLOCKED')",
            name=op.f("ck_deliverables_valid_deliverable_status"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_deliverables_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_deliverables_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["related_requirement_id"],
            ["requirements.id"],
            name=op.f("fk_deliverables_related_requirement_id_requirements"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["approved_by_decision_id"],
            ["decisions.id"],
            name=op.f("fk_deliverables_approved_by_decision_id_decisions"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_deliverables")),
        sa.UniqueConstraint("project_id", "external_key", name="project_deliverable_key"),
    )
    op.create_index(
        "ix_deliverables_workspace_project", "deliverables", ["workspace_id", "project_id"]
    )

    # 20. export_artifacts
    op.create_table(
        "export_artifacts",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("blueprint_version_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("brief_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("export_format", sa.String(length=16), nullable=False),
        sa.Column("storage_object_key", sa.String(length=512), nullable=True),
        sa.Column("content_sha256", sa.String(length=64), nullable=True),
        sa.Column("byte_size", sa.BigInteger(), nullable=True),
        sa.Column(
            "status", sa.String(length=16), server_default=sa.text("'PENDING'"), nullable=False
        ),
        sa.Column("sharing_metadata_json", jsonb, server_default=empty_obj, nullable=False),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "export_format IN ('MARKDOWN','JSON','PDF','DOCX')",
            name=op.f("ck_export_artifacts_valid_format"),
        ),
        sa.CheckConstraint(
            "status IN ('PENDING','READY','FAILED','EXPIRED')",
            name=op.f("ck_export_artifacts_valid_status"),
        ),
        sa.CheckConstraint(
            "byte_size IS NULL OR byte_size >= 0",
            name=op.f("ck_export_artifacts_byte_size_nonnegative"),
        ),
        sa.CheckConstraint(
            "storage_object_key IS NULL OR (storage_object_key NOT LIKE '/%' "
            "AND storage_object_key NOT LIKE '%..%' AND storage_object_key NOT LIKE '%\\\\%' "
            "AND storage_object_key NOT LIKE '%:%')",
            name=op.f("ck_export_artifacts_safe_export_storage_key"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_export_artifacts_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_export_artifacts_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["blueprint_version_id"],
            ["blueprint_versions.id"],
            name=op.f("fk_export_artifacts_blueprint_version_id_blueprint_versions"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["brief_id"],
            ["briefs.id"],
            name=op.f("fk_export_artifacts_brief_id_briefs"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_export_artifacts_created_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_export_artifacts")),
    )
    op.create_index(
        "ix_export_artifacts_workspace_project", "export_artifacts", ["workspace_id", "project_id"]
    )

    # 21. entity_versions
    op.create_table(
        "entity_versions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("entity_type", sa.String(length=24), nullable=False),
        sa.Column("entity_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("parent_version_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("restored_from_version_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("snapshot_json", jsonb, nullable=False),
        sa.Column("change_summary", sa.String(length=500), nullable=False),
        sa.Column("change_reason", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("actor_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("actor_name", sa.String(length=160), nullable=False),
        sa.Column("read_only", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "entity_type IN ('PROJECT','REQUIREMENT','BLUEPRINT','BRIEF','VISUAL_SPEC')",
            name=op.f("ck_entity_versions_valid_entity_type"),
        ),
        sa.CheckConstraint("version_number >= 1", name=op.f("ck_entity_versions_version_positive")),
        sa.CheckConstraint("read_only = true", name=op.f("ck_entity_versions_must_be_read_only")),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_entity_versions_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_entity_versions_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["parent_version_id"],
            ["entity_versions.id"],
            name=op.f("fk_entity_versions_parent_version_id_entity_versions"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["restored_from_version_id"],
            ["entity_versions.id"],
            name=op.f("fk_entity_versions_restored_from_version_id_entity_versions"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["actor_user_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_entity_versions_actor_user_id_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_entity_versions")),
        sa.UniqueConstraint("entity_type", "entity_id", "version_number", name="entity_ver_unique"),
    )
    op.create_index(
        "ix_entity_versions_workspace_project", "entity_versions", ["workspace_id", "project_id"]
    )

    # 22. activity_events
    op.create_table(
        "activity_events",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("actor_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("category", sa.String(length=24), nullable=False),
        sa.Column("action", sa.String(length=64), nullable=False),
        sa.Column("entity_type", sa.String(length=32), nullable=False),
        sa.Column("entity_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("summary", sa.String(length=500), nullable=False),
        sa.Column("metadata_json", jsonb, server_default=empty_obj, nullable=False),
        sa.Column("request_id", sa.String(length=128), nullable=True),
        sa.Column(
            "occurred_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "category IN ('PROFILE','WORKSPACE','PROJECT','SOURCE','REQUIREMENT',"
            "'CLARIFICATION','ARCHITECTURE','PREVIEW','DECISION','BLUEPRINT',"
            "'BRIEF','DELIVERABLE','EXPORT','VERSION')",
            name=op.f("ck_activity_events_valid_category"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_activity_events_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_activity_events_project_id_projects"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["actor_user_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_activity_events_actor_user_id_user_profiles"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_activity_events")),
    )
    op.create_index(
        "ix_activity_events_workspace_time", "activity_events", ["workspace_id", "occurred_at"]
    )
    op.create_index(
        "ix_activity_events_project_time", "activity_events", ["project_id", "occurred_at"]
    )

    # Helper for editor/admin RBAC inside RLS policies (one statement per op.execute for asyncpg).
    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.precision_is_workspace_writer(target_workspace_id uuid)
        RETURNS boolean
        LANGUAGE sql
        STABLE
        SECURITY DEFINER
        SET search_path = public
        AS $$
            SELECT EXISTS (
                SELECT 1
                FROM public.workspace_memberships m
                WHERE m.workspace_id = target_workspace_id
                  AND m.user_id = public.precision_current_user_id()
                  AND m.role IN ('OWNER', 'ADMIN', 'EDITOR')
            );
        $$
        """
    )
    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.precision_block_immutable_mutation()
        RETURNS trigger
        LANGUAGE plpgsql
        SET search_path = public
        AS $$
        BEGIN
            RAISE EXCEPTION
                'Precision immutable record cannot be modified or deleted (table=%)', TG_TABLE_NAME
                USING ERRCODE = 'check_violation';
        END;
        $$
        """
    )
    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.precision_protect_source_request_text()
        RETURNS trigger
        LANGUAGE plpgsql
        SET search_path = public
        AS $$
        BEGIN
            IF NEW.original_text IS DISTINCT FROM OLD.original_text
               OR NEW.content_sha256 IS DISTINCT FROM OLD.content_sha256 THEN
                RAISE EXCEPTION 'Original client request text is immutable and cannot be altered'
                    USING ERRCODE = 'check_violation';
            END IF;
            RETURN NEW;
        END;
        $$
        """
    )
    op.execute(
        "CREATE TRIGGER trg_source_requests_immutable_text "
        "BEFORE UPDATE ON public.source_requests "
        "FOR EACH ROW EXECUTE FUNCTION public.precision_protect_source_request_text()"
    )
    op.execute(
        "CREATE TRIGGER trg_source_requests_no_delete "
        "BEFORE DELETE ON public.source_requests "
        "FOR EACH ROW EXECUTE FUNCTION public.precision_block_immutable_mutation()"
    )
    op.execute(
        "CREATE TRIGGER trg_blueprint_versions_immutable "
        "BEFORE UPDATE OR DELETE ON public.blueprint_versions "
        "FOR EACH ROW EXECUTE FUNCTION public.precision_block_immutable_mutation()"
    )
    op.execute(
        "CREATE TRIGGER trg_entity_versions_immutable "
        "BEFORE UPDATE OR DELETE ON public.entity_versions "
        "FOR EACH ROW EXECUTE FUNCTION public.precision_block_immutable_mutation()"
    )
    op.execute(
        "CREATE TRIGGER trg_activity_events_immutable "
        "BEFORE UPDATE OR DELETE ON public.activity_events "
        "FOR EACH ROW EXECUTE FUNCTION public.precision_block_immutable_mutation()"
    )

    # Enable & force RLS on every new tenant-scoped table.
    for table in _CORE_TABLES:
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE public.{table} FORCE ROW LEVEL SECURITY")
        op.execute(
            f"CREATE POLICY {table}_select_member ON public.{table} "
            f"FOR SELECT USING (public.precision_is_workspace_member(workspace_id))"
        )

    # Workspace invitations: admin/owner manage.
    op.execute(
        "CREATE POLICY workspace_invitations_insert_admin ON public.workspace_invitations "
        "FOR INSERT WITH CHECK (public.precision_is_workspace_admin(workspace_id))"
    )
    op.execute(
        "CREATE POLICY workspace_invitations_update_admin ON public.workspace_invitations "
        "FOR UPDATE USING (public.precision_is_workspace_admin(workspace_id)) "
        "WITH CHECK (public.precision_is_workspace_admin(workspace_id))"
    )

    # Mutable writer tables: EDITOR/ADMIN/OWNER insert & update.
    for table in _WRITER_TABLES:
        op.execute(
            f"CREATE POLICY {table}_insert_writer ON public.{table} "
            f"FOR INSERT WITH CHECK (public.precision_is_workspace_writer(workspace_id))"
        )
        op.execute(
            f"CREATE POLICY {table}_update_writer ON public.{table} "
            f"FOR UPDATE "
            f"USING (public.precision_is_workspace_writer(workspace_id)) "
            f"WITH CHECK (public.precision_is_workspace_writer(workspace_id))"
        )

    # Immutable source_requests: insert by writer only; no update/delete policy.
    op.execute(
        """
        CREATE POLICY source_requests_insert_writer ON public.source_requests
            FOR INSERT WITH CHECK (public.precision_is_workspace_writer(workspace_id));
        """
    )

    # Append-only version & activity tables: insert by writer only; deny update/delete.
    for table in _APPEND_ONLY_TABLES:
        op.execute(
            f"CREATE POLICY {table}_insert_writer ON public.{table} "
            f"FOR INSERT WITH CHECK (public.precision_is_workspace_writer(workspace_id))"
        )
        op.execute(f"CREATE POLICY {table}_deny_update ON public.{table} FOR UPDATE USING (false)")
        op.execute(f"CREATE POLICY {table}_deny_delete ON public.{table} FOR DELETE USING (false)")

    # Admin/owner delete policies only on mutable tables.
    for table in _ADMIN_DELETE_TABLES:
        op.execute(
            f"CREATE POLICY {table}_delete_admin ON public.{table} "
            f"FOR DELETE USING (public.precision_is_workspace_admin(workspace_id))"
        )

    # Revoke anon grants on all new tables if anon role exists.
    table_list_sql = ", ".join(f"public.{t}" for t in _CORE_TABLES)
    op.execute(
        f"""
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                REVOKE ALL ON {table_list_sql} FROM anon;
            END IF;
        END $$;
        """  # noqa: S608
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_projects_current_blueprint_version_id",
        "projects",
        type_="foreignkey",
    )
    op.drop_constraint(
        "fk_requirements_approved_by_decision_id",
        "requirements",
        type_="foreignkey",
    )
    for table in reversed(_CORE_TABLES):
        op.drop_table(table)
    op.execute("DROP FUNCTION IF EXISTS public.precision_protect_source_request_text();")
    op.execute("DROP FUNCTION IF EXISTS public.precision_block_immutable_mutation();")
    op.execute("DROP FUNCTION IF EXISTS public.precision_is_workspace_writer(uuid);")
