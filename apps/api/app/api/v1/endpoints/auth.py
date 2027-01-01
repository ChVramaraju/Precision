"""Authentication readiness and protected application-identity endpoints.

Supabase Auth is the single identity authority for login, signup, email verification,
password recovery, refresh tokens, and Google OAuth. These FastAPI routes validate
Supabase JWTs and enforce backend authorization and profile boundaries.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.core.dependencies import get_auth_service_dep, get_current_user
from app.core.supabase_jwt import SupabaseIdentity
from app.schemas.auth import (
    AuthenticatedUserResponse,
    AuthSessionResponse,
    AuthStatusResponse,
    LogoutAcknowledgementResponse,
    PermissionsResponse,
    UpdateUserProfileRequest,
    UserProfileResponse,
)
from app.schemas.common import ErrorEnvelope
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])

_PROTECTED_RESPONSES: dict[int | str, dict[str, object]] = {
    401: {"model": ErrorEnvelope, "description": "Missing, malformed, expired, or invalid JWT."},
    403: {"model": ErrorEnvelope, "description": "Caller lacks required workspace permission."},
    501: {
        "model": ErrorEnvelope,
        "description": "Supabase Auth or profile persistence is not configured yet.",
    },
}


@router.get(
    "/status",
    response_model=AuthStatusResponse,
    summary="Supabase Auth and persistence readiness status",
)
async def auth_status(
    service: Annotated[AuthService, Depends(get_auth_service_dep)],
) -> AuthStatusResponse:
    return service.get_status()


@router.get(
    "/me",
    response_model=AuthenticatedUserResponse,
    summary="Get the verified authenticated user identity",
    responses=_PROTECTED_RESPONSES,
)
async def auth_me(
    current_user: Annotated[SupabaseIdentity, Depends(get_current_user)],
    service: Annotated[AuthService, Depends(get_auth_service_dep)],
) -> AuthenticatedUserResponse:
    return await service.get_me(current_user)


@router.get(
    "/session",
    response_model=AuthSessionResponse,
    summary="Inspect validated Supabase session metadata",
    responses=_PROTECTED_RESPONSES,
)
async def auth_session(
    current_user: Annotated[SupabaseIdentity, Depends(get_current_user)],
    service: Annotated[AuthService, Depends(get_auth_service_dep)],
) -> AuthSessionResponse:
    return service.get_session(current_user)


@router.get(
    "/profile",
    response_model=UserProfileResponse,
    summary="Fetch the caller's application UserProfile",
    responses=_PROTECTED_RESPONSES,
)
async def get_profile(
    current_user: Annotated[SupabaseIdentity, Depends(get_current_user)],
    service: Annotated[AuthService, Depends(get_auth_service_dep)],
) -> UserProfileResponse:
    return await service.get_profile(current_user)


@router.patch(
    "/profile",
    response_model=UserProfileResponse,
    summary="Update editable UserProfile fields",
    responses=_PROTECTED_RESPONSES,
)
async def patch_profile(
    payload: UpdateUserProfileRequest,
    current_user: Annotated[SupabaseIdentity, Depends(get_current_user)],
    service: Annotated[AuthService, Depends(get_auth_service_dep)],
) -> UserProfileResponse:
    return await service.update_profile(current_user, payload)


@router.get(
    "/permissions",
    response_model=PermissionsResponse,
    summary="Evaluate caller permissions for an optional workspace",
    responses=_PROTECTED_RESPONSES,
)
async def get_permissions(
    current_user: Annotated[SupabaseIdentity, Depends(get_current_user)],
    service: Annotated[AuthService, Depends(get_auth_service_dep)],
    workspace_id: Annotated[str | None, Query(min_length=1, max_length=64)] = None,
) -> PermissionsResponse:
    return await service.get_permissions(current_user, workspace_id=workspace_id)


@router.post(
    "/logout",
    response_model=LogoutAcknowledgementResponse,
    summary="Record backend logout audit acknowledgement",
    responses=_PROTECTED_RESPONSES,
)
async def auth_logout(
    current_user: Annotated[SupabaseIdentity, Depends(get_current_user)],
    service: Annotated[AuthService, Depends(get_auth_service_dep)],
) -> LogoutAcknowledgementResponse:
    return await service.record_logout(current_user)
