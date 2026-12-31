"""FastAPI dependency injection wiring (overridable via app.dependency_overrides)."""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import AuthContext, require_auth_context
from app.db.session import DatabaseManager
from app.integrations.ports import (
    RequirementAnalyzerPort,
    UnconfiguredRequirementAnalyzer,
)
from app.integrations.storage.ports import ObjectStoragePort, UnconfiguredObjectStorage
from app.repositories.ports import (
    DatabaseProbeRepository,
    SqlAlchemyDatabaseProbeRepository,
)
from app.services.health_service import HealthService
from app.services.visual_spec_service import VisualSpecService


def get_settings_dep(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_db_manager_dep(request: Request) -> DatabaseManager:
    manager: DatabaseManager = request.app.state.db_manager
    return manager


async def get_db_session_dep(
    db_manager: Annotated[DatabaseManager, Depends(get_db_manager_dep)],
) -> AsyncIterator[AsyncSession]:
    async for session in db_manager.session():
        yield session


def get_db_probe_repository_dep(
    db_manager: Annotated[DatabaseManager, Depends(get_db_manager_dep)],
) -> DatabaseProbeRepository:
    return SqlAlchemyDatabaseProbeRepository(db_manager)


def get_health_service_dep(
    settings: Annotated[Settings, Depends(get_settings_dep)],
    db_probe: Annotated[DatabaseProbeRepository, Depends(get_db_probe_repository_dep)],
) -> HealthService:
    return HealthService(settings=settings, db_probe=db_probe)


def get_visual_spec_service_dep(
    settings: Annotated[Settings, Depends(get_settings_dep)],
) -> VisualSpecService:
    return VisualSpecService(settings=settings)


def get_requirement_analyzer_dep() -> RequirementAnalyzerPort:
    return UnconfiguredRequirementAnalyzer()


def get_object_storage_dep() -> ObjectStoragePort:
    return UnconfiguredObjectStorage()


async def get_auth_context_dep(
    settings: Annotated[Settings, Depends(get_settings_dep)],
) -> AuthContext:
    return await require_auth_context(settings)
