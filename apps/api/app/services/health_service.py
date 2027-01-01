"""Health, readiness, and truthful system capability reporting service."""

from __future__ import annotations

from datetime import UTC, datetime

from app.core.config import Settings
from app.integrations.ai.provider_router import build_primary_llm_provider
from app.integrations.documents.ocr import build_ocr_engine
from app.integrations.voice.sarvam_adapter import build_voice_provider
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
                    status=(
                        "active"
                        if build_primary_llm_provider(self._settings).is_configured
                        else (
                            "not_configured"
                            if (self._settings.sarvam_enabled or self._settings.gemini_enabled)
                            else "disabled"
                        )
                    ),
                    owner_workstream="sanjay/ai-ml",
                    detail=(
                        "Sarvam-first provider router with selective Gemini fallback active."
                        if build_primary_llm_provider(self._settings).is_configured
                        else "AI provider router ready; awaiting SARVAM_API_KEY/GEMINI_API_KEY."
                    ),
                ),
                "document_ocr": IntegrationCapabilityStatus(
                    status=(
                        "active"
                        if build_ocr_engine(self._settings).is_configured
                        else ("not_configured" if self._settings.ocr_enabled else "disabled")
                    ),
                    owner_workstream="sanjay/ai-ml",
                    detail=(
                        "Local Tesseract OCR adapter configured (PDF/DOCX extraction active)."
                        if build_ocr_engine(self._settings).is_configured
                        else "PDF/DOCX extraction active; Tesseract OCR disabled or missing."
                    ),
                ),
                "voice_assistant": IntegrationCapabilityStatus(
                    status=(
                        "active"
                        if build_voice_provider(self._settings).is_configured
                        else ("not_configured" if self._settings.sarvam_enabled else "disabled")
                    ),
                    owner_workstream="sanjay/ai-ml",
                    detail=(
                        "Sarvam Saaras STT and Bulbul TTS adapter configured for Priya."
                        if build_voice_provider(self._settings).is_configured
                        else "Voice adapter ready; awaiting SARVAM_ENABLED and SARVAM_API_KEY."
                    ),
                ),
                "object_storage": IntegrationCapabilityStatus(
                    status=(
                        "active"
                        if self._settings.object_storage_provider != "none"
                        else "not_configured"
                    ),
                    owner_workstream="ramaraju/backend",
                    detail=(
                        f"Private object storage provider: "
                        f"{self._settings.object_storage_provider}."
                        if self._settings.object_storage_provider != "none"
                        else "Private object storage provider set to 'none'."
                    ),
                ),
                "background_workers": IntegrationCapabilityStatus(
                    status="not_configured" if self._settings.arq_enabled else "disabled",
                    owner_workstream="ramaraju/backend",
                    detail="Feature-gated off until async workload warrants Redis/ARQ.",
                ),
            },
        )
