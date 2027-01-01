"""Real PostgreSQL integration tests for Precision core schema, immutability, and RLS.

Run ONLY against an isolated dedicated test database (TEST_DATABASE_URL containing 'test').
Never runs against Precision-dev or production databases.
"""

from __future__ import annotations

import os
import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.domain.enums import RequirementState
from app.repositories.auth_sqlalchemy import SqlAlchemyAuthProfileRepository
from app.repositories.precision_sqlalchemy import SqlAlchemyPrecisionRepository
from app.schemas.precision import (
    BlueprintCreateRequest,
    BriefCreateRequest,
    ProjectCreateRequest,
    RequirementCreateRequest,
    VersionRestoreRequest,
)

pytestmark = pytest.mark.postgres


def _require_test_dsn() -> str:
    dsn = os.getenv("TEST_DATABASE_URL", "").strip()
    if not dsn:
        pytest.skip("TEST_DATABASE_URL not configured; Precision core PG test blocked.")
    if "precision_test" not in dsn and "test" not in dsn.lower():
        pytest.fail("Refusing to run destructive tests on a non-test database URL.")
    return dsn


async def test_core_domain_crud_immutability_and_cross_tenant_rls() -> None:
    dsn = _require_test_dsn()
    engine = create_async_engine(dsn)
    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    auth_repo = SqlAlchemyAuthProfileRepository(session_factory)
    repo = SqlAlchemyPrecisionRepository(session_factory)

    alice_id = str(uuid.uuid4())
    bob_id = str(uuid.uuid4())
    try:
        await auth_repo.ensure_provisioned(user_id=alice_id, email="alice-core@precision.test")
        await auth_repo.ensure_provisioned(user_id=bob_id, email="bob-core@precision.test")

        alice_ws = (await auth_repo.get_memberships(user_id=alice_id))[0].workspace_id
        bob_ws = (await auth_repo.get_memberships(user_id=bob_id))[0].workspace_id

        project = await repo.create_project(
            user_id=alice_id,
            workspace_id=alice_ws,
            payload=ProjectCreateRequest(
                name="College ERP",
                description="Test discovery project",
                original_request="Build student attendance and fee tracking.",
            ),
        )
        sources = await repo.list_source_requests(
            user_id=alice_id, workspace_id=alice_ws, project_id=project.id
        )
        assert len(sources) == 1
        assert sources[0].original_text == "Build student attendance and fee tracking."

        # Runtime role (precision_app) cannot mutate immutable source_requests.
        with pytest.raises(DBAPIError):
            async with session_factory() as session, session.begin():
                await session.execute(
                    text(
                        "UPDATE public.source_requests "
                        "SET original_text = 'tampered' WHERE id = :id"
                    ),
                    {"id": sources[0].id},
                )

        # Even owner/admin connection is blocked by immutability trigger (SQLSTATE 23514).
        admin_dsn = os.getenv("TEST_ADMIN_DATABASE_URL", "").strip()
        if admin_dsn:
            adm_eng = create_async_engine(admin_dsn)
            try:
                with pytest.raises(DBAPIError):
                    async with adm_eng.begin() as conn:
                        await conn.execute(
                            text(
                                "UPDATE public.source_requests "
                                "SET original_text = 'tampered' WHERE id = :id"
                            ),
                            {"id": uuid.UUID(sources[0].id)},
                        )
            finally:
                await adm_eng.dispose()

        # Create MISSING requirement + 9-section brief + immutable blueprint & restore
        req = await repo.create_requirement(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=project.id,
            payload=RequirementCreateRequest(
                external_key="REQ-001",
                title="SSO Provider",
                state=RequirementState.MISSING,
            ),
        )
        assert req.external_key == "REQ-001"

        brief = await repo.create_brief(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=project.id,
            payload=BriefCreateRequest(title="Discovery Brief"),
        )
        assert len(brief.sections) == 9

        bp1 = await repo.create_blueprint_version(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=project.id,
            payload=BlueprintCreateRequest(
                change_summary="Initial snapshot",
                snapshot_json={"requirements": ["REQ-001"]},
                actor_name="Alice",
            ),
        )
        bp2 = await repo.restore_blueprint_version(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=project.id,
            version_id=bp1.id,
            payload=VersionRestoreRequest(
                change_summary="Restored v1",
                change_reason="Rollback check",
                actor_name="Alice",
            ),
        )
        assert bp2.version_number == 3  # v1 auto-seeded on create_project, v2 manual, v3 restore
        assert bp2.restored_from_version_id == bp1.id

        # Bob cannot access Alice's project
        assert await repo.resolve_project_access(user_id=bob_id, project_id=project.id) is None
        bob_projects = await repo.list_projects(user_id=bob_id, workspace_id=bob_ws)
        assert all(p.id != project.id for p in bob_projects)
    finally:
        admin_dsn = os.getenv("TEST_ADMIN_DATABASE_URL", "").strip() or dsn
        cleanup_eng = create_async_engine(admin_dsn)
        try:
            async with cleanup_eng.begin() as conn:
                # Test database only: temporarily disable user immutability triggers inside tx
                # solely to remove synthetic rows created by this test run.
                if "precision_test" in admin_dsn:
                    for tbl in (
                        "source_requests",
                        "blueprint_versions",
                        "entity_versions",
                        "activity_events",
                    ):
                        await conn.execute(text(f"ALTER TABLE public.{tbl} DISABLE TRIGGER USER"))
                await conn.execute(
                    text("DELETE FROM public.workspace_memberships WHERE user_id IN (:a, :b)"),
                    {"a": uuid.UUID(alice_id), "b": uuid.UUID(bob_id)},
                )
                await conn.execute(
                    text("DELETE FROM public.workspaces WHERE created_by IN (:a, :b)"),
                    {"a": uuid.UUID(alice_id), "b": uuid.UUID(bob_id)},
                )
                await conn.execute(
                    text("DELETE FROM public.user_profiles WHERE user_id IN (:a, :b)"),
                    {"a": uuid.UUID(alice_id), "b": uuid.UUID(bob_id)},
                )
                if "precision_test" in admin_dsn:
                    for tbl in (
                        "source_requests",
                        "blueprint_versions",
                        "entity_versions",
                        "activity_events",
                    ):
                        await conn.execute(text(f"ALTER TABLE public.{tbl} ENABLE TRIGGER USER"))
        finally:
            await cleanup_eng.dispose()
        await engine.dispose()
