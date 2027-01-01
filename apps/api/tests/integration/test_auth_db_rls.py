"""Real PostgreSQL + RLS isolation tests (executed ONLY against dedicated TEST_DATABASE_URL).

Never points at personal or production databases. Skips honestly if TEST_DATABASE_URL is unset.
"""

from __future__ import annotations

import asyncio
import os
import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.db.models.auth_identity import (
    AuthenticationAuditEvent,
    UserProfile,
    Workspace,
    WorkspaceMembership,
)
from app.db.session import apply_rls_user_context
from app.repositories.auth_sqlalchemy import SqlAlchemyAuthProfileRepository

pytestmark = pytest.mark.postgres


def _require_test_dsn() -> str:
    dsn = os.getenv("TEST_DATABASE_URL", "").strip()
    if not dsn:
        pytest.skip("TEST_DATABASE_URL not configured; real PostgreSQL RLS test blocked.")
    if "precision_test" not in dsn and "test" not in dsn.lower():
        pytest.fail("Refusing to run destructive RLS tests on a non-test database URL.")
    return dsn


async def test_idempotent_concurrent_provisioning_and_rls_isolation() -> None:
    dsn = _require_test_dsn()
    engine = create_async_engine(dsn)
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    repo = SqlAlchemyAuthProfileRepository(session_factory)

    alice_id = str(uuid.uuid4())
    bob_id = str(uuid.uuid4())
    try:
        # Concurrent idempotent provisioning must produce exactly 1 profile & 1 personal workspace.
        await asyncio.gather(
            repo.ensure_provisioned(user_id=alice_id, email="alice@precision.test"),
            repo.ensure_provisioned(user_id=alice_id, email="alice@precision.test"),
        )
        await repo.ensure_provisioned(user_id=bob_id, email="bob@precision.test")

        alice_memberships = await repo.get_memberships(user_id=alice_id)
        bob_memberships = await repo.get_memberships(user_id=bob_id)
        assert len(alice_memberships) == 1
        assert len(bob_memberships) == 1
        alice_ws_id = alice_memberships[0].workspace_id

        # Unique membership violation test inside rolled-back transaction.
        with pytest.raises(IntegrityError):
            async with session_factory() as session, session.begin():
                await apply_rls_user_context(session, alice_id)
                session.add(
                    WorkspaceMembership(
                        id=uuid.uuid4(),
                        workspace_id=uuid.UUID(alice_ws_id),
                        user_id=uuid.UUID(alice_id),
                        role="OWNER",
                    )
                )

        # Real RLS tenant isolation check under non-bypass caller context.
        async with session_factory() as session, session.begin():
            await apply_rls_user_context(session, bob_id)
            visible_profiles = (
                (await session.execute(text("SELECT user_id FROM public.user_profiles")))
                .scalars()
                .all()
            )
            assert str(bob_id) in {str(v) for v in visible_profiles}
            assert str(alice_id) not in {str(v) for v in visible_profiles}

            visible_ws = (
                (await session.execute(text("SELECT id FROM public.workspaces"))).scalars().all()
            )
            assert alice_ws_id not in {str(v) for v in visible_ws}

            # precision_app intentionally lacks SELECT on authentication_audit_events (append-only).
            with pytest.raises(DBAPIError):
                async with session_factory() as s2, s2.begin():
                    await apply_rls_user_context(s2, bob_id)
                    await s2.execute(text("SELECT id FROM public.authentication_audit_events"))

        # Cross-tenant role escalation attempt must fail.
        with pytest.raises(DBAPIError):
            async with session_factory() as session, session.begin():
                await apply_rls_user_context(session, bob_id)
                await session.execute(
                    text(
                        "INSERT INTO public.workspace_memberships "
                        "(id, workspace_id, user_id, role) VALUES (:id, :ws, :uid, 'OWNER')"
                    ),
                    {"id": str(uuid.uuid4()), "ws": alice_ws_id, "uid": bob_id},
                )
    # Clean up only synthetic rows created during this test run using admin DSN if provided
    # (precision_app intentionally lacks DELETE on user_profiles/workspaces/audit).
    finally:
        _ = (UserProfile, Workspace, AuthenticationAuditEvent)
        admin_dsn = os.getenv("TEST_ADMIN_DATABASE_URL", "").strip() or dsn
        cleanup_engine = create_async_engine(admin_dsn)
        cleanup_sf = async_sessionmaker(
            bind=cleanup_engine, class_=AsyncSession, expire_on_commit=False
        )
        try:
            async with cleanup_sf() as session, session.begin():
                await session.execute(
                    text("DELETE FROM public.workspace_memberships WHERE user_id IN (:a, :b)"),
                    {"a": uuid.UUID(alice_id), "b": uuid.UUID(bob_id)},
                )
                await session.execute(
                    text("DELETE FROM public.workspaces WHERE created_by IN (:a, :b)"),
                    {"a": uuid.UUID(alice_id), "b": uuid.UUID(bob_id)},
                )
                await session.execute(
                    text("DELETE FROM public.user_profiles WHERE user_id IN (:a, :b)"),
                    {"a": uuid.UUID(alice_id), "b": uuid.UUID(bob_id)},
                )
        finally:
            await cleanup_engine.dispose()
        await engine.dispose()
