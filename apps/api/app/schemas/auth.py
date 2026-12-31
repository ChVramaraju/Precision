"""Authentication readiness contract DTO (no fake sessions or tokens)."""

from __future__ import annotations

from typing import Literal

from app.schemas.common import StrictModel


class AuthStatusResponse(StrictModel):
    """Reports honest authentication implementation status and planned endpoint map."""

    live_auth_enabled: bool = False
    google_oauth_enabled: bool = False
    status: Literal["not_configured", "provider_adapter_pending"]
    message: str
    planned_endpoints: dict[str, str]
