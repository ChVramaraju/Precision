"""Async Alembic environment reading DATABASE_URL from validated Settings."""

from __future__ import annotations

import asyncio
from logging.config import fileConfig

from alembic import context
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config

from app.core.config import get_settings
from app.db.models import Base

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _resolve_url() -> str:
    configured = config.get_main_option("sqlalchemy.url")
    if configured:
        return configured
    import os

    from sqlalchemy.engine import make_url

    mig_raw = os.getenv("MIGRATION_DATABASE_URL", "").strip()
    if not mig_raw:
        from pathlib import Path

        env_file = Path(__file__).resolve().parents[3] / ".env"
        if env_file.exists():
            for line in env_file.read_text(encoding="utf-8").splitlines():
                if line.lstrip().startswith("MIGRATION_DATABASE_URL="):
                    mig_raw = line.split("=", 1)[1].strip()
                    break
    if mig_raw:
        mig_url = make_url(mig_raw)
        if mig_url.drivername in {"postgres", "postgresql"}:
            mig_url = mig_url.set(drivername="postgresql+asyncpg")
        return mig_url.render_as_string(hide_password=False)

    settings = get_settings()
    url = settings.effective_database_url()
    if url is not None:
        return url.render_as_string(hide_password=False)
    if context.is_offline_mode():
        return "postgresql+asyncpg://localhost/precision"
    raise RuntimeError("DATABASE_URL (or DB_HOST/DB_NAME/DB_USER) is required to run migrations.")


def run_migrations_offline() -> None:
    """Emit forward migration SQL without opening a database connection."""
    url = _resolve_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def _do_run_migrations(connection: Connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    """Run migrations against PostgreSQL using an async NullPool engine."""
    section = dict(config.get_section(config.config_ini_section, {}))
    section["sqlalchemy.url"] = _resolve_url()
    connectable = async_engine_from_config(
        section,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    async with connectable.connect() as connection:
        await connection.run_sync(_do_run_migrations)
    await connectable.dispose()


def run_migrations_online() -> None:
    asyncio.run(run_async_migrations())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
