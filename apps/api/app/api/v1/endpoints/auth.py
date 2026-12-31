"""Authentication readiness endpoint aligned with frontend AUTH_ENDPOINTS."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings
from app.core.dependencies import get_settings_dep
from app.schemas.auth import AuthStatusResponse

router = APIRouter(prefix="/auth", tags=["auth"])

PLANNED_AUTH_ENDPOINTS: dict[str, str] = {
    "signIn": "/auth/login",
    "signUp": "/auth/signup",
    "signOut": "/auth/logout",
    "session": "/auth/session",
    "forgotPassword": "/auth/forgot-password",
    "resetPassword": "/auth/reset-password",
    "verifyEmail": "/auth/verify-email",
    "resendVerification": "/auth/resend-verification",
    "googleOAuthStart": "/auth/oauth/google/start",
    "googleOAuthCallback": "/auth/oauth/google/callback",
}


@router.get(
    "/status",
    response_model=AuthStatusResponse,
    summary="Authentication provider readiness status",
)
async def auth_status(
    settings: Annotated[Settings, Depends(get_settings_dep)],
) -> AuthStatusResponse:
    if not settings.auth_live_enabled:
        return AuthStatusResponse(
            live_auth_enabled=False,
            google_oauth_enabled=False,
            status="not_configured",
            message=(
                "Authentication endpoints are not live in this milestone. "
                "Protected routes fail closed until identity provider integration is completed."
            ),
            planned_endpoints=PLANNED_AUTH_ENDPOINTS,
        )
    return AuthStatusResponse(
        live_auth_enabled=False,
        google_oauth_enabled=False,
        status="provider_adapter_pending",
        message=(
            "AUTH_LIVE_ENABLED is true, but the server-side token verification adapter "
            "has not been implemented yet. Protected routes remain closed."
        ),
        planned_endpoints=PLANNED_AUTH_ENDPOINTS,
    )
