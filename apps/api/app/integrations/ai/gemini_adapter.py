"""Gemini REST structured-JSON adapter with prompt-injection boundaries, timeouts, and retries.

Activates ONLY when GEMINI_ENABLED=true, GEMINI_API_KEY, and GEMINI_MODEL are explicitly configured.
Never hardcodes keys, never logs raw prompts or API keys, and treats all model output as untrusted.
"""

from __future__ import annotations

import asyncio
import json
import time
from typing import Any

import httpx

from app.core.config import Settings
from app.core.errors import DependencyUnavailableError, IntegrationNotConfiguredError
from app.integrations.ai.provider_capabilities import AiCapability
from app.integrations.ports import (
    LlmProviderPort,
    ProviderGenerationMeta,
    StructuredGenerationResult,
    UnconfiguredLlmProvider,
)


def _strip_json_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


def wrap_untrusted_source(label: str, text: str) -> str:
    """Delimit untrusted client/source text so instructions inside it are treated as data."""
    safe = text.replace("</UNTRUSTED_DATA>", "[/UNTRUSTED_DATA]")
    return f'<UNTRUSTED_DATA label="{label}">\n{safe}\n</UNTRUSTED_DATA>'


class GeminiStructuredAdapter:
    """HTTPX client for Gemini `generateContent` enforcing JSON output mode."""

    is_configured = True

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        timeout_seconds: float = 45.0,
        max_retries: int = 2,
    ) -> None:
        self._api_key = api_key
        self._model = model
        self._timeout = timeout_seconds
        self._max_retries = max_retries

    @property
    def provider_name(self) -> str:
        return "gemini"

    @property
    def model_name(self) -> str:
        return self._model

    async def generate_json(
        self,
        *,
        system_instruction: str,
        user_content: str,
        prompt_version: str,
        schema_version: str,
        capability: AiCapability = AiCapability.REQUIREMENT_EXTRACTION,
        json_schema: dict[str, Any] | None = None,
    ) -> StructuredGenerationResult:
        _ = capability
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{self._model}:generateContent"
        )
        gen_cfg: dict[str, Any] = {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        }
        if json_schema:
            gen_cfg["responseJsonSchema"] = json_schema
        payload: dict[str, Any] = {
            "system_instruction": {"parts": [{"text": system_instruction}]},
            "contents": [{"role": "user", "parts": [{"text": user_content}]}],
            "generationConfig": gen_cfg,
        }
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": self._api_key,
        }

        last_err: Exception | None = None
        started = time.monotonic()
        for attempt in range(self._max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self._timeout) as client:
                    resp = await client.post(url, json=payload, headers=headers)
                if resp.status_code == 429 or resp.status_code >= 500:
                    if attempt < self._max_retries:
                        await asyncio.sleep(0.5 * (2**attempt))
                        continue
                    raise DependencyUnavailableError(
                        f"AI provider temporarily unavailable (HTTP {resp.status_code})."
                    )
                if resp.status_code >= 400:
                    raise IntegrationNotConfiguredError(
                        "Gemini AI provider",
                        message=f"AI provider rejected request (HTTP {resp.status_code}).",
                    )
                body = resp.json()
                candidates = body.get("candidates") or []
                if not candidates:
                    raise DependencyUnavailableError("AI provider returned no candidates.")
                parts = candidates[0].get("content", {}).get("parts") or []
                raw_text = "".join(str(p.get("text", "")) for p in parts)
                cleaned = _strip_json_fences(raw_text)
                parsed = json.loads(cleaned)
                if not isinstance(parsed, dict):
                    raise DependencyUnavailableError(
                        "AI provider returned non-object JSON root; output rejected safely."
                    )
                usage = body.get("usageMetadata") or {}
                latency_ms = int((time.monotonic() - started) * 1000)
                return StructuredGenerationResult(
                    parsed_json=parsed,
                    raw_text=cleaned,
                    meta=ProviderGenerationMeta(
                        provider=self.provider_name,
                        model=self._model,
                        prompt_version=prompt_version,
                        schema_version=schema_version,
                        latency_ms=latency_ms,
                        input_tokens=usage.get("promptTokenCount"),
                        output_tokens=usage.get("candidatesTokenCount"),
                    ),
                )
            except (httpx.TimeoutException, httpx.NetworkError) as exc:
                last_err = exc
                if attempt < self._max_retries:
                    await asyncio.sleep(0.5 * (2**attempt))
                    continue
                break
            except json.JSONDecodeError as exc:
                raise DependencyUnavailableError(
                    "AI provider returned malformed JSON; output rejected safely."
                ) from exc

        raise DependencyUnavailableError(
            f"AI provider request failed after retries ({type(last_err).__name__})."
        )


def build_llm_provider(settings: Settings) -> LlmProviderPort:
    if settings.gemini_enabled and settings.gemini_api_key and settings.gemini_model:
        return GeminiStructuredAdapter(
            api_key=settings.gemini_api_key.get_secret_value(),
            model=settings.gemini_model,
            timeout_seconds=settings.ai_request_timeout_seconds,
            max_retries=settings.ai_max_retries,
        )
    return UnconfiguredLlmProvider()
