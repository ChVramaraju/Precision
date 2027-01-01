"""Repository interfaces separating application services from SQLAlchemy persistence."""

from __future__ import annotations

from typing import Protocol

from app.db.session import DatabaseManager, DatabaseProbeResult
from app.schemas.domain import ProjectContractDTO, VersionSnapshotDTO


class DatabaseProbeRepository(Protocol):
    """Port for executing a safe readiness check against the configured database."""

    async def ping(self) -> DatabaseProbeResult: ...


class ProjectRepositoryPort(Protocol):
    """Contract boundary for future nikhil/db-backed project persistence."""

    async def get_by_id(
        self, *, workspace_id: str, project_id: str
    ) -> ProjectContractDTO | None: ...

    async def list_versions(
        self, *, workspace_id: str, project_id: str
    ) -> list[VersionSnapshotDTO]: ...


class SqlAlchemyDatabaseProbeRepository:
    """Concrete probe adapter backed by DatabaseManager (SELECT 1)."""

    def __init__(self, db_manager: DatabaseManager) -> None:
        self._db_manager = db_manager

    async def ping(self) -> DatabaseProbeResult:
        return await self._db_manager.ping()
