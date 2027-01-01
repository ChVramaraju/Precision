"""Shared pytest fixtures for Precision API tests."""

from __future__ import annotations

from collections.abc import AsyncIterator

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.core.dependencies import get_db_probe_repository_dep
from app.db.session import DatabaseProbeResult
from app.main import create_app


class StubDatabaseProbeRepository:
    """Deterministic probe repository for testing readiness transitions."""

    def __init__(self, result: DatabaseProbeResult) -> None:
        self._result = result

    async def ping(self) -> DatabaseProbeResult:
        return self._result


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        app_env="test",
        app_name="Precision",
        app_version="0.1.0",
        api_v1_prefix="/api/v1",
        log_level="WARNING",
        cors_origins=["http://localhost:3000"],
        database_url=None,
        auth_live_enabled=False,
        google_oauth_enabled=False,
        supabase_url=None,
        expose_docs=True,
        _env_file=None,  # type: ignore[call-arg]
    )


@pytest.fixture
def app(test_settings: Settings) -> FastAPI:
    return create_app(test_settings)


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as async_client:
        yield async_client


@pytest.fixture
def ready_probe_override() -> StubDatabaseProbeRepository:
    return StubDatabaseProbeRepository(
        DatabaseProbeResult(
            status="ready",
            configured=True,
            detail="Stubbed PostgreSQL SELECT 1 succeeded.",
            driver="postgresql+asyncpg",
        )
    )


@pytest.fixture
def unavailable_probe_override() -> StubDatabaseProbeRepository:
    return StubDatabaseProbeRepository(
        DatabaseProbeResult(
            status="unavailable",
            configured=True,
            detail="PostgreSQL connectivity check failed.",
            driver="postgresql+asyncpg",
        )
    )


def apply_probe_override(application: FastAPI, probe: StubDatabaseProbeRepository) -> None:
    application.dependency_overrides[get_db_probe_repository_dep] = lambda: probe
