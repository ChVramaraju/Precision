"""Shared response envelopes, health/readiness DTOs, and pagination metadata."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    """Base DTO forbidding undeclared fields."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class ErrorDetail(StrictModel):
    """Safe field-level validation detail."""

    field: str | None = None
    code: str
    message: str


class ErrorEnvelope(StrictModel):
    """Standard error response returned by all Precision API exception handlers."""

    code: str = Field(..., examples=["VALIDATION_ERROR"])
    message: str = Field(..., examples=["Request validation failed."])
    request_id: str | None = Field(default=None, examples=["9b2d3b4e-8c1a-4c3f-a8c1-1234567890ab"])
    details: list[ErrorDetail] = Field(default_factory=list)


class HealthResponse(StrictModel):
    """Process liveness response (does not claim database or external dependency readiness)."""

    status: Literal["ok"] = "ok"
    service: str
    version: str
    environment: str
    timestamp: datetime


class DependencyCheck(StrictModel):
    """Readiness probe result for one infrastructure dependency."""

    status: Literal["ready", "not_configured", "unavailable"]
    configured: bool
    detail: str
    driver: str | None = None


class ReadinessResponse(StrictModel):
    """Aggregated dependency readiness response."""

    status: Literal["ready", "not_ready"]
    service: str
    version: str
    environment: str
    timestamp: datetime
    checks: dict[str, DependencyCheck]


class IntegrationCapabilityStatus(StrictModel):
    """Truthful implementation/configuration status of a Precision backend subsystem."""

    status: Literal["active", "boundary_only", "not_configured", "disabled"]
    owner_workstream: str
    detail: str


class SystemStatusResponse(StrictModel):
    """Honest runtime capability report so clients never mistake stubs for live services."""

    service: str
    version: str
    environment: str
    api_version: str = "v1"
    timestamp: datetime
    capabilities: dict[str, IntegrationCapabilityStatus]


class PageMeta(StrictModel):
    """Offset/limit pagination metadata."""

    total: int = Field(ge=0)
    limit: int = Field(ge=1, le=200)
    offset: int = Field(ge=0)


class PaginatedResponse(StrictModel):
    """Generic paginated collection envelope."""

    items: list[Any]
    meta: PageMeta
