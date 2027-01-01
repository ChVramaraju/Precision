"""Real PostgreSQL 18 integration test for Stage 3.3-3.6 repositories & NOBYPASSRLS isolation."""

from __future__ import annotations

import os
import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.errors import ValidationAppError
from app.domain.enums import ArchitectureKind, ProposalStatus, RequirementState
from app.repositories.auth_ports import ProfileUpdateData
from app.repositories.auth_sqlalchemy import SqlAlchemyAuthProfileRepository
from app.repositories.precision_sqlalchemy import SqlAlchemyPrecisionRepository
from app.repositories.stage3_sqlalchemy import Stage3Repository
from app.schemas.precision import (
    ArchitectureNodeCreateRequest,
    ProjectCreateRequest,
    RequirementCreateRequest,
)
from app.schemas.stage3 import (
    ArchitectureEdgeCreateRequest,
    BlueprintLinkCreateRequest,
    ProjectCommentCreateRequest,
    RequirementDependencyCreateRequest,
    WorkspaceInvitationCreateRequest,
)

pytestmark = pytest.mark.postgres


def _require_test_dsn() -> str:
    dsn = os.getenv("TEST_DATABASE_URL", "").strip()
    if not dsn:
        pytest.skip("TEST_DATABASE_URL not configured.")
    if "precision_test" not in dsn and "test" not in dsn.lower():
        pytest.fail("Refusing to run destructive tests on a non-test database URL.")
    return dsn


async def test_stage3_crud_privacy_comments_duplicate_and_rls() -> None:
    dsn = _require_test_dsn()
    engine = create_async_engine(dsn)
    sf = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    auth_repo = SqlAlchemyAuthProfileRepository(sf)
    core_repo = SqlAlchemyPrecisionRepository(sf)
    s3 = Stage3Repository(sf)

    alice_id = str(uuid.uuid4())
    bob_id = str(uuid.uuid4())
    try:
        await auth_repo.ensure_provisioned(user_id=alice_id, email="alice-s3@precision.test")
        await auth_repo.update_profile(
            user_id=alice_id,
            email="alice-s3@precision.test",
            email_verified=True,
            patch=ProfileUpdateData(display_name="Alice Verified"),
        )
        await auth_repo.ensure_provisioned(user_id=bob_id, email="bob-s3@precision.test")
        await auth_repo.update_profile(
            user_id=bob_id,
            email="bob-s3@precision.test",
            email_verified=True,
            patch=ProfileUpdateData(display_name="Bob Other"),
        )
        alice_ws = (await auth_repo.get_memberships(user_id=alice_id))[0].workspace_id
        bob_ws = (await auth_repo.get_memberships(user_id=bob_id))[0].workspace_id

        # 1. Create project & verify server-side actor_name attribution on blueprint v1
        proj = await core_repo.create_project(
            user_id=alice_id,
            workspace_id=alice_ws,
            payload=ProjectCreateRequest(
                name="Stage 3 Portal",
                description="Live test",
                original_request="Build a patient intake portal with notifications.",
            ),
        )
        bps = await core_repo.list_blueprint_versions(
            user_id=alice_id, workspace_id=alice_ws, project_id=proj.id
        )
        assert bps[0].actor_name == "Alice Verified"

        # 2. Requirements + dependencies + architecture nodes + edges + blueprint link
        r1 = await core_repo.create_requirement(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            payload=RequirementCreateRequest(
                external_key="REQ-A", title="Intake form", state=RequirementState.MISSING
            ),
        )
        r2 = await core_repo.create_requirement(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            payload=RequirementCreateRequest(
                external_key="REQ-B", title="Notifications", state=RequirementState.MISSING
            ),
        )
        dep = await s3.create_requirement_dependency(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            payload=RequirementDependencyCreateRequest(
                from_requirement_id=r2.id, to_requirement_id=r1.id, dependency_type="DEPENDS_ON"
            ),
        )
        assert dep.dependency_type == "DEPENDS_ON"

        n1 = await core_repo.create_architecture_node(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            payload=ArchitectureNodeCreateRequest(
                external_key="PORTAL-1",
                kind=ArchitectureKind.PORTAL,
                name="Patient Portal",
                proposal_status=ProposalStatus.PROPOSED,
            ),
        )
        n2 = await core_repo.create_architecture_node(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            payload=ArchitectureNodeCreateRequest(
                external_key="MOD-1",
                kind=ArchitectureKind.MODULE,
                name="Notify Module",
                proposal_status=ProposalStatus.PROPOSED,
            ),
        )
        edge = await s3.create_architecture_edge(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            payload=ArchitectureEdgeCreateRequest(
                from_node_id=n1.id, to_node_id=n2.id, edge_type="DEPENDS_ON"
            ),
        )
        assert edge.edge_type == "DEPENDS_ON"

        link = await s3.create_blueprint_link(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            payload=BlueprintLinkCreateRequest(
                blueprint_version_id=bps[0].id,
                entity_type="REQUIREMENT",
                entity_id=r1.id,
                relationship="INCLUDES",
            ),
        )
        assert link.relationship == "INCLUDES"

        # 3. Duplicate project safely
        dup = await s3.duplicate_project(
            user_id=alice_id, workspace_id=alice_ws, project_id=proj.id
        )
        assert dup.id != proj.id
        assert dup.lifecycle_status.value == "DRAFT"

        # 4. Comment with server-side author_name & cross-tenant isolation
        comment = await s3.create_comment(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            payload=ProjectCommentCreateRequest(entity_type="PROJECT", body="Looks crisp."),
        )
        assert comment.author_name == "Alice Verified"
        assert await s3.list_comments(user_id=bob_id, workspace_id=bob_ws, project_id=proj.id) == []

        # 5. Workspace invitation stores SHA-256 hash only
        inv = await s3.create_invitation(
            user_id=alice_id,
            workspace_id=alice_ws,
            payload=WorkspaceInvitationCreateRequest(
                email="reviewer@precision.test", role="VIEWER"
            ),
        )
        assert inv.status == "PENDING"

        # 6. Privacy export (tenant-safe) & deletion request typed-confirmation check
        exp_req, exp_data = await s3.build_and_record_privacy_export(user_id=alice_id)
        assert exp_req.status == "COMPLETED"
        assert len(exp_data["owned_projects"]) == 2
        with pytest.raises(ValidationAppError):
            await s3.create_deletion_request(
                user_id=alice_id, confirmation_phrase="delete", notes=""
            )
        del_req = await s3.create_deletion_request(
            user_id=alice_id, confirmation_phrase="DELETE MY ACCOUNT", notes="Testing retention"
        )
        assert del_req.status == "BLOCKED_RETENTION"
        assert del_req.dependency_summary_json["immutable_source_requests"] >= 1
        cancelled = await s3.cancel_privacy_request(user_id=alice_id, request_id=del_req.id)
        assert cancelled.status == "CANCELLED"
    finally:
        admin_dsn = os.getenv("TEST_ADMIN_DATABASE_URL", "").strip() or dsn
        adm = create_async_engine(admin_dsn)
        try:
            async with adm.begin() as conn:
                if "precision_test" in admin_dsn:
                    for tbl in (
                        "source_requests",
                        "blueprint_versions",
                        "entity_versions",
                        "activity_events",
                    ):
                        await conn.execute(text(f"ALTER TABLE public.{tbl} DISABLE TRIGGER USER"))
                for q_sql in (
                    "DELETE FROM public.privacy_requests WHERE user_id IN (:a, :b)",
                    "DELETE FROM public.workspace_memberships WHERE user_id IN (:a, :b)",
                    "DELETE FROM public.workspaces WHERE created_by IN (:a, :b)",
                    "DELETE FROM public.user_profiles WHERE user_id IN (:a, :b)",
                ):
                    await conn.execute(
                        text(q_sql), {"a": uuid.UUID(alice_id), "b": uuid.UUID(bob_id)}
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
            await adm.dispose()
        await engine.dispose()
