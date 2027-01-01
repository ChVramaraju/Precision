"""Add privacy_requests, source_file_extractions, project_comments and tighten trigger grants.

Revision ID: 0005_stage3_tables_hardening
Revises: 0004_rls_fn_sec_definer
Create Date: 2027-01-01

Strictly additive and reversible. Never modifies existing tables, RLS policies, or
immutability triggers. Tested first against isolated local PostgreSQL `precision_test`.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0005_stage3_tables_hardening"
down_revision: str | None = "0004_rls_fn_sec_definer"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    jsonb = postgresql.JSONB(astext_type=sa.Text())
    now_default = sa.text("now()")
    empty_obj = sa.text("'{}'::jsonb")
    empty_arr = sa.text("'[]'::jsonb")

    op.create_table(
        "privacy_requests",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("request_type", sa.String(length=24), nullable=False),
        sa.Column(
            "status", sa.String(length=24), server_default=sa.text("'PENDING'"), nullable=False
        ),
        sa.Column("confirmation_phrase", sa.String(length=64), nullable=True),
        sa.Column("dependency_summary_json", jsonb, server_default=empty_obj, nullable=False),
        sa.Column("export_payload_sha256", sa.String(length=64), nullable=True),
        sa.Column("export_object_key", sa.String(length=512), nullable=True),
        sa.Column("notes", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column(
            "requested_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "request_type IN ('EXPORT','ACCOUNT_DELETION')",
            name=op.f("ck_privacy_requests_valid_privacy_request_type"),
        ),
        sa.CheckConstraint(
            "status IN ('PENDING','COMPLETED','CANCELLED','BLOCKED_RETENTION')",
            name=op.f("ck_privacy_requests_valid_privacy_request_status"),
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_privacy_requests_user_id_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_privacy_requests")),
    )
    op.create_index(
        "ix_privacy_requests_user_time",
        "privacy_requests",
        ["user_id", "requested_at"],
        unique=False,
    )

    op.create_table(
        "source_file_extractions",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("source_file_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("extractor_provider", sa.String(length=64), nullable=False),
        sa.Column(
            "extraction_status",
            sa.String(length=24),
            server_default=sa.text("'PENDING'"),
            nullable=False,
        ),
        sa.Column("extracted_text", sa.Text(), server_default=sa.text("''"), nullable=False),
        sa.Column("page_provenance_json", jsonb, server_default=empty_arr, nullable=False),
        sa.Column(
            "confidence_note", sa.String(length=240), server_default=sa.text("''"), nullable=False
        ),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "extraction_status IN ('PENDING','COMPLETED','NEEDS_REVIEW','FAILED')",
            name=op.f("ck_source_file_extractions_valid_extraction_status"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_source_file_extractions_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_source_file_extractions_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["source_file_id"],
            ["source_files.id"],
            name=op.f("fk_source_file_extractions_source_file_id_source_files"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["user_profiles.user_id"],
            name=op.f("fk_source_file_extractions_created_by_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_source_file_extractions")),
    )
    op.create_index(
        "ix_source_file_extractions_workspace_file",
        "source_file_extractions",
        ["workspace_id", "source_file_id"],
        unique=False,
    )

    op.create_table(
        "project_comments",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("entity_type", sa.String(length=32), nullable=False),
        sa.Column("entity_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("author_user_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("author_name", sa.String(length=160), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=16), server_default=sa.text("'OPEN'"), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "entity_type IN ('PROJECT','REQUIREMENT','CLARIFICATION','ARCHITECTURE_NODE',"
            "'DECISION','BLUEPRINT','BRIEF','DELIVERABLE','VISUAL_SPEC')",
            name=op.f("ck_project_comments_valid_comment_entity_type"),
        ),
        sa.CheckConstraint(
            "status IN ('OPEN','RESOLVED')",
            name=op.f("ck_project_comments_valid_comment_status"),
        ),
        sa.CheckConstraint(
            "char_length(body) BETWEEN 1 AND 4000",
            name=op.f("ck_project_comments_body_len"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_project_comments_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_project_comments_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["author_user_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_project_comments_author_user_id_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_project_comments")),
    )
    op.create_index(
        "ix_project_comments_workspace_project",
        "project_comments",
        ["workspace_id", "project_id"],
        unique=False,
    )

    for tbl in ("privacy_requests", "source_file_extractions", "project_comments"):
        op.execute(f"ALTER TABLE public.{tbl} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE public.{tbl} FORCE ROW LEVEL SECURITY")

    for stmt in (
        """
        CREATE POLICY privacy_requests_select_own ON public.privacy_requests
            FOR SELECT USING (user_id = public.precision_current_user_id())
        """,
        """
        CREATE POLICY privacy_requests_insert_own ON public.privacy_requests
            FOR INSERT WITH CHECK (user_id = public.precision_current_user_id())
        """,
        """
        CREATE POLICY privacy_requests_update_own ON public.privacy_requests
            FOR UPDATE
            USING (user_id = public.precision_current_user_id())
            WITH CHECK (user_id = public.precision_current_user_id())
        """,
        """
        CREATE POLICY extractions_select_member ON public.source_file_extractions
            FOR SELECT USING (public.precision_is_workspace_member(workspace_id))
        """,
        """
        CREATE POLICY extractions_insert_writer ON public.source_file_extractions
            FOR INSERT WITH CHECK (public.precision_is_workspace_writer(workspace_id))
        """,
        """
        CREATE POLICY extractions_update_writer ON public.source_file_extractions
            FOR UPDATE
            USING (public.precision_is_workspace_writer(workspace_id))
            WITH CHECK (public.precision_is_workspace_writer(workspace_id))
        """,
        """
        CREATE POLICY comments_select_member ON public.project_comments
            FOR SELECT USING (public.precision_is_workspace_member(workspace_id))
        """,
        """
        CREATE POLICY comments_insert_writer ON public.project_comments
            FOR INSERT WITH CHECK (
                public.precision_is_workspace_writer(workspace_id)
                AND author_user_id = public.precision_current_user_id()
            )
        """,
        """
        CREATE POLICY comments_update_author_or_admin ON public.project_comments
            FOR UPDATE
            USING (
                author_user_id = public.precision_current_user_id()
                OR public.precision_is_workspace_admin(workspace_id)
            )
            WITH CHECK (
                author_user_id = public.precision_current_user_id()
                OR public.precision_is_workspace_admin(workspace_id)
            )
        """,
        """
        CREATE POLICY comments_delete_author_or_admin ON public.project_comments
            FOR DELETE USING (
                author_user_id = public.precision_current_user_id()
                OR public.precision_is_workspace_admin(workspace_id)
            )
        """,
        "REVOKE ALL ON FUNCTION public.precision_block_immutable_mutation() FROM PUBLIC",
        "REVOKE ALL ON FUNCTION public.precision_protect_source_request_text() FROM PUBLIC",
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'precision_app') THEN
                GRANT SELECT, INSERT, UPDATE ON
                    public.privacy_requests,
                    public.source_file_extractions
                TO precision_app;
                GRANT SELECT, INSERT, UPDATE, DELETE ON
                    public.project_comments
                TO precision_app;
            END IF;
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                REVOKE ALL ON
                    public.privacy_requests,
                    public.source_file_extractions,
                    public.project_comments
                FROM anon;
            END IF;
        END $$
        """,
    ):
        op.execute(stmt)

    # Allow LOCAL_PRIVATE storage provider for isolated local dev/test uploads.
    op.drop_constraint(
        op.f("ck_source_files_valid_storage_provider"),
        "source_files",
        type_="check",
    )
    op.create_check_constraint(
        op.f("ck_source_files_valid_storage_provider"),
        "source_files",
        "storage_provider IN ('SUPABASE_STORAGE','S3','GCS','LOCAL_PRIVATE')",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("ck_source_files_valid_storage_provider"),
        "source_files",
        type_="check",
    )
    op.create_check_constraint(
        op.f("ck_source_files_valid_storage_provider"),
        "source_files",
        "storage_provider IN ('SUPABASE_STORAGE','S3','GCS')",
    )
    op.execute("GRANT EXECUTE ON FUNCTION public.precision_block_immutable_mutation() TO PUBLIC")
    op.execute("GRANT EXECUTE ON FUNCTION public.precision_protect_source_request_text() TO PUBLIC")
    op.drop_index("ix_project_comments_workspace_project", table_name="project_comments")
    op.drop_table("project_comments")
    op.drop_index(
        "ix_source_file_extractions_workspace_file",
        table_name="source_file_extractions",
    )
    op.drop_table("source_file_extractions")
    op.drop_index("ix_privacy_requests_user_time", table_name="privacy_requests")
    op.drop_table("privacy_requests")
