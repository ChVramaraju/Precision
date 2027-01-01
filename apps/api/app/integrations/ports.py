"""Abstract ports for AI, document/OCR, voice, email, and object storage integrations.

Concrete implementations live under `app/integrations/{ai,documents,email,storage}/`.
Backend domain services depend only on these typed protocols so external providers
remain swappable, testable, and honestly fail closed when unconfigured.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Protocol

from app.core.errors import IntegrationNotConfiguredError
from app.integrations.ai.provider_capabilities import AiCapability


@dataclass(frozen=True, slots=True)
class ProviderGenerationMeta:
    """Reproducibility and observability metadata returned alongside AI outputs."""

    provider: str
    model: str
    prompt_version: str
    schema_version: str
    latency_ms: int = 0
    input_tokens: int | None = None
    output_tokens: int | None = None


@dataclass(frozen=True, slots=True)
class RequirementExtractionOutput:
    """Untrusted raw model output envelope before deterministic backend validation."""

    raw_json: str
    provider: str
    model: str
    prompt_version: str
    schema_version: str
    latency_ms: int = 0
    input_tokens: int | None = None
    output_tokens: int | None = None


@dataclass(frozen=True, slots=True)
class StructuredGenerationResult:
    """Untrusted structured JSON output envelope returned by an LLM adapter."""

    parsed_json: dict[str, Any]
    raw_text: str
    meta: ProviderGenerationMeta


@dataclass(frozen=True, slots=True)
class DocumentExtractionResult:
    """Extracted text kept separate from immutable uploaded file bytes."""

    extracted_text: str
    extractor_provider: str
    status: str  # COMPLETED | NEEDS_REVIEW | FAILED
    pages: list[dict[str, Any]] = field(default_factory=list)
    confidence_note: str = ""
    error_message: str | None = None


class LlmProviderPort(Protocol):
    """Base protocol for structured JSON generation over an LLM provider."""

    @property
    def is_configured(self) -> bool: ...

    @property
    def provider_name(self) -> str: ...

    @property
    def model_name(self) -> str: ...

    async def generate_json(
        self,
        *,
        system_instruction: str,
        user_content: str,
        prompt_version: str,
        schema_version: str,
        capability: AiCapability = AiCapability.REQUIREMENT_EXTRACTION,
        json_schema: dict[str, Any] | None = None,
    ) -> StructuredGenerationResult: ...


class RequirementAnalyzerPort(Protocol):
    """Port for AI requirement extraction."""

    async def analyze_request(self, *, original_request: str) -> RequirementExtractionOutput: ...


class ClarificationGeneratorPort(Protocol):
    """Port for context-aware clarification question generation (never invents answers)."""

    async def generate_clarifications(
        self, *, context_json: dict[str, Any]
    ) -> StructuredGenerationResult: ...


class ProductArchitectPort(Protocol):
    """Port for proposing architecture nodes/edges strictly as PROPOSED."""

    async def propose_architecture(
        self, *, context_json: dict[str, Any]
    ) -> StructuredGenerationResult: ...


class DecisionImpactPort(Protocol):
    """Port for advisory multi-axis decision impact analysis."""

    async def analyze_impact(
        self, *, context_json: dict[str, Any]
    ) -> StructuredGenerationResult: ...


class BriefGeneratorPort(Protocol):
    """Port for drafting untouched sections of the 9-section brief baseline."""

    async def generate_brief_sections(
        self, *, context_json: dict[str, Any]
    ) -> StructuredGenerationResult: ...


class ConflictDetectionPort(Protocol):
    """Port for ambiguity and candidate conflict analysis across source statements."""

    async def detect_conflicts(
        self, *, context_json: dict[str, Any]
    ) -> StructuredGenerationResult: ...


class EmbeddingProviderPort(Protocol):
    """Port for generating vector embeddings for pgvector/semantic retrieval."""

    @property
    def is_configured(self) -> bool: ...

    async def embed_texts(self, *, texts: list[str]) -> list[list[float]]: ...


class DocumentExtractorPort(Protocol):
    """Port for document text/OCR extraction."""

    async def extract_text(self, *, object_key: str, mime_type: str) -> str: ...


class OcrEnginePort(Protocol):
    """Port for optical character recognition on images or scanned PDFs."""

    @property
    def is_configured(self) -> bool: ...

    async def extract_from_image_bytes(
        self, *, content: bytes, mime_type: str
    ) -> DocumentExtractionResult: ...


class VoiceProviderPort(Protocol):
    """Port for speech-to-text and text-to-speech (Priya voice assistant)."""

    @property
    def is_configured(self) -> bool: ...

    @property
    def provider_name(self) -> str: ...

    async def transcribe(self, *, audio_bytes: bytes, mime_type: str) -> str: ...

    async def synthesize(self, *, text: str, voice_id: str | None = None) -> bytes: ...


class EmailSenderPort(Protocol):
    """Port for transactional email delivery (identity emails remain in Supabase Auth)."""

    @property
    def is_configured(self) -> bool: ...

    async def send_email(
        self,
        *,
        to_email: str,
        subject: str,
        text_body: str,
        html_body: str | None = None,
    ) -> bool: ...


class UnconfiguredLlmProvider:
    """Honest fail-closed LLM adapter when no provider credentials are configured."""

    is_configured = False
    provider_name = "unconfigured"
    model_name = "none"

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
        _ = (system_instruction, user_content, prompt_version, schema_version, capability)
        raise IntegrationNotConfiguredError(
            "AI LLM provider",
            message=(
                "No LLM provider is configured. Set SARVAM_ENABLED=true and SARVAM_API_KEY "
                "(primary), or GEMINI_ENABLED=true, GEMINI_API_KEY, and GEMINI_MODEL (fallback) "
                "in apps/api/.env to enable live AI analysis."
            ),
        )


class UnconfiguredRequirementAnalyzer:
    """Honest fail-closed placeholder until live AI adapter is configured."""

    async def analyze_request(self, *, original_request: str) -> RequirementExtractionOutput:
        _ = original_request
        raise IntegrationNotConfiguredError(
            "AI requirement analysis",
            message=(
                "AI analysis adapter is not configured yet. Configure SARVAM_ENABLED=true and "
                "SARVAM_API_KEY (primary), or GEMINI_API_KEY and GEMINI_MODEL (fallback), in "
                "apps/api/.env to enable live requirement extraction."
            ),
        )


class UnconfiguredEmbeddingProvider:
    """Honest fail-closed embedding adapter (lexical tenant-safe retrieval stays active)."""

    is_configured = False

    async def embed_texts(self, *, texts: list[str]) -> list[list[float]]:
        _ = texts
        raise IntegrationNotConfiguredError(
            "Embedding provider",
            message="Embedding provider is not configured; using lexical tenant-safe retrieval.",
        )


class UnconfiguredOcrEngine:
    """Honest fail-closed OCR engine for images and scanned PDFs."""

    is_configured = False

    async def extract_from_image_bytes(
        self, *, content: bytes, mime_type: str
    ) -> DocumentExtractionResult:
        _ = (content, mime_type)
        raise IntegrationNotConfiguredError(
            "OCR engine",
            message=(
                "Image/scanned-PDF OCR engine (Tesseract or approved cloud OCR) is not "
                "installed or configured in this environment."
            ),
        )


class UnconfiguredVoiceProvider:
    """Honest fail-closed voice adapter until Sarvam/voice credentials are configured."""

    is_configured = False
    provider_name = "unconfigured"

    async def transcribe(self, *, audio_bytes: bytes, mime_type: str) -> str:
        _ = (audio_bytes, mime_type)
        raise IntegrationNotConfiguredError(
            "Voice STT provider",
            message="Live speech-to-text is not configured. Set SARVAM_ENABLED and SARVAM_API_KEY.",
        )

    async def synthesize(self, *, text: str, voice_id: str | None = None) -> bytes:
        _ = (text, voice_id)
        raise IntegrationNotConfiguredError(
            "Voice TTS provider",
            message="Live text-to-speech is not configured. Set SARVAM_ENABLED and SARVAM_API_KEY.",
        )
