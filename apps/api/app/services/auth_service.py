"""Application service for authenticated user identity, profile, RBAC, and audit."""

from __future__ import annotations

from datetime import UTC, datetime
from urllib.parse import urlsplit

from app.core.config import Settings
from app.core.errors import AuthorizationError, NotFoundError, ValidationAppError
from app.core.supabase_jwt import SupabaseIdentity
from app.domain.auth_policy import permissions_for_role
from app.observability.logging import request_id_ctx
from app.repositories.auth_ports import (
    AuthAuditEventRecord,
    AuthAuditPort,
    AuthProfileRepositoryPort,
    ProfileUpdateData,
)
from app.schemas.auth import (
    AuthenticatedUserResponse,
    AuthSessionResponse,
    AuthStatusResponse,
    LogoutAcknowledgementResponse,
    PermissionsResponse,
    UpdateUserProfileRequest,
    UserProfileResponse,
)

SUPABASE_SDK_FLOWS: list[str] = [
    "google_oauth_pkce",
    "email_password_signup",
    "email_password_login",
    "email_verification_and_resend",
    "password_recovery_and_reset",
    "session_refresh_and_logout",
]

BACKEND_AUTH_ENDPOINTS: dict[str, str] = {
    "status": "/api/v1/auth/status",
    "me": "/api/v1/auth/me",
    "session": "/api/v1/auth/session",
    "profile": "/api/v1/auth/profile",
    "permissions": "/api/v1/auth/permissions",
    "logout": "/api/v1/auth/logout",
}


class AuthService:
    """Coordinates verified Supabase identity with backend authorization and profile ports."""

    def __init__(
        self,
        *,
        settings: Settings,
        profile_repo: AuthProfileRepositoryPort,
        audit_repo: AuthAuditPort,
    ) -> None:
        self._settings = settings
        self._profile_repo = profile_repo
        self._audit_repo = audit_repo

    def get_status(self) -> AuthStatusResponse:
        sb_configured = self._settings.supabase_auth_configured()
        persistence_mode = "database_backed" if self._profile_repo.is_backed else "boundary_only"
        if not sb_configured:
            return AuthStatusResponse(
                supabase_configured=False,
                live_auth_enabled=False,
                google_oauth_enabled=False,
                persistence_mode=persistence_mode,
                jwt_algorithms=list(self._settings.supabase_jwt_algorithms),
                status="not_configured",
                message=(
                    "Supabase Auth JWT verification is ready but awaiting SUPABASE_URL and "
                    "AUTH_LIVE_ENABLED=true. Protected routes fail closed."
                ),
                supabase_sdk_flows=SUPABASE_SDK_FLOWS,
                backend_endpoints=BACKEND_AUTH_ENDPOINTS,
            )
        return AuthStatusResponse(
            supabase_configured=True,
            live_auth_enabled=True,
            google_oauth_enabled=self._settings.google_oauth_enabled,
            persistence_mode=persistence_mode,
            jwt_algorithms=list(self._settings.supabase_jwt_algorithms),
            status="active",
            message=(
                "Supabase Auth JWT verification is active. "
                "Google OAuth availability reflects GOOGLE_OAUTH_ENABLED."
            ),
            supabase_sdk_flows=SUPABASE_SDK_FLOWS,
            backend_endpoints=BACKEND_AUTH_ENDPOINTS,
        )

    async def get_me(self, identity: SupabaseIdentity) -> AuthenticatedUserResponse:
        if self._profile_repo.is_backed:
            await self._profile_repo.ensure_provisioned(
                user_id=identity.user_id, email=identity.email
            )
            memberships = await self._profile_repo.get_memberships(user_id=identity.user_id)
        else:
            memberships = []
        return AuthenticatedUserResponse(
            user_id=identity.user_id,
            email=identity.email,
            email_verified=identity.email_verified,
            provider=identity.provider,
            aal=identity.aal,
            session_id=identity.session_id,
            persistence_backed=self._profile_repo.is_backed,
            workspaces=memberships,
        )

    def get_session(self, identity: SupabaseIdentity) -> AuthSessionResponse:
        return AuthSessionResponse(
            user_id=identity.user_id,
            session_id=identity.session_id,
            provider=identity.provider,
            issued_at=identity.issued_at,
            expires_at=identity.expires_at,
            persistence_backed=self._profile_repo.is_backed,
        )

    async def get_profile(self, identity: SupabaseIdentity) -> UserProfileResponse:
        if self._profile_repo.is_backed:
            await self._profile_repo.ensure_provisioned(
                user_id=identity.user_id, email=identity.email
            )
        profile = await self._profile_repo.get_profile(
            user_id=identity.user_id,
            email=identity.email,
            email_verified=identity.email_verified,
        )
        if profile is None:
            raise NotFoundError("User profile was not found.")
        return profile

    async def update_profile(
        self, identity: SupabaseIdentity, payload: UpdateUserProfileRequest
    ) -> UserProfileResponse:
        if payload.avatar_url is not None:
            parsed = urlsplit(payload.avatar_url.strip())
            if parsed.scheme != "https" or not parsed.netloc:
                raise ValidationAppError("avatar_url must be a valid https:// URL.")
        cleaned_display_name: str | None = None
        if payload.display_name is not None:
            cleaned_display_name = payload.display_name.strip()
            if not (1 <= len(cleaned_display_name) <= 120):
                raise ValidationAppError(
                    "display_name must contain between 1 and 120 non-whitespace characters."
                )
        cleaned_locale: str | None = None
        if payload.locale is not None:
            cleaned_locale = payload.locale.strip()
            if not (2 <= len(cleaned_locale) <= 16):
                raise ValidationAppError(
                    "locale must contain between 2 and 16 non-whitespace characters."
                )
        patch = ProfileUpdateData(
            display_name=cleaned_display_name,
            avatar_url=payload.avatar_url.strip() if payload.avatar_url is not None else None,
            theme=payload.theme,
            locale=cleaned_locale,
            email_notifications=payload.email_notifications,
        )
        updated = await self._profile_repo.update_profile(
            user_id=identity.user_id,
            email=identity.email,
            email_verified=identity.email_verified,
            patch=patch,
        )
        await self._audit_repo.record(
            AuthAuditEventRecord(
                user_id=identity.user_id,
                event_type="PROFILE_UPDATED",
                workspace_id=None,
                request_id=request_id_ctx.get(),
                occurred_at=datetime.now(tz=UTC),
                outcome="SUCCESS",
                provider=identity.provider,
            )
        )
        return updated

    async def get_permissions(
        self,
        identity: SupabaseIdentity,
        *,
        workspace_id: str | None = None,
    ) -> PermissionsResponse:
        if workspace_id is None:
            return PermissionsResponse(
                user_id=identity.user_id,
                workspace_id=None,
                role=None,
                permissions=[],
                persistence_backed=self._profile_repo.is_backed,
            )
        role = await self._profile_repo.get_membership_role(
            user_id=identity.user_id,
            workspace_id=workspace_id,
        )
        if role is None:
            raise AuthorizationError("You do not have access to this workspace.")
        return PermissionsResponse(
            user_id=identity.user_id,
            workspace_id=workspace_id,
            role=role,
            permissions=sorted(permissions_for_role(role), key=lambda p: p.value),
            persistence_backed=self._profile_repo.is_backed,
        )

    async def record_logout(self, identity: SupabaseIdentity) -> LogoutAcknowledgementResponse:
        recorded = await self._audit_repo.record(
            AuthAuditEventRecord(
                user_id=identity.user_id,
                event_type="LOGOUT_REQUESTED",
                workspace_id=None,
                request_id=request_id_ctx.get(),
                occurred_at=datetime.now(tz=UTC),
                outcome="SUCCESS",
                provider=identity.provider,
            )
        )
        return LogoutAcknowledgementResponse(
            audit_recorded=recorded,
            message=(
                "Backend logout acknowledgement recorded. Complete session revocation "
                "using supabase.auth.signOut() in the client/SSR layer."
            ),
        )
