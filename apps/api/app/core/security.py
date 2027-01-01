"""Security boundaries and cryptographic helpers (Supabase Auth single authority)."""

from __future__ import annotations

import hashlib
import hmac
import time
from dataclasses import dataclass

from app.core.config import Settings
from app.core.errors import AuthenticationError, IntegrationNotConfiguredError
from app.core.supabase_jwt import SupabaseIdentity, SupabaseJwtVerifier


@dataclass(frozen=True, slots=True)
class AuthContext:
    """Verified server-side caller identity (never constructed from client role headers)."""

    user_id: str
    workspace_id: str
    role: str
    issuer: str


def extract_bearer_token(authorization_header: str | None) -> str:
    """Extract a Bearer access token from the Authorization header safely."""
    if not authorization_header:
        raise AuthenticationError("Authorization header is required.")
    parts = authorization_header.strip().split(" ")
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise AuthenticationError("Authorization header must use Bearer scheme.")
    return parts[1].strip()


def verify_hmac_sha256_signature(
    *,
    payload: bytes,
    secret: str,
    provided_signature: str,
    timestamp_epoch: int,
    max_skew_seconds: int = 300,
    now_epoch: int | None = None,
) -> bool:
    """Verify webhook HMAC-SHA256 signature with replay-window and constant-time compare."""
    if not secret or not provided_signature:
        return False
    current = int(time.time()) if now_epoch is None else now_epoch
    if abs(current - timestamp_epoch) > max_skew_seconds:
        return False

    signed_message = f"{timestamp_epoch}.".encode() + payload
    expected_digest = hmac.new(
        secret.encode("utf-8"),
        signed_message,
        hashlib.sha256,
    ).hexdigest()
    normalized = provided_signature.removeprefix("sha256=").strip().lower()
    return hmac.compare_digest(expected_digest, normalized)


async def require_auth_context(
    settings: Settings,
    *,
    authorization_header: str | None = None,
    verifier: SupabaseJwtVerifier | None = None,
) -> SupabaseIdentity:
    """Fail-closed Supabase JWT verification boundary for protected endpoints."""
    if not settings.supabase_auth_configured():
        raise IntegrationNotConfiguredError(
            "Supabase Auth",
            message=(
                "Live Supabase Auth verification is not configured in this environment. "
                "Protected routes remain closed until SUPABASE_URL and AUTH_LIVE_ENABLED are set."
            ),
        )
    token = extract_bearer_token(authorization_header)
    active_verifier = verifier or SupabaseJwtVerifier(settings=settings)
    return await active_verifier.verify_access_token(token)
