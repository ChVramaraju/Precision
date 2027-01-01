"""Async SQLAlchemy repositories for identity profiles, workspaces, and auth audit events."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.errors import NotFoundError
from app.db.models.auth_identity import (
    AuthenticationAuditEvent,
    UserPreferences,
    UserProfile,
    Workspace,
    WorkspaceMembership,
)
from app.db.session import apply_rls_user_context
from app.domain.auth_policy import WorkspaceRole
from app.repositories.auth_ports import AuthAuditEventRecord, ProfileUpdateData
from app.schemas.auth import UserPreferencesDTO, UserProfileResponse, WorkspaceMembershipDTO


def _safe_default_display_name(email: str | None) -> str:
    if email and "@" in email:
        local = email.split("@", 1)[0].strip()
        if local:
            return local[:120]
    return "Precision User"


def _to_profile_response(
    *,
    profile: UserProfile,
    prefs: UserPreferences | None,
    email: str | None,
    email_verified: bool,
) -> UserProfileResponse:
    pref_dto = (
        UserPreferencesDTO(
            theme=prefs.theme,
            locale=prefs.locale,
            email_notifications=prefs.email_notifications,
        )
        if prefs is not None
        else UserPreferencesDTO()
    )
    return UserProfileResponse(
        user_id=str(profile.user_id),
        email=email or profile.email,
        email_verified=email_verified,
        display_name=profile.display_name,
        avatar_url=profile.avatar_url,
        preferences=pref_dto,
        updated_at=profile.updated_at,
    )


class SqlAlchemyAuthProfileRepository:
    """PostgreSQL-backed profile, preference, and workspace membership repository.

    Every transaction sets `app.current_user_id` locally (`SET LOCAL` semantics)
    so PostgreSQL RLS policies remain active and pooled connections never leak identity.
    """

    def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
        self._session_factory = session_factory

    @property
    def is_backed(self) -> bool:
        return True

    async def ensure_provisioned(
        self,
        *,
        user_id: str,
        email: str | None,
    ) -> None:
        """Idempotently provision UserProfile, UserPreferences, and personal Workspace."""
        uid = uuid.UUID(user_id)
        display_name = _safe_default_display_name(email)
        personal_slug = f"personal-{uid.hex[:20]}"

        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)

            await session.execute(
                pg_insert(UserProfile)
                .values(user_id=uid, display_name=display_name, email=email)
                .on_conflict_do_nothing(index_elements=["user_id"])
            )
            await session.execute(
                pg_insert(UserPreferences)
                .values(user_id=uid, theme="system", locale="en", email_notifications=True)
                .on_conflict_do_nothing(index_elements=["user_id"])
            )
            await session.execute(
                pg_insert(Workspace)
                .values(
                    id=uuid.uuid4(),
                    name="Personal Workspace",
                    slug=personal_slug,
                    created_by=uid,
                    is_personal=True,
                )
                .on_conflict_do_nothing()
            )
            ws_id_result = await session.execute(
                select(Workspace.id).where(
                    Workspace.created_by == uid,
                    Workspace.is_personal.is_(True),
                )
            )
            personal_ws_id = ws_id_result.scalar_one()
            await session.execute(
                pg_insert(WorkspaceMembership)
                .values(
                    id=uuid.uuid4(),
                    workspace_id=personal_ws_id,
                    user_id=uid,
                    role=WorkspaceRole.OWNER.value,
                )
                .on_conflict_do_nothing(index_elements=["workspace_id", "user_id"])
            )

    async def get_memberships(self, *, user_id: str) -> list[WorkspaceMembershipDTO]:
        uid = uuid.UUID(user_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = await session.execute(
                select(Workspace.id, Workspace.name, Workspace.slug, WorkspaceMembership.role)
                .join(WorkspaceMembership, WorkspaceMembership.workspace_id == Workspace.id)
                .where(WorkspaceMembership.user_id == uid)
                .order_by(Workspace.created_at.asc())
            )
            return [
                WorkspaceMembershipDTO(
                    workspace_id=str(ws_id),
                    workspace_name=name,
                    workspace_slug=slug,
                    role=WorkspaceRole(role),
                )
                for ws_id, name, slug, role in rows.all()
            ]

    async def get_membership_role(self, *, user_id: str, workspace_id: str) -> WorkspaceRole | None:
        uid = uuid.UUID(user_id)
        try:
            ws_id = uuid.UUID(workspace_id)
        except ValueError:
            return None
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            result = await session.execute(
                select(WorkspaceMembership.role).where(
                    WorkspaceMembership.user_id == uid,
                    WorkspaceMembership.workspace_id == ws_id,
                )
            )
            raw_role = result.scalar_one_or_none()
            return WorkspaceRole(raw_role) if raw_role is not None else None

    async def get_profile(
        self, *, user_id: str, email: str | None, email_verified: bool
    ) -> UserProfileResponse | None:
        uid = uuid.UUID(user_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            profile = (
                await session.execute(select(UserProfile).where(UserProfile.user_id == uid))
            ).scalar_one_or_none()
            if profile is None:
                return None
            prefs = (
                await session.execute(select(UserPreferences).where(UserPreferences.user_id == uid))
            ).scalar_one_or_none()
            return _to_profile_response(
                profile=profile, prefs=prefs, email=email, email_verified=email_verified
            )

    async def update_profile(
        self,
        *,
        user_id: str,
        email: str | None,
        email_verified: bool,
        patch: ProfileUpdateData,
    ) -> UserProfileResponse:
        uid = uuid.UUID(user_id)
        await self.ensure_provisioned(user_id=user_id, email=email)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            profile = (
                await session.execute(select(UserProfile).where(UserProfile.user_id == uid))
            ).scalar_one_or_none()
            if profile is None:
                raise NotFoundError("User profile was not found.")
            if patch.display_name is not None:
                profile.display_name = patch.display_name
            if patch.avatar_url is not None:
                profile.avatar_url = patch.avatar_url
            profile.updated_at = datetime.now(tz=UTC)

            prefs = (
                await session.execute(select(UserPreferences).where(UserPreferences.user_id == uid))
            ).scalar_one_or_none()
            if prefs is None:
                prefs = UserPreferences(user_id=uid)
                session.add(prefs)
            if patch.theme is not None:
                prefs.theme = patch.theme
            if patch.locale is not None:
                prefs.locale = patch.locale
            if patch.email_notifications is not None:
                prefs.email_notifications = patch.email_notifications
            prefs.updated_at = datetime.now(tz=UTC)
            await session.flush()

            return _to_profile_response(
                profile=profile, prefs=prefs, email=email, email_verified=email_verified
            )


class SqlAlchemyAuthAuditRepository:
    """Append-only PostgreSQL audit writer (never persists tokens, passwords, or secrets)."""

    def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
        self._session_factory = session_factory

    async def record(self, event: AuthAuditEventRecord) -> bool:
        uid = uuid.UUID(event.user_id)
        ws_id = uuid.UUID(event.workspace_id) if event.workspace_id else None
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, event.user_id)
            session.add(
                AuthenticationAuditEvent(
                    id=uuid.uuid4(),
                    user_id=uid,
                    workspace_id=ws_id,
                    event_type=event.event_type,
                    provider=event.provider,
                    outcome=event.outcome,
                    request_id=event.request_id,
                    occurred_at=event.occurred_at,
                )
            )
        return True
