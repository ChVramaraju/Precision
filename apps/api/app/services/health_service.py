"""Health, readiness, and truthful system capability reporting service."""

from __future__ import annotations

from datetime import UTC, datetime

from app.core.config import Settings
from app.repositories.ports import DatabaseProbeRepository
from app.schemas.common import (
    DependencyCheck,
    HealthResponse,
    IntegrationCapabilityStatus,
    ReadinessResponse,
    SystemStatusResponse,
)


class HealthService:
    """Computes liveness, readiness, and honest capability statuses."""

    def __init__(
        self,
        *,
        settings: Settings,
        db_probe: DatabaseProbeRepository,
    ) -> None:
        self._settings = settings
        self._db_probe = db_probe

    def get_liveness(self) -> HealthResponse:
        return HealthResponse(
            status="ok",
            service=self._settings.app_name,
            version=self._settings.app_version,
            environment=self._settings.app_env,
            timestamp=datetime.now(tz=UTC),
        )

    async def get_readiness(self) -> ReadinessResponse:
        probe = await self._db_probe.ping()
        db_check = DependencyCheck(
            status=probe.status,
            configured=probe.configured,
            detail=probe.detail,
            driver=probe.driver,
        )
        overall_ready = probe.status == "ready"
        return ReadinessResponse(
            status="ready" if overall_ready else "not_ready",
            service=self._settings.app_name,
            version=self._settings.app_version,
            environment=self._settings.app_env,
            timestamp=datetime.now(tz=UTC),
            checks={"database": db_check},
        )

    async def get_system_status(self) -> SystemStatusResponse:
        probe = await self._db_probe.ping()
        db_capability_status: str = "active" if probe.status == "ready" else "boundary_only"
        return SystemStatusResponse(
            service=self._settings.app_name,
            version=self._settings.app_version,
            environment=self._settings.app_env,
            api_version="v1",
            timestamp=datetime.now(tz=UTC),
            capabilities={
                "http_foundation": IntegrationCapabilityStatus(
                    status="active",
                    owner_workstream="ramaraju/backend",
                    detail="FastAPI factory, config, middleware, error envelope, and OpenAPI.",
                ),
                "visual_spec_validator": IntegrationCapabilityStatus(
                    status="active",
                    owner_workstream="ramaraju/backend",
                    detail="Deterministic two-pass visual-spec-v1 validator active.",
                ),
                "database": IntegrationCapabilityStatus(
                    status="active" if db_capability_status == "active" else "boundary_only",
                    owner_workstream="nikhil/db",
                    detail=probe.detail,
                ),
                "authentication": IntegrationCapabilityStatus(
                    status="active"
                    if self._settings.supabase_auth_configured()
                    else "not_configured",
                    owner_workstream="ramaraju/backend",
                    detail=(
                        "Supabase JWT verifier configured; check /api/v1/auth/status for Google "
                        "OAuth and DB persistence flags."
                        if self._settings.supabase_auth_configured()
                        else "Supabase Auth JWT verifier ready; awaiting SUPABASE_URL and "
                        "AUTH_LIVE_ENABLED=true."
                    ),
                ),
                "ai_analysis": IntegrationCapabilityStatus(
                    status="not_configured" if self._settings.gemini_enabled else "disabled",
                    owner_workstream="sanjay/ai-ml",
                    detail="Adapter port defined; concrete AI pipeline pending sanjay/ai-ml.",
                ),
                "document_ocr": IntegrationCapabilityStatus(
                    status="not_configured" if self._settings.ocr_enabled else "disabled",
                    owner_workstream="sanjay/ai-ml",
                    detail="Feature-gated off until extraction adapter and upload policy exist.",
                ),
                "voice_assistant": IntegrationCapabilityStatus(
                    status="not_configured" if self._settings.sarvam_enabled else "disabled",
                    owner_workstream="sanjay/ai-ml",
                    detail="Feature-gated off until Sarvam integration is approved and configured.",
                ),
                "object_storage": IntegrationCapabilityStatus(
                    status="not_configured",
                    owner_workstream="ramaraju/backend",
                    detail="Storage port defined; no live storage adapter configured.",
                ),
                "background_workers": IntegrationCapabilityStatus(
                    status="not_configured" if self._settings.arq_enabled else "disabled",
                    owner_workstream="ramaraju/backend",
                    detail="Feature-gated off until async workload warrants Redis/ARQ.",
                ),
            },
        )
