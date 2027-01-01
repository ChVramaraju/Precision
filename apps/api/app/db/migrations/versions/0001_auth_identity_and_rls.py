"""Initial authentication identity, workspace, membership, preference, and audit tables with RLS.

Revision ID: 0001_auth_identity_and_rls
Revises: None
Create Date: 2026-12-31

Portable design:
- On Supabase PostgreSQL, conditionally links user_id/created_by to auth.users(id) and uses
  COALESCE(auth.uid(), NULLIF(current_setting('app.current_user_id', true), '')::uuid).
- On plain PostgreSQL 18 (local/CI), enforces the exact same tables, constraints, and
  ENABLE/FORCE ROW LEVEL SECURITY policies using transaction-local app.current_user_id.
- Never stores passwords, password hashes, access/refresh tokens, or OAuth secrets.
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001_auth_identity_and_rls"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "user_profiles",
        sa.Column("user_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("display_name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=True),
        sa.Column("avatar_url", sa.String(length=500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "char_length(display_name) BETWEEN 1 AND 120",
            name=op.f("ck_user_profiles_display_name_len"),
        ),
        sa.CheckConstraint(
            "avatar_url IS NULL OR avatar_url LIKE 'https://%'",
            name=op.f("ck_user_profiles_avatar_url_https"),
        ),
        sa.PrimaryKeyConstraint("user_id", name=op.f("pk_user_profiles")),
    )
    op.create_index(op.f("ix_user_profiles_email"), "user_profiles", ["email"], unique=False)

    op.create_table(
        "user_preferences",
        sa.Column("user_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column(
            "theme", sa.String(length=16), server_default=sa.text("'system'"), nullable=False
        ),
        sa.Column("locale", sa.String(length=16), server_default=sa.text("'en'"), nullable=False),
        sa.Column(
            "email_notifications",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "theme IN ('system', 'dark', 'light')",
            name=op.f("ck_user_preferences_valid_theme"),
        ),
        sa.CheckConstraint(
            "char_length(locale) BETWEEN 2 AND 16",
            name=op.f("ck_user_preferences_valid_locale_len"),
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_user_preferences_user_id_user_profiles"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", name=op.f("pk_user_preferences")),
    )

    op.create_table(
        "workspaces",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("created_by", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("is_personal", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "char_length(name) BETWEEN 1 AND 160",
            name=op.f("ck_workspaces_name_len"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_workspaces")),
        sa.UniqueConstraint("slug", name=op.f("uq_workspaces_slug")),
    )
    op.create_index(op.f("ix_workspaces_created_by"), "workspaces", ["created_by"], unique=False)
    op.create_index(
        "uq_workspaces_personal_owner",
        "workspaces",
        ["created_by"],
        unique=True,
        postgresql_where=sa.text("is_personal = true"),
    )

    op.create_table(
        "workspace_memberships",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("role", sa.String(length=16), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "role IN ('OWNER', 'ADMIN', 'EDITOR', 'VIEWER')",
            name=op.f("ck_workspace_memberships_valid_role"),
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["user_profiles.user_id"],
            name=op.f("fk_workspace_memberships_user_id_user_profiles"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_workspace_memberships_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_workspace_memberships")),
        sa.UniqueConstraint(
            "workspace_id",
            "user_id",
            name=op.f("uq_workspace_memberships_workspace_user"),
        ),
    )
    op.create_index(
        "ix_workspace_memberships_user_id",
        "workspace_memberships",
        ["user_id"],
        unique=False,
    )

    op.create_table(
        "authentication_audit_events",
        sa.Column("id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("workspace_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("provider", sa.String(length=32), nullable=True),
        sa.Column("outcome", sa.String(length=16), nullable=False),
        sa.Column("request_id", sa.String(length=128), nullable=True),
        sa.Column(
            "occurred_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "outcome IN ('SUCCESS', 'DENIED', 'ERROR')",
            name=op.f("ck_authentication_audit_events_valid_outcome"),
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_authentication_audit_events_workspace_id_workspaces"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_authentication_audit_events")),
    )
    op.create_index(
        "ix_auth_audit_user_time",
        "authentication_audit_events",
        ["user_id", "occurred_at"],
        unique=False,
    )

    # Portable caller-UUID helper supporting Supabase auth.uid() AND transaction-local RLS context.
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1
                FROM information_schema.tables
                WHERE table_schema = 'auth' AND table_name = 'users'
            ) THEN
                ALTER TABLE public.user_profiles
                    ADD CONSTRAINT fk_user_profiles_auth_users
                    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
                ALTER TABLE public.workspaces
                    ADD CONSTRAINT fk_workspaces_auth_users
                    FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT;
                ALTER TABLE public.authentication_audit_events
                    ADD CONSTRAINT fk_auth_audit_auth_users
                    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
            END IF;

            IF EXISTS (
                SELECT 1
                FROM pg_proc p
                JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'auth' AND p.proname = 'uid'
            ) THEN
                EXECUTE $fn$
                    CREATE OR REPLACE FUNCTION public.precision_current_user_id()
                    RETURNS uuid
                    LANGUAGE sql
                    STABLE
                    AS $body$
                        SELECT COALESCE(
                            auth.uid(),
                            NULLIF(current_setting('app.current_user_id', true), '')::uuid
                        );
                    $body$;
                $fn$;
            ELSE
                EXECUTE $fn$
                    CREATE OR REPLACE FUNCTION public.precision_current_user_id()
                    RETURNS uuid
                    LANGUAGE sql
                    STABLE
                    AS $body$
                        SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid;
                    $body$;
                $fn$;
            END IF;
        END $$;
        """
    )

    # Helper to avoid RLS policy recursion when evaluating workspace membership.
    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.precision_is_workspace_member(target_workspace_id uuid)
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
            );
        $$
        """
    )
    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.precision_is_workspace_admin(target_workspace_id uuid)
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
                  AND m.role IN ('OWNER', 'ADMIN')
            );
        $$
        """
    )

    # Enable & force Row Level Security on all five identity tables.
    for table in (
        "user_profiles",
        "user_preferences",
        "workspaces",
        "workspace_memberships",
        "authentication_audit_events",
    ):
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE public.{table} FORCE ROW LEVEL SECURITY")

    policies = (
        """
        CREATE POLICY profiles_select_own ON public.user_profiles
            FOR SELECT USING (user_id = public.precision_current_user_id())
        """,
        """
        CREATE POLICY profiles_insert_own ON public.user_profiles
            FOR INSERT WITH CHECK (user_id = public.precision_current_user_id())
        """,
        """
        CREATE POLICY profiles_update_own ON public.user_profiles
            FOR UPDATE
            USING (user_id = public.precision_current_user_id())
            WITH CHECK (user_id = public.precision_current_user_id())
        """,
        """
        CREATE POLICY preferences_select_own ON public.user_preferences
            FOR SELECT USING (user_id = public.precision_current_user_id())
        """,
        """
        CREATE POLICY preferences_insert_own ON public.user_preferences
            FOR INSERT WITH CHECK (user_id = public.precision_current_user_id())
        """,
        """
        CREATE POLICY preferences_update_own ON public.user_preferences
            FOR UPDATE
            USING (user_id = public.precision_current_user_id())
            WITH CHECK (user_id = public.precision_current_user_id())
        """,
        """
        CREATE POLICY workspaces_select_member ON public.workspaces
            FOR SELECT USING (
                created_by = public.precision_current_user_id()
                OR public.precision_is_workspace_member(id)
            )
        """,
        """
        CREATE POLICY workspaces_insert_own ON public.workspaces
            FOR INSERT WITH CHECK (created_by = public.precision_current_user_id())
        """,
        """
        CREATE POLICY workspaces_update_admin ON public.workspaces
            FOR UPDATE
            USING (public.precision_is_workspace_admin(id))
            WITH CHECK (public.precision_is_workspace_admin(id))
        """,
        """
        CREATE POLICY memberships_select_self_or_admin ON public.workspace_memberships
            FOR SELECT USING (
                user_id = public.precision_current_user_id()
                OR public.precision_is_workspace_admin(workspace_id)
            )
        """,
        """
        CREATE POLICY memberships_insert_personal_owner_or_admin ON public.workspace_memberships
            FOR INSERT WITH CHECK (
                public.precision_is_workspace_admin(workspace_id)
                OR (
                    user_id = public.precision_current_user_id()
                    AND role = 'OWNER'
                    AND EXISTS (
                        SELECT 1 FROM public.workspaces w
                        WHERE w.id = workspace_id
                          AND w.created_by = public.precision_current_user_id()
                          AND w.is_personal = true
                    )
                )
            )
        """,
        """
        CREATE POLICY memberships_update_admin ON public.workspace_memberships
            FOR UPDATE
            USING (public.precision_is_workspace_admin(workspace_id))
            WITH CHECK (public.precision_is_workspace_admin(workspace_id))
        """,
        """
        CREATE POLICY memberships_delete_admin ON public.workspace_memberships
            FOR DELETE USING (public.precision_is_workspace_admin(workspace_id))
        """,
        """
        CREATE POLICY audit_deny_direct_select ON public.authentication_audit_events
            FOR SELECT USING (false)
        """,
        """
        CREATE POLICY audit_insert_self_only ON public.authentication_audit_events
            FOR INSERT WITH CHECK (
                public.precision_current_user_id() IS NOT NULL
                AND user_id = public.precision_current_user_id()
            )
        """,
        """
        CREATE POLICY audit_deny_update ON public.authentication_audit_events
            FOR UPDATE USING (false)
        """,
        """
        CREATE POLICY audit_deny_delete ON public.authentication_audit_events
            FOR DELETE USING (false)
        """,
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                REVOKE ALL ON public.user_profiles,
                    public.user_preferences,
                    public.workspaces,
                    public.workspace_memberships,
                    public.authentication_audit_events
                FROM anon;
            END IF;
        END $$
        """,
    )
    for stmt in policies:
        op.execute(stmt)


def downgrade() -> None:
    op.drop_index("ix_auth_audit_user_time", table_name="authentication_audit_events")
    op.drop_table("authentication_audit_events")
    op.drop_index("ix_workspace_memberships_user_id", table_name="workspace_memberships")
    op.drop_table("workspace_memberships")
    op.drop_index("uq_workspaces_personal_owner", table_name="workspaces")
    op.drop_index(op.f("ix_workspaces_created_by"), table_name="workspaces")
    op.drop_table("workspaces")
    op.drop_table("user_preferences")
    op.drop_index(op.f("ix_user_profiles_email"), table_name="user_profiles")
    op.drop_table("user_profiles")
    op.execute("DROP FUNCTION IF EXISTS public.precision_is_workspace_admin(uuid);")
    op.execute("DROP FUNCTION IF EXISTS public.precision_is_workspace_member(uuid);")
    op.execute("DROP FUNCTION IF EXISTS public.precision_current_user_id();")
