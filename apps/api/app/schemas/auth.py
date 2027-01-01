"""Authoritative Pydantic v2 DTOs for Supabase Auth + FastAPI authorization APIs."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import Field

from app.domain.auth_policy import Permission, WorkspaceRole
from app.schemas.common import StrictModel


class AuthStatusResponse(StrictModel):
    """Truthful authentication integration readiness status (no fake live claims)."""

    auth_authority: Literal["supabase_auth"] = "supabase_auth"
    supabase_configured: bool
    live_auth_enabled: bool
    google_oauth_enabled: bool
    persistence_mode: Literal["database_backed", "boundary_only"]
    jwt_algorithms: list[str]
    status: Literal["active", "not_configured"]
    message: str
    supabase_sdk_flows: list[str]
    backend_endpoints: dict[str, str]


class WorkspaceMembershipDTO(StrictModel):
    """User's server-verified membership in a Precision workspace."""

    workspace_id: str
    workspace_name: str
    workspace_slug: str
    role: WorkspaceRole


class AuthenticatedUserResponse(StrictModel):
    """Verified caller identity returned by GET /api/v1/auth/me."""

    user_id: str
    email: str | None = None
    email_verified: bool
    provider: str
    aal: str | None = None
    session_id: str | None = None
    persistence_backed: bool
    workspaces: list[WorkspaceMembershipDTO] = Field(default_factory=list)


class AuthSessionResponse(StrictModel):
    """Session verification metadata returned by GET /api/v1/auth/session."""

    authenticated: Literal[True] = True
    auth_authority: Literal["supabase_auth"] = "supabase_auth"
    user_id: str
    session_id: str | None = None
    provider: str
    issued_at: datetime
    expires_at: datetime
    persistence_backed: bool


class UserPreferencesDTO(StrictModel):
    theme: Literal["system", "dark", "light"] = "system"
    locale: str = Field(default="en", min_length=2, max_length=16)
    email_notifications: bool = True


class UserProfileResponse(StrictModel):
    """Application-level UserProfile + UserPreferences (separate from auth.users)."""

    user_id: str
    email: str | None = None
    email_verified: bool
    display_name: str
    avatar_url: str | None = None
    preferences: UserPreferencesDTO
    updated_at: datetime


class UpdateUserProfileRequest(StrictModel):
    """Editable application profile fields only (role/user_id/email are forbidden)."""

    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    avatar_url: str | None = Field(default=None, max_length=500)
    theme: Literal["system", "dark", "light"] | None = None
    locale: str | None = Field(default=None, min_length=2, max_length=16)
    email_notifications: bool | None = None


class PermissionsResponse(StrictModel):
    """Server-computed authorization permissions for a caller/workspace."""

    user_id: str
    workspace_id: str | None = None
    role: WorkspaceRole | None = None
    permissions: list[Permission] = Field(default_factory=list)
    persistence_backed: bool


class LogoutAcknowledgementResponse(StrictModel):
    """Backend audit acknowledgement confirming Supabase client sign-out must run."""

    acknowledged: Literal[True] = True
    audit_recorded: bool
    message: str
