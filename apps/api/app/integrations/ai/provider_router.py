"""Central Sarvam-first AI provider router with selective Gemini fallback & circuit breaking."""

from __future__ import annotations

import hashlib
import time
from typing import Any

from app.core.config import Settings
from app.core.errors import DependencyUnavailableError, IntegrationNotConfiguredError
from app.integrations.ai.gemini_adapter import GeminiStructuredAdapter
from app.integrations.ai.provider_capabilities import (
    AiCapability,
    CapabilitySpec,
    build_capability_registry,
)
from app.integrations.ai.sarvam_provider import SarvamChatProvider
from app.integrations.ai.telemetry import (
    ProviderTelemetryStore,
    UsageEvent,
    global_provider_telemetry,
)
from app.integrations.ports import (
    LlmProviderPort,
    StructuredGenerationResult,
)
from app.observability.logging import request_id_ctx

_DEGENERATE_STRINGS = frozenset({"", "...", "..", ".", "…", "placeholder", "n/a", "none"})


def _is_degenerate_string(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    stripped = value.strip()
    if stripped.lower() in _DEGENERATE_STRINGS:
        return True
    return len(stripped) <= 3 and all(ch in ".…" for ch in stripped)


def _check_schema_quality(parsed: dict[str, Any], json_schema: dict[str, Any] | None) -> str | None:
    """Reject untrusted structured outputs missing required keys or echoing placeholders."""
    if not json_schema:
        return None
    req_keys = json_schema.get("required") or []
    props = json_schema.get("properties") or {}
    for key in req_keys:
        if key not in parsed:
            return f"missing_key:{key}"
        prop_spec = props.get(key) or {}
        if prop_spec.get("type") == "string" and _is_degenerate_string(parsed[key]):
            return f"placeholder_echo:{key}"
        if prop_spec.get("type") == "array":
            arr = parsed[key]
            if not isinstance(arr, list) or len(arr) == 0:
                return f"empty_or_invalid_array:{key}"
            item_spec = prop_spec.get("items") or {}
            item_req = item_spec.get("required") or []
            item_props = item_spec.get("properties") or {}
            for item in arr:
                if not isinstance(item, dict):
                    return f"non_object_item:{key}"
                for rk in item_req:
                    if rk not in item:
                        return f"missing_item_key:{key}.{rk}"
                    rk_spec = item_props.get(rk) or {}
                    if rk_spec.get("type") == "string" and _is_degenerate_string(item[rk]):
                        return f"placeholder_echo:{key}.{rk}"
                    enum_vals = rk_spec.get("enum")
                    if enum_vals and item[rk] not in enum_vals:
                        return f"invalid_enum:{key}.{rk}"
    return None


class SarvamFirstProviderRouter:
    """Implements LlmProviderPort with strict priority: Sarvam AI -> Gemini -> safe error.

    Never sends traffic to both providers unnecessarily. Never falls back silently when
    `allow_cloud_fallback=False` or `fallback_enabled=False`. Always tracks actual provider
    used, fallback reason, latency, tokens, and circuit-breaker state.
    """

    def __init__(
        self,
        *,
        sarvam: SarvamChatProvider | None,
        gemini: GeminiStructuredAdapter | None,
        registry: dict[AiCapability, CapabilitySpec],
        fallback_enabled: bool = True,
        cache_ttl_seconds: float = 300.0,
        telemetry: ProviderTelemetryStore = global_provider_telemetry,
    ) -> None:
        self._sarvam = sarvam
        self._gemini = gemini
        self._registry = registry
        self._fallback_enabled = fallback_enabled
        self._cache_ttl = cache_ttl_seconds
        self._telemetry = telemetry

    @property
    def is_configured(self) -> bool:
        return bool(
            (self._sarvam and self._sarvam.is_configured)
            or (self._gemini and self._gemini.is_configured)
        )

    @property
    def provider_name(self) -> str:
        if self._sarvam and self._sarvam.is_configured:
            return "sarvam"
        if self._gemini and self._gemini.is_configured:
            return "gemini"
        return "unconfigured"

    @property
    def model_name(self) -> str:
        if self._sarvam and self._sarvam.is_configured:
            return self._sarvam.model_name
        if self._gemini and self._gemini.is_configured:
            return self._gemini.model_name
        return "none"

    @property
    def fallback_provider_name(self) -> str:
        if self._gemini and self._gemini.is_configured and self._fallback_enabled:
            return "gemini"
        return "none"

    def _cache_key(
        self,
        capability: AiCapability,
        system_instruction: str,
        user_content: str,
        prompt_version: str,
    ) -> str:
        raw = f"{capability.value}|{prompt_version}|{system_instruction}|{user_content}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    async def generate_json(
        self,
        *,
        system_instruction: str,
        user_content: str,
        prompt_version: str,
        schema_version: str,
        capability: AiCapability = AiCapability.REQUIREMENT_EXTRACTION,
        json_schema: dict[str, Any] | None = None,
        allow_fallback_override: bool | None = None,
        use_cache: bool = True,
    ) -> StructuredGenerationResult:
        spec = self._registry[capability]
        if not self.is_configured:
            raise IntegrationNotConfiguredError(
                "AI LLM provider",
                message=(
                    "Neither Sarvam AI nor Gemini is configured. Set SARVAM_ENABLED=true and "
                    "SARVAM_API_KEY (primary), or GEMINI_ENABLED=true, GEMINI_API_KEY, and "
                    "GEMINI_MODEL (fallback) in apps/api/.env."
                ),
            )

        ckey = self._cache_key(capability, system_instruction, user_content, prompt_version)
        if use_cache:
            cached = self._telemetry.get_cached(ckey, self._cache_ttl)
            if isinstance(cached, StructuredGenerationResult):
                return cached

        req_id = request_id_ctx.get()
        fallback_reason: str | None = None
        allow_fb = (
            self._fallback_enabled and spec.allow_cloud_fallback
            if allow_fallback_override is None
            else (allow_fallback_override and spec.allow_cloud_fallback)
        )

        # Priority 1: Sarvam AI
        if self._sarvam and self._sarvam.is_configured:
            if self._telemetry.breaker.allow_request("sarvam"):
                t0 = time.monotonic()
                try:
                    res = await self._sarvam.generate_json(
                        system_instruction=system_instruction,
                        user_content=user_content,
                        prompt_version=prompt_version,
                        schema_version=schema_version,
                        model_override=spec.preferred_model,
                        json_schema=json_schema,
                        max_tokens=spec.max_token_budget or 2048,
                    )
                    quality_err = _check_schema_quality(res.parsed_json, json_schema)
                    if quality_err is not None and allow_fb and self._gemini:
                        raise DependencyUnavailableError(
                            f"Sarvam output failed schema quality gate ({quality_err})."
                        )
                    self._telemetry.breaker.record_success("sarvam")
                    self._telemetry.record(
                        UsageEvent(
                            provider="sarvam",
                            model=res.meta.model,
                            operation=capability.value,
                            request_id=req_id,
                            latency_ms=res.meta.latency_ms,
                            success=True,
                            input_tokens=res.meta.input_tokens or 0,
                            output_tokens=res.meta.output_tokens or 0,
                        )
                    )
                    if use_cache:
                        self._telemetry.set_cached(ckey, res)
                    return res
                except (DependencyUnavailableError, IntegrationNotConfiguredError) as exc:
                    elapsed = int((time.monotonic() - t0) * 1000)
                    fallback_reason = f"sarvam_error:{type(exc).__name__}"
                    self._telemetry.breaker.record_failure("sarvam")
                    self._telemetry.record(
                        UsageEvent(
                            provider="sarvam",
                            model=spec.preferred_model,
                            operation=capability.value,
                            request_id=req_id,
                            latency_ms=elapsed,
                            success=False,
                            fallback_triggered=bool(allow_fb and self._gemini),
                            fallback_reason=fallback_reason if allow_fb else None,
                        )
                    )
                    if not (allow_fb and self._gemini):
                        raise
            else:
                fallback_reason = "sarvam_circuit_open"
                if not (allow_fb and self._gemini):
                    raise DependencyUnavailableError(
                        "Sarvam AI circuit breaker is OPEN and no eligible fallback is configured."
                    )

        # Priority 2: Selective Gemini fallback
        if (
            self._gemini
            and self._gemini.is_configured
            and (fallback_reason is None or allow_fb)
            and self._telemetry.breaker.allow_request("gemini")
        ):
            t0 = time.monotonic()
            try:
                res = await self._gemini.generate_json(
                    system_instruction=system_instruction,
                    user_content=user_content,
                    prompt_version=prompt_version,
                    schema_version=schema_version,
                    capability=capability,
                    json_schema=json_schema,
                )
                self._telemetry.breaker.record_success("gemini")
                self._telemetry.record(
                    UsageEvent(
                        provider="gemini",
                        model=res.meta.model,
                        operation=capability.value,
                        request_id=req_id,
                        latency_ms=res.meta.latency_ms,
                        success=True,
                        input_tokens=res.meta.input_tokens or 0,
                        output_tokens=res.meta.output_tokens or 0,
                        fallback_triggered=fallback_reason is not None,
                        fallback_reason=fallback_reason,
                    )
                )
                if use_cache:
                    self._telemetry.set_cached(ckey, res)
                return res
            except (DependencyUnavailableError, IntegrationNotConfiguredError) as exc:
                elapsed = int((time.monotonic() - t0) * 1000)
                self._telemetry.breaker.record_failure("gemini")
                self._telemetry.record(
                    UsageEvent(
                        provider="gemini",
                        model=self._gemini.model_name,
                        operation=capability.value,
                        request_id=req_id,
                        latency_ms=elapsed,
                        success=False,
                        fallback_reason=f"gemini_error:{type(exc).__name__}",
                    )
                )
                raise

        raise DependencyUnavailableError(
            "No eligible AI provider is currently available (Sarvam primary & Gemini fallback)."
        )


def build_primary_llm_provider(settings: Settings) -> LlmProviderPort:
    """Build Sarvam-first provider router with Gemini fallback (never fabricates output)."""
    sarvam: SarvamChatProvider | None = None
    if settings.sarvam_enabled and settings.sarvam_api_key:
        raw_s = settings.sarvam_api_key.get_secret_value().strip()
        if raw_s:
            sarvam = SarvamChatProvider(
                api_key=raw_s,
                model=settings.sarvam_chat_model,
                timeout_seconds=settings.ai_request_timeout_seconds,
                max_retries=settings.ai_max_retries,
            )

    gemini: GeminiStructuredAdapter | None = None
    if settings.gemini_enabled and settings.gemini_api_key and settings.gemini_model:
        raw_g = settings.gemini_api_key.get_secret_value().strip()
        if raw_g:
            gemini = GeminiStructuredAdapter(
                api_key=raw_g,
                model=settings.gemini_model,
                timeout_seconds=settings.ai_request_timeout_seconds,
                max_retries=settings.ai_max_retries,
            )

    registry = build_capability_registry(
        sarvam_chat_model=settings.sarvam_chat_model,
        sarvam_conversation_model=settings.sarvam_conversation_model,
        sarvam_stt_model=settings.sarvam_stt_model,
        sarvam_tts_model=settings.sarvam_tts_model,
        gemini_model=settings.gemini_model,
    )
    return SarvamFirstProviderRouter(
        sarvam=sarvam,
        gemini=gemini,
        registry=registry,
        fallback_enabled=settings.ai_fallback_enabled,
        cache_ttl_seconds=settings.ai_cache_ttl_seconds,
    )
