"""PostgreSQL 17 integration test: Priya persisted conversations, RLS, voice & status."""

from __future__ import annotations

import os
import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings
from app.core.errors import IntegrationNotConfiguredError, NotFoundError
from app.integrations.voice.sarvam_adapter import build_voice_provider
from app.repositories.auth_sqlalchemy import SqlAlchemyAuthProfileRepository
from app.repositories.precision_sqlalchemy import SqlAlchemyPrecisionRepository
from app.repositories.stage3_sqlalchemy import Stage3Repository
from app.schemas.precision import ProjectCreateRequest

pytestmark = pytest.mark.postgres


def _require_test_dsn() -> str:
    dsn = os.getenv("TEST_DATABASE_URL", "").strip()
    if not dsn:
        pytest.skip("TEST_DATABASE_URL not configured.")
    if "precision_test" not in dsn and "test" not in dsn.lower():
        pytest.fail("Refusing to run destructive tests on a non-test database URL.")
    return dsn


async def test_priya_conversations_persistence_and_strict_rls() -> None:
    dsn = _require_test_dsn()
    engine = create_async_engine(dsn)
    sf = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    auth_repo = SqlAlchemyAuthProfileRepository(sf)
    core_repo = SqlAlchemyPrecisionRepository(sf)
    s3 = Stage3Repository(sf)

    alice_id = str(uuid.uuid4())
    bob_id = str(uuid.uuid4())
    try:
        await auth_repo.ensure_provisioned(user_id=alice_id, email="priya-a@precision.test")
        await auth_repo.ensure_provisioned(user_id=bob_id, email="priya-b@precision.test")
        alice_ws = (await auth_repo.get_memberships(user_id=alice_id))[0].workspace_id
        bob_ws = (await auth_repo.get_memberships(user_id=bob_id))[0].workspace_id

        proj = await core_repo.create_project(
            user_id=alice_id,
            workspace_id=alice_ws,
            payload=ProjectCreateRequest(
                name="Priya Persistence Test",
                description="Stage 4",
                original_request="Build an inventory tracker with barcode scan.",
            ),
        )
        conv_id, umsg_id, amsg_id = await s3.append_assistant_turn(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            conversation_id=None,
            user_message="What is missing?",
            assistant_reply="Barcode scanner hardware spec is missing.",
            assistant_mode="context_grounded_fallback",
            provider="unconfigured",
            model="none",
            citations_json=[{"source_type": "PROJECT", "title": proj.name}],
        )
        assert conv_id and umsg_id and amsg_id

        # Second turn appends to same thread
        conv_id_2, _, _ = await s3.append_assistant_turn(
            user_id=alice_id,
            workspace_id=alice_ws,
            project_id=proj.id,
            conversation_id=conv_id,
            user_message="Summarize again.",
            assistant_reply="Confirmed: 0, Missing: hardware details.",
            assistant_mode="context_grounded_fallback",
            provider="unconfigured",
            model="none",
            citations_json=[],
        )
        assert conv_id_2 == conv_id

        msgs = await s3.list_assistant_messages(
            user_id=alice_id, workspace_id=alice_ws, project_id=proj.id, conversation_id=conv_id
        )
        assert len(msgs) == 4
        assert [m.role for m in msgs] == ["USER", "ASSISTANT", "USER", "ASSISTANT"]

        # Strict cross-tenant denial: Bob cannot see or read Alice's Priya conversation!
        assert (
            await s3.list_assistant_conversations(
                user_id=bob_id, workspace_id=bob_ws, project_id=proj.id
            )
            == []
        )
        with pytest.raises(NotFoundError):
            await s3.list_assistant_messages(
                user_id=bob_id, workspace_id=bob_ws, project_id=proj.id, conversation_id=conv_id
            )

        # Clean delete works for owning user
        await s3.delete_assistant_conversation(
            user_id=alice_id, workspace_id=alice_ws, project_id=proj.id, conversation_id=conv_id
        )
        assert (
            await s3.list_assistant_conversations(
                user_id=alice_id, workspace_id=alice_ws, project_id=proj.id
            )
            == []
        )

        # Sarvam voice fails closed honestly when unconfigured
        voice = build_voice_provider(Settings(_env_file=None, app_env="test"))  # type: ignore[call-arg]
        assert not voice.is_configured
        with pytest.raises(IntegrationNotConfiguredError):
            await voice.transcribe(audio_bytes=b"fake", mime_type="audio/webm")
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
                    "DELETE FROM public.assistant_conversations WHERE user_id IN (:a, :b)",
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
