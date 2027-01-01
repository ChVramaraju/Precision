"""Dedicated NOBYPASSRLS runtime role (precision_app) and least-privilege grants.

Revision ID: 0003_app_role_hardening
Revises: 0002_precision_core_rls
Create Date: 2027-01-01

Each op.execute() runs a single SQL statement so asyncpg executes cleanly.
Creates `precision_app` WITHOUT any password in SQL (set password out-of-band).
Preserves all 17 identity RLS policies and all 0002 core policies unchanged.
Never revokes permissions from Supabase-managed roles (postgres, service_role, authenticator).
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "0003_app_role_hardening"
down_revision: str | None = "0002_precision_core_rls"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_ALL_TABLES_SQL = (
    "public.user_profiles, public.user_preferences, public.workspaces, "
    "public.workspace_memberships, public.authentication_audit_events, "
    "public.workspace_invitations, public.projects, public.source_requests, "
    "public.source_files, public.analysis_runs, public.requirements, "
    "public.evidence_spans, public.requirement_gaps, public.requirement_dependencies, "
    "public.clarification_questions, public.architecture_nodes, public.architecture_edges, "
    "public.visual_preview_specs, public.decisions, public.blueprint_versions, "
    "public.blueprint_links, public.briefs, public.brief_sections, "
    "public.deliverables, public.export_artifacts, public.entity_versions, "
    "public.activity_events"
)

_SELECT_INSERT_UPDATE_TABLES_SQL = (
    "public.user_profiles, public.user_preferences, public.workspaces, "
    "public.source_files, public.analysis_runs, public.evidence_spans, "
    "public.decisions, public.blueprint_links, public.briefs, "
    "public.brief_sections, public.export_artifacts"
)

_CRUD_TABLES_SQL = (
    "public.workspace_memberships, public.workspace_invitations, public.projects, "
    "public.requirements, public.requirement_gaps, public.requirement_dependencies, "
    "public.clarification_questions, public.architecture_nodes, public.architecture_edges, "
    "public.visual_preview_specs, public.deliverables"
)

_APPEND_ONLY_READ_INSERT_SQL = (
    "public.source_requests, public.blueprint_versions, "
    "public.entity_versions, public.activity_events"
)

_HELPER_FUNCTIONS: tuple[str, ...] = (
    "public.precision_current_user_id()",
    "public.precision_is_workspace_member(uuid)",
    "public.precision_is_workspace_admin(uuid)",
    "public.precision_is_workspace_writer(uuid)",
)


def upgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'precision_app') THEN
                CREATE ROLE precision_app
                    LOGIN
                    NOSUPERUSER
                    NOCREATEDB
                    NOCREATEROLE
                    NOINHERIT
                    NOREPLICATION
                    NOBYPASSRLS;
            END IF;
        END $$;
        """
    )

    op.execute("GRANT USAGE ON SCHEMA public TO precision_app")
    op.execute(f"REVOKE ALL ON {_ALL_TABLES_SQL} FROM precision_app")
    op.execute(
        f"GRANT SELECT, INSERT, UPDATE ON {_SELECT_INSERT_UPDATE_TABLES_SQL} TO precision_app"
    )
    op.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON {_CRUD_TABLES_SQL} TO precision_app")
    op.execute(f"GRANT SELECT, INSERT ON {_APPEND_ONLY_READ_INSERT_SQL} TO precision_app")
    op.execute("GRANT INSERT ON public.authentication_audit_events TO precision_app")

    # Harden Supabase `authenticated` and `anon` roles only when present.
    op.execute(
        f"""
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                REVOKE TRUNCATE, TRIGGER, REFERENCES ON {_ALL_TABLES_SQL} FROM authenticated;
                REVOKE DELETE ON
                    public.user_profiles,
                    public.user_preferences,
                    public.workspaces,
                    public.source_requests,
                    public.blueprint_versions,
                    public.entity_versions,
                    public.activity_events
                FROM authenticated;
                REVOKE UPDATE ON
                    public.source_requests,
                    public.blueprint_versions,
                    public.entity_versions,
                    public.activity_events
                FROM authenticated;
                REVOKE ALL ON public.authentication_audit_events FROM authenticated;
            END IF;

            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                REVOKE ALL ON {_ALL_TABLES_SQL} FROM anon;
            END IF;
        END $$;
        """  # noqa: S608
    )

    for fn_sig in _HELPER_FUNCTIONS:
        op.execute(f"REVOKE ALL ON FUNCTION {fn_sig} FROM PUBLIC")
        op.execute(f"GRANT EXECUTE ON FUNCTION {fn_sig} TO precision_app")
        op.execute(
            f"""
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                    GRANT EXECUTE ON FUNCTION {fn_sig} TO authenticated;
                END IF;
            END $$;
            """  # noqa: S608
        )


def downgrade() -> None:
    for fn_sig in _HELPER_FUNCTIONS:
        op.execute(f"GRANT EXECUTE ON FUNCTION {fn_sig} TO PUBLIC")

    op.execute(f"REVOKE ALL ON {_ALL_TABLES_SQL} FROM precision_app")
    op.execute("REVOKE USAGE ON SCHEMA public FROM precision_app")
    op.execute(
        f"""
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
                    ON {_ALL_TABLES_SQL} TO authenticated;
            END IF;
        END $$;
        """  # noqa: S608
    )
