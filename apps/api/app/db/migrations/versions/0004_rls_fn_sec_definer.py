"""Harden precision_current_user_id for NOBYPASSRLS runtime role and lock alembic_version.

Revision ID: 0004_rls_fn_sec_definer
Revises: 0003_app_role_hardening
Create Date: 2027-01-01

Never modifies historical 0001/0002/0003 migrations.
Why: `precision_app` intentionally has NO access to Supabase's `auth` schema.
Because `precision_current_user_id()` calls `auth.uid()` on Supabase, making it
`SECURITY DEFINER` with pinned `search_path = public, auth` lets RLS policies
evaluate `auth.uid()` / `app.current_user_id` cleanly without granting `precision_app`
direct access to `auth.*`.
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "0004_rls_fn_sec_definer"
down_revision: str | None = "0003_app_role_hardening"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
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
                    SECURITY DEFINER
                    SET search_path = public, auth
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
                    SECURITY DEFINER
                    SET search_path = public
                    AS $body$
                        SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid;
                    $body$;
                $fn$;
            END IF;
        END $$;
        """
    )

    op.execute("REVOKE ALL ON FUNCTION public.precision_current_user_id() FROM PUBLIC")
    op.execute("GRANT EXECUTE ON FUNCTION public.precision_current_user_id() TO precision_app")
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                GRANT EXECUTE ON FUNCTION public.precision_current_user_id() TO authenticated;
            END IF;
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                REVOKE ALL ON public.alembic_version FROM anon;
            END IF;
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
                REVOKE ALL ON public.alembic_version FROM authenticated;
            END IF;
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres') THEN
                GRANT precision_app TO postgres;
            END IF;
        END $$;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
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
