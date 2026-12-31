"""Security boundaries and cryptographic helpers (fail-closed until auth is wired)."""

from __future__ import annotations

import hashlib
import hmac
import time
from dataclasses import dataclass

from app.core.config import Settings
from app.core.errors import IntegrationNotConfiguredError


@dataclass(frozen=True, slots=True)
class AuthContext:
    """Verified server-side caller identity (never constructed from client role headers)."""

    user_id: str
    workspace_id: str
    role: str
    issuer: str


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


async def require_auth_context(settings: Settings) -> AuthContext:
    """Fail-closed authentication boundary until identity provider integration is completed.

    Intentionally rejects all calls rather than trusting spoofable client headers or
    returning fabricated demo sessions.
    """
    if not settings.auth_live_enabled:
        raise IntegrationNotConfiguredError(
            "Authentication",
            message=(
                "Live authentication is not configured in this milestone. "
                "Protected routes remain closed until identity verification is wired."
            ),
        )
    raise IntegrationNotConfiguredError(
        "Authentication",
        message="Token verification adapter has not been implemented yet.",
    )
