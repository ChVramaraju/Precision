"""Add persisted Priya assistant conversations and messages with strict RLS.

Revision ID: 0006_priya_conversations
Revises: 0005_stage3_tables_hardening
Create Date: 2027-01-01

Strictly additive and reversible. Tested on PostgreSQL 17 and PostgreSQL 18.
Every conversation is scoped to BOTH workspace membership AND owning user_id so
private assistant threads never leak across tenants or sibling members.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0006_priya_conversations"
down_revision: str | None = "0005_stage3_tables_hardening"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    jsonb = postgresql.JSONB(astext_type=sa.Text())
    now_default = sa.text("now()")
    empty_arr = sa.text("'[]'::jsonb")

    op.create_table(
        "assistant_conversations",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("project_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "title",
            sa.String(length=160),
            server_default=sa.text("'Priya Conversation'"),
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.String(length=16),
            server_default=sa.text("'ACTIVE'"),
            nullable=False,
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "status IN ('ACTIVE','ARCHIVED')",
            name=op.f("ck_assistant_conversations_valid_conv_status"),
        ),
        sa.CheckConstraint(
            "char_length(title) BETWEEN 1 AND 160",
            name=op.f("ck_assistant_conversations_title_len"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_assistant_conversations_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_assistant_conversations_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_assistant_conversations_user_id_user_profiles"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_assistant_conversations")),
    )
    op.create_index(
        "ix_assistant_conversations_owner_project",
        "assistant_conversations",
        ["workspace_id", "project_id", "user_id", "updated_at"],
        unique=False,
    )

    op.create_table(
        "assistant_messages",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("conversation_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("role", sa.String(length=16), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column(
            "mode",
            sa.String(length=40),
            server_default=sa.text("'user_input'"),
            nullable=False,
        ),
        sa.Column("provider", sa.String(length=64), nullable=True),
        sa.Column("model", sa.String(length=80), nullable=True),
        sa.Column("citations_json", jsonb, server_default=empty_arr, nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=now_default, nullable=False
        ),
        sa.CheckConstraint(
            "role IN ('USER','ASSISTANT')",
            name=op.f("ck_assistant_messages_valid_msg_role"),
        ),
        sa.CheckConstraint(
            "mode IN ('user_input','live_llm','context_grounded_fallback','system_notice')",
            name=op.f("ck_assistant_messages_valid_msg_mode"),
        ),
        sa.CheckConstraint(
            "char_length(content) BETWEEN 1 AND 12000",
            name=op.f("ck_assistant_messages_content_len"),
        ),
        sa.ForeignKeyConstraint(
            ["conversation_id"],
            ["assistant_conversations.id"],
            name=op.f("fk_assistant_messages_conversation_id_assistant_conversations"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_assistant_messages_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_assistant_messages")),
    )
    op.create_index(
        "ix_assistant_messages_conv_time",
        "assistant_messages",
        ["conversation_id", "created_at"],
        unique=False,
    )

    for tbl in ("assistant_conversations", "assistant_messages"):
        op.execute(f"ALTER TABLE public.{tbl} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE public.{tbl} FORCE ROW LEVEL SECURITY")

    for stmt in (
        """
        CREATE POLICY assistant_conv_select_own ON public.assistant_conversations
            FOR SELECT USING (
                user_id = public.precision_current_user_id()
                AND public.precision_is_workspace_member(workspace_id)
            )
        """,
        """
        CREATE POLICY assistant_conv_insert_own ON public.assistant_conversations
            FOR INSERT WITH CHECK (
                user_id = public.precision_current_user_id()
                AND public.precision_is_workspace_member(workspace_id)
            )
        """,
        """
        CREATE POLICY assistant_conv_update_own ON public.assistant_conversations
            FOR UPDATE
            USING (
                user_id = public.precision_current_user_id()
                AND public.precision_is_workspace_member(workspace_id)
            )
            WITH CHECK (
                user_id = public.precision_current_user_id()
                AND public.precision_is_workspace_member(workspace_id)
            )
        """,
        """
        CREATE POLICY assistant_conv_delete_own ON public.assistant_conversations
            FOR DELETE USING (
                user_id = public.precision_current_user_id()
                AND public.precision_is_workspace_member(workspace_id)
            )
        """,
        """
        CREATE POLICY assistant_msg_select_own ON public.assistant_messages
            FOR SELECT USING (
                EXISTS (
                    SELECT 1 FROM public.assistant_conversations c
                    WHERE c.id = assistant_messages.conversation_id
                      AND c.user_id = public.precision_current_user_id()
                      AND public.precision_is_workspace_member(c.workspace_id)
                )
            )
        """,
        """
        CREATE POLICY assistant_msg_insert_own ON public.assistant_messages
            FOR INSERT WITH CHECK (
                EXISTS (
                    SELECT 1 FROM public.assistant_conversations c
                    WHERE c.id = assistant_messages.conversation_id
                      AND c.workspace_id = assistant_messages.workspace_id
                      AND c.user_id = public.precision_current_user_id()
                      AND public.precision_is_workspace_member(c.workspace_id)
                )
            )
        """,
        """
        CREATE POLICY assistant_msg_delete_own ON public.assistant_messages
            FOR DELETE USING (
                EXISTS (
                    SELECT 1 FROM public.assistant_conversations c
                    WHERE c.id = assistant_messages.conversation_id
                      AND c.user_id = public.precision_current_user_id()
                      AND public.precision_is_workspace_member(c.workspace_id)
                )
            )
        """,
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'precision_app') THEN
                GRANT SELECT, INSERT, UPDATE, DELETE ON
                    public.assistant_conversations,
                    public.assistant_messages
                TO precision_app;
            END IF;
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                REVOKE ALL ON
                    public.assistant_conversations,
                    public.assistant_messages
                FROM anon;
            END IF;
        END $$
        """,
    ):
        op.execute(stmt)


def downgrade() -> None:
    op.drop_index("ix_assistant_messages_conv_time", table_name="assistant_messages")
    op.drop_table("assistant_messages")
    op.drop_index(
        "ix_assistant_conversations_owner_project",
        table_name="assistant_conversations",
    )
    op.drop_table("assistant_conversations")
