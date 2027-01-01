"""SQLAlchemy declarative base with consistent constraint naming conventions.

Concrete ORM tables and Alembic migrations belong under app/db/models/ and
app/db/migrations/ and are owned by the database workstream (nikhil/db).
"""

from __future__ import annotations

from sqlalchemy import MetaData
from sqlalchemy.orm import DeclarativeBase

PRECISION_NAMING_CONVENTION: dict[str, str] = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    """Shared declarative metadata base for future database models."""

    metadata = MetaData(naming_convention=PRECISION_NAMING_CONVENTION)
