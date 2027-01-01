"""Lazy async SQLAlchemy engine and session lifecycle manager."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Literal

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import Settings

DatabaseProbeStatus = Literal["ready", "not_configured", "unavailable"]


@dataclass(frozen=True, slots=True)
class DatabaseProbeResult:
    """Safe database connectivity check result without credentials or raw SQL errors."""

    status: DatabaseProbeStatus
    configured: bool
    detail: str
    driver: str | None = None


class DatabaseManager:
    """Owns the lazy async SQLAlchemy engine and session factory for PostgreSQL."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._url = settings.effective_database_url()
        self._engine: AsyncEngine | None = None
        self._session_factory: async_sessionmaker[AsyncSession] | None = None

    @property
    def is_configured(self) -> bool:
        return self._url is not None

    @property
    def driver_name(self) -> str | None:
        return self._url.drivername if self._url is not None else None

    @property
    def session_factory(self) -> async_sessionmaker[AsyncSession] | None:
        return self._session_factory

    def get_engine(self) -> AsyncEngine | None:
        """Create and cache the async engine only when PostgreSQL is configured."""
        if self._url is None:
            return None
        if self._engine is None:
            self._engine = create_async_engine(
                self._url,
                echo=self._settings.db_echo,
                pool_pre_ping=True,
                pool_size=self._settings.db_pool_size,
                max_overflow=self._settings.db_max_overflow,
                connect_args={"timeout": self._settings.db_connect_timeout_seconds},
            )
            self._session_factory = async_sessionmaker(
                bind=self._engine,
                class_=AsyncSession,
                expire_on_commit=False,
                autoflush=False,
            )
        return self._engine

    async def session(self) -> AsyncIterator[AsyncSession]:
        """Yield a managed AsyncSession; raises RuntimeError when DB is unconfigured."""
        self.get_engine()
        if self._session_factory is None:
            raise RuntimeError("Database is not configured; cannot open an AsyncSession.")
        async with self._session_factory() as db_session:
            yield db_session

    async def ping(self) -> DatabaseProbeResult:
        """Execute a bounded SELECT 1 connectivity probe without leaking exception text."""
        engine = self.get_engine()
        if engine is None:
            return DatabaseProbeResult(
                status="not_configured",
                configured=False,
                detail="DATABASE_URL or DB_HOST/DB_NAME/DB_USER is not configured.",
                driver=None,
            )
        try:
            async with asyncio.timeout(self._settings.db_connect_timeout_seconds):
                async with engine.connect() as conn:
                    await conn.execute(text("SELECT 1"))
            return DatabaseProbeResult(
                status="ready",
                configured=True,
                detail="PostgreSQL SELECT 1 succeeded.",
                driver=self.driver_name,
            )
        except (TimeoutError, SQLAlchemyError, OSError):
            return DatabaseProbeResult(
                status="unavailable",
                configured=True,
                detail="PostgreSQL connectivity check failed.",
                driver=self.driver_name,
            )

    async def dispose(self) -> None:
        """Dispose pooled connections cleanly during application shutdown."""
        if self._engine is not None:
            await self._engine.dispose()
            self._engine = None
            self._session_factory = None


async def apply_rls_user_context(session: AsyncSession, user_id: str) -> None:
    """Bind verified caller UUID transaction-locally so pooled connections never leak identity.

    Uses PostgreSQL `set_config(..., is_local => true)`, which resets automatically at
    COMMIT/ROLLBACK. Note: privileged roles that hold BYPASSRLS still require independent
    FastAPI authorization checks (enforced by AuthService).
    """
    await session.execute(
        text("SELECT set_config('app.current_user_id', :uid, true)"),
        {"uid": user_id},
    )
