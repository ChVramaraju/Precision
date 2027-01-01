"""FastAPI dependency injection wiring (overridable via app.dependency_overrides)."""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Header, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import require_auth_context
from app.core.supabase_jwt import SupabaseIdentity, SupabaseJwtVerifier
from app.db.session import DatabaseManager
from app.integrations.ports import (
    RequirementAnalyzerPort,
    UnconfiguredRequirementAnalyzer,
)
from app.integrations.storage.ports import ObjectStoragePort, UnconfiguredObjectStorage
from app.repositories.auth_ports import (
    AuthAuditPort,
    AuthProfileRepositoryPort,
    UnconfiguredAuthAuditRepository,
    UnconfiguredAuthProfileRepository,
)
from app.repositories.auth_sqlalchemy import (
    SqlAlchemyAuthAuditRepository,
    SqlAlchemyAuthProfileRepository,
)
from app.repositories.ports import (
    DatabaseProbeRepository,
    SqlAlchemyDatabaseProbeRepository,
)
from app.repositories.precision_sqlalchemy import SqlAlchemyPrecisionRepository
from app.services.auth_service import AuthService
from app.services.health_service import HealthService
from app.services.precision_service import PrecisionDomainService
from app.services.visual_spec_service import VisualSpecService


def get_settings_dep(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_db_manager_dep(request: Request) -> DatabaseManager:
    manager: DatabaseManager = request.app.state.db_manager
    return manager


def get_jwt_verifier_dep(request: Request) -> SupabaseJwtVerifier:
    verifier: SupabaseJwtVerifier = request.app.state.jwt_verifier
    return verifier


async def get_db_session_dep(
    db_manager: Annotated[DatabaseManager, Depends(get_db_manager_dep)],
) -> AsyncIterator[AsyncSession]:
    async for session in db_manager.session():
        yield session


def get_db_probe_repository_dep(
    db_manager: Annotated[DatabaseManager, Depends(get_db_manager_dep)],
) -> DatabaseProbeRepository:
    return SqlAlchemyDatabaseProbeRepository(db_manager)


def get_auth_profile_repository_dep(
    db_manager: Annotated[DatabaseManager, Depends(get_db_manager_dep)],
) -> AuthProfileRepositoryPort:
    if db_manager.is_configured:
        db_manager.get_engine()
        session_factory = db_manager.session_factory
        if session_factory is not None:
            return SqlAlchemyAuthProfileRepository(session_factory)
    return UnconfiguredAuthProfileRepository()


def get_auth_audit_repository_dep(
    db_manager: Annotated[DatabaseManager, Depends(get_db_manager_dep)],
) -> AuthAuditPort:
    if db_manager.is_configured:
        db_manager.get_engine()
        session_factory = db_manager.session_factory
        if session_factory is not None:
            return SqlAlchemyAuthAuditRepository(session_factory)
    return UnconfiguredAuthAuditRepository()


def get_health_service_dep(
    settings: Annotated[Settings, Depends(get_settings_dep)],
    db_probe: Annotated[DatabaseProbeRepository, Depends(get_db_probe_repository_dep)],
) -> HealthService:
    return HealthService(settings=settings, db_probe=db_probe)


def get_auth_service_dep(
    settings: Annotated[Settings, Depends(get_settings_dep)],
    profile_repo: Annotated[AuthProfileRepositoryPort, Depends(get_auth_profile_repository_dep)],
    audit_repo: Annotated[AuthAuditPort, Depends(get_auth_audit_repository_dep)],
) -> AuthService:
    return AuthService(settings=settings, profile_repo=profile_repo, audit_repo=audit_repo)


def get_visual_spec_service_dep(
    settings: Annotated[Settings, Depends(get_settings_dep)],
) -> VisualSpecService:
    return VisualSpecService(settings=settings)


def get_precision_service_dep(
    db_manager: Annotated[DatabaseManager, Depends(get_db_manager_dep)],
) -> PrecisionDomainService:
    if db_manager.is_configured:
        db_manager.get_engine()
        session_factory = db_manager.session_factory
        if session_factory is not None:
            return PrecisionDomainService(SqlAlchemyPrecisionRepository(session_factory))
    return PrecisionDomainService(None)


def get_requirement_analyzer_dep() -> RequirementAnalyzerPort:
    return UnconfiguredRequirementAnalyzer()


def get_object_storage_dep() -> ObjectStoragePort:
    return UnconfiguredObjectStorage()


async def get_current_user(
    settings: Annotated[Settings, Depends(get_settings_dep)],
    verifier: Annotated[SupabaseJwtVerifier, Depends(get_jwt_verifier_dep)],
    authorization: Annotated[str | None, Header(alias="Authorization")] = None,
) -> SupabaseIdentity:
    """Centralized Supabase Auth JWT dependency for all protected endpoints."""
    return await require_auth_context(
        settings,
        authorization_header=authorization,
        verifier=verifier,
    )


async def get_auth_context_dep(
    current_user: Annotated[SupabaseIdentity, Depends(get_current_user)],
) -> SupabaseIdentity:
    return current_user
