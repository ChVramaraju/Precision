"""Sarvam AI Chat Completions V2 adapter (`POST /v2/chat/completions`).

Primary AI intelligence provider for Precision:
- `sarvam-105b` for complex reasoning, extraction, architect proposals, and brief drafting.
- `sarvam-105b-conversations` for low-latency conversational Priya replies.
Supports strict JSON schema output, json_object mode, SSE streaming, timeouts, and retries.
"""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.core.errors import DependencyUnavailableError, IntegrationNotConfiguredError
from app.integrations.ai.gemini_adapter import _strip_json_fences
from app.integrations.ports import ProviderGenerationMeta, StructuredGenerationResult

_SARVAM_CHAT_V2_URL = "https://api.sarvam.ai/v2/chat/completions"


class SarvamChatProvider:
    """HTTPX client for Sarvam Token Factory Chat Completions V2 API."""

    is_configured = True

    def __init__(
        self,
        *,
        api_key: str,
        model: str = "sarvam-105b",
        timeout_seconds: float = 45.0,
        max_retries: int = 2,
    ) -> None:
        self._api_key = api_key
        self._model = model
        self._timeout = timeout_seconds
        self._max_retries = max_retries

    @property
    def provider_name(self) -> str:
        return "sarvam"

    @property
    def model_name(self) -> str:
        return self._model

    def _headers(self) -> dict[str, str]:
        return {
            "Content-Type": "application/json",
            "api-subscription-key": self._api_key,
        }

    async def generate_json(
        self,
        *,
        system_instruction: str,
        user_content: str,
        prompt_version: str,
        schema_version: str,
        model_override: str | None = None,
        json_schema: dict[str, Any] | None = None,
        max_tokens: int = 2048,
        temperature: float = 0.1,
    ) -> StructuredGenerationResult:
        model = model_override or self._model
        response_format: dict[str, Any] = (
            {
                "type": "json_schema",
                "json_schema": {
                    "name": schema_version.replace("-", "_"),
                    "strict": True,
                    "schema": json_schema,
                },
            }
            if json_schema
            else {"type": "json_object"}
        )
        payload: dict[str, Any] = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": user_content},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
            "response_format": response_format,
        }

        last_err: Exception | None = None
        started = time.monotonic()
        for attempt in range(self._max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self._timeout) as client:
                    resp = await client.post(
                        _SARVAM_CHAT_V2_URL, json=payload, headers=self._headers()
                    )
                if resp.status_code == 429 or resp.status_code >= 500:
                    if attempt < self._max_retries:
                        await asyncio.sleep(0.4 * (2**attempt))
                        continue
                    raise DependencyUnavailableError(
                        f"Sarvam AI temporarily unavailable (HTTP {resp.status_code})."
                    )
                if resp.status_code >= 400:
                    raise IntegrationNotConfiguredError(
                        "Sarvam AI provider",
                        message=f"Sarvam AI rejected request (HTTP {resp.status_code}).",
                    )
                body = resp.json()
                choices = body.get("choices") or []
                if not choices:
                    raise DependencyUnavailableError("Sarvam AI returned no choices.")
                raw_text = str(choices[0].get("message", {}).get("content", ""))
                cleaned = _strip_json_fences(raw_text)
                parsed = json.loads(cleaned)
                if not isinstance(parsed, dict):
                    raise ValueError("Sarvam JSON root must be an object.")
                usage = body.get("usage") or {}
                latency_ms = int((time.monotonic() - started) * 1000)
                return StructuredGenerationResult(
                    parsed_json=parsed,
                    raw_text=cleaned,
                    meta=ProviderGenerationMeta(
                        provider=self.provider_name,
                        model=model,
                        prompt_version=prompt_version,
                        schema_version=schema_version,
                        latency_ms=latency_ms,
                        input_tokens=usage.get("prompt_tokens"),
                        output_tokens=usage.get("completion_tokens"),
                    ),
                )
            except (httpx.TimeoutException, httpx.NetworkError) as exc:
                last_err = exc
                if attempt < self._max_retries:
                    await asyncio.sleep(0.4 * (2**attempt))
                    continue
                break
            except json.JSONDecodeError as exc:
                raise DependencyUnavailableError(
                    "Sarvam AI returned malformed JSON; output rejected safely."
                ) from exc

        raise DependencyUnavailableError(
            f"Sarvam AI request failed after retries ({type(last_err).__name__})."
        )

    async def stream_chat_tokens(
        self,
        *,
        system_instruction: str,
        user_content: str,
        model_override: str | None = None,
        max_tokens: int = 1024,
        temperature: float = 0.3,
    ) -> AsyncIterator[str]:
        """Stream SSE token deltas from Sarvam Chat Completions V2 for low-latency Priya UX."""
        payload = {
            "model": model_override or self._model,
            "messages": [
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": user_content},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": True,
        }
        async with (
            httpx.AsyncClient(timeout=self._timeout) as client,
            client.stream("POST", _SARVAM_CHAT_V2_URL, json=payload, headers=self._headers()) as r,
        ):
            if r.status_code >= 400:
                raise DependencyUnavailableError(
                    f"Sarvam streaming request failed (HTTP {r.status_code})."
                )
            async for line in r.aiter_lines():
                if not line.startswith("data:"):
                    continue
                data_str = line[5:].strip()
                if data_str == "[DONE]":
                    break
                try:
                    chunk = json.loads(data_str)
                    delta = chunk["choices"][0].get("delta", {}).get("content")
                    if delta:
                        yield str(delta)
                except (KeyError, IndexError, ValueError):
                    continue
