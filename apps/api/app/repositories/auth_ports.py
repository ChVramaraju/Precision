"""Repository ports for application-level user profiles, workspaces, and auth audit events.

Concrete SQLAlchemy ORM models and Alembic migrations belong under
apps/api/app/db/{models,migrations}/ and are owned by nikhil/db.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from app.core.errors import IntegrationNotConfiguredError
from app.domain.auth_policy import WorkspaceRole
from app.schemas.auth import UserPreferencesDTO, UserProfileResponse, WorkspaceMembershipDTO


@dataclass(frozen=True, slots=True)
class ProfileUpdateData:
    display_name: str | None = None
    avatar_url: str | None = None
    theme: str | None = None
    locale: str | None = None
    email_notifications: bool | None = None


@dataclass(frozen=True, slots=True)
class AuthAuditEventRecord:
    user_id: str
    event_type: str
    workspace_id: str | None
    request_id: str | None
    occurred_at: datetime
    outcome: str
    provider: str | None = None


class AuthProfileRepositoryPort(Protocol):
    """Port for UserProfile, UserPreferences, and WorkspaceMembership persistence."""

    @property
    def is_backed(self) -> bool: ...

    async def ensure_provisioned(self, *, user_id: str, email: str | None) -> None: ...

    async def get_memberships(self, *, user_id: str) -> list[WorkspaceMembershipDTO]: ...

    async def get_membership_role(
        self, *, user_id: str, workspace_id: str
    ) -> WorkspaceRole | None: ...

    async def get_profile(
        self, *, user_id: str, email: str | None, email_verified: bool
    ) -> UserProfileResponse | None: ...

    async def update_profile(
        self,
        *,
        user_id: str,
        email: str | None,
        email_verified: bool,
        patch: ProfileUpdateData,
    ) -> UserProfileResponse: ...


class AuthAuditPort(Protocol):
    """Port for recording safe, redacted authentication and authorization audit events."""

    async def record(self, event: AuthAuditEventRecord) -> bool: ...


class UnconfiguredAuthProfileRepository:
    """Honest fail-closed placeholder until nikhil/db models & migrations are integrated."""

    @property
    def is_backed(self) -> bool:
        return False

    async def ensure_provisioned(self, *, user_id: str, email: str | None) -> None:
        _ = (user_id, email)

    async def get_memberships(self, *, user_id: str) -> list[WorkspaceMembershipDTO]:
        _ = user_id
        return []

    async def get_membership_role(self, *, user_id: str, workspace_id: str) -> WorkspaceRole | None:
        _ = (user_id, workspace_id)
        raise IntegrationNotConfiguredError(
            "Workspace authorization persistence",
            message=(
                "Workspace membership tables are pending database integration (nikhil/db). "
                "Cross-workspace authorization fails closed until persistence is connected."
            ),
        )

    async def get_profile(
        self, *, user_id: str, email: str | None, email_verified: bool
    ) -> UserProfileResponse | None:
        _ = (user_id, email, email_verified)
        raise IntegrationNotConfiguredError(
            "User profile persistence",
            message=(
                "UserProfile persistence is pending database migrations (nikhil/db). "
                "No fabricated profile row was returned."
            ),
        )

    async def update_profile(
        self,
        *,
        user_id: str,
        email: str | None,
        email_verified: bool,
        patch: ProfileUpdateData,
    ) -> UserProfileResponse:
        _ = (user_id, email, email_verified, patch, UserPreferencesDTO)
        raise IntegrationNotConfiguredError(
            "User profile persistence",
            message=(
                "UserProfile updates require database migrations (nikhil/db). "
                "No profile data was persisted."
            ),
        )


class UnconfiguredAuthAuditRepository:
    """Does not pretend audit rows were persisted to PostgreSQL."""

    async def record(self, event: AuthAuditEventRecord) -> bool:
        _ = event
        return False
