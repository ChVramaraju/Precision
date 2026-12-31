"""Abstract ports for AI, document extraction, and object storage integrations.

Per ADR-008 and apps/api/app/integrations/README.md, concrete implementations under
integrations/ai/ and integrations/documents/ are reserved for the AI/ML workstream
(sanjay/ai-ml). Backend services depend only on these typed protocols.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from app.core.errors import IntegrationNotConfiguredError


@dataclass(frozen=True, slots=True)
class RequirementExtractionOutput:
    """Untrusted raw model output envelope before deterministic backend validation."""

    raw_json: str
    provider: str
    model: str
    prompt_version: str
    schema_version: str


class RequirementAnalyzerPort(Protocol):
    """Port for AI requirement extraction (implemented by sanjay/ai-ml)."""

    async def analyze_request(self, *, original_request: str) -> RequirementExtractionOutput: ...


class DocumentExtractorPort(Protocol):
    """Port for document text/OCR extraction (implemented by sanjay/ai-ml)."""

    async def extract_text(self, *, object_key: str, mime_type: str) -> str: ...


class UnconfiguredRequirementAnalyzer:
    """Honest fail-closed placeholder until live AI adapter is integrated."""

    async def analyze_request(self, *, original_request: str) -> RequirementExtractionOutput:
        _ = original_request
        raise IntegrationNotConfiguredError(
            "AI requirement analysis",
            message=(
                "AI analysis adapter is not configured yet. "
                "Concrete integration is owned by the sanjay/ai-ml workstream."
            ),
        )
