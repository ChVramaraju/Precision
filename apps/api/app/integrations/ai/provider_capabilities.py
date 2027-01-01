"""Capability-based provider routing registry (Sarvam AI first, Gemini selective fallback)."""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum
from typing import Literal

ProviderId = Literal["sarvam", "gemini", "local_tesseract", "unconfigured"]
VerificationStatus = Literal["LIVE-VERIFIED", "MOCK-VERIFIED", "IMPLEMENTED", "BLOCKED"]


class AiCapability(StrEnum):
    REQUIREMENT_EXTRACTION = "requirement_extraction"
    CONFLICT_DETECTION = "conflict_detection"
    CLARIFICATION_GEN = "clarification_gen"
    ARCHITECT_PROPOSAL = "architect_proposal"
    DECISION_IMPACT = "decision_impact"
    BRIEF_DRAFT = "brief_draft"
    PRIYA_CONVERSATION = "priya_conversation"
    PROJECT_SUMMARY = "project_summary"
    STT_REST = "stt_rest"
    STT_STREAMING = "stt_streaming"
    TTS_EMOTION_AWARE = "tts_emotion_aware"
    DOC_VISION_OCR = "doc_vision_ocr"


@dataclass(frozen=True, slots=True)
class CapabilitySpec:
    capability: AiCapability
    preferred_provider: ProviderId
    preferred_model: str
    fallback_provider: ProviderId
    fallback_model: str | None
    timeout_seconds: float
    max_retries: int
    requires_structured_json: bool
    max_token_budget: int
    allow_cloud_fallback: bool
    verification_status: VerificationStatus


def build_capability_registry(
    *,
    sarvam_chat_model: str = "sarvam-105b",
    sarvam_conversation_model: str = "sarvam-105b-conversations",
    sarvam_stt_model: str = "saaras:v4",
    sarvam_tts_model: str = "bulbul:v4-flash",
    gemini_model: str | None = None,
) -> dict[AiCapability, CapabilitySpec]:
    fb_model = gemini_model or "gemini-fallback-unconfigured"
    return {
        AiCapability.REQUIREMENT_EXTRACTION: CapabilitySpec(
            capability=AiCapability.REQUIREMENT_EXTRACTION,
            preferred_provider="sarvam",
            preferred_model=sarvam_chat_model,
            fallback_provider="gemini",
            fallback_model=fb_model,
            timeout_seconds=45.0,
            max_retries=2,
            requires_structured_json=True,
            max_token_budget=4096,
            allow_cloud_fallback=True,
            verification_status="MOCK-VERIFIED",
        ),
        AiCapability.CONFLICT_DETECTION: CapabilitySpec(
            capability=AiCapability.CONFLICT_DETECTION,
            preferred_provider="sarvam",
            preferred_model=sarvam_chat_model,
            fallback_provider="gemini",
            fallback_model=fb_model,
            timeout_seconds=45.0,
            max_retries=2,
            requires_structured_json=True,
            max_token_budget=3072,
            allow_cloud_fallback=True,
            verification_status="IMPLEMENTED",
        ),
        AiCapability.CLARIFICATION_GEN: CapabilitySpec(
            capability=AiCapability.CLARIFICATION_GEN,
            preferred_provider="sarvam",
            preferred_model=sarvam_chat_model,
            fallback_provider="gemini",
            fallback_model=fb_model,
            timeout_seconds=35.0,
            max_retries=2,
            requires_structured_json=True,
            max_token_budget=2048,
            allow_cloud_fallback=True,
            verification_status="IMPLEMENTED",
        ),
        AiCapability.ARCHITECT_PROPOSAL: CapabilitySpec(
            capability=AiCapability.ARCHITECT_PROPOSAL,
            preferred_provider="sarvam",
            preferred_model=sarvam_chat_model,
            fallback_provider="gemini",
            fallback_model=fb_model,
            timeout_seconds=45.0,
            max_retries=2,
            requires_structured_json=True,
            max_token_budget=4096,
            allow_cloud_fallback=True,
            verification_status="IMPLEMENTED",
        ),
        AiCapability.DECISION_IMPACT: CapabilitySpec(
            capability=AiCapability.DECISION_IMPACT,
            preferred_provider="sarvam",
            preferred_model=sarvam_chat_model,
            fallback_provider="gemini",
            fallback_model=fb_model,
            timeout_seconds=35.0,
            max_retries=2,
            requires_structured_json=True,
            max_token_budget=2048,
            allow_cloud_fallback=True,
            verification_status="IMPLEMENTED",
        ),
        AiCapability.BRIEF_DRAFT: CapabilitySpec(
            capability=AiCapability.BRIEF_DRAFT,
            preferred_provider="sarvam",
            preferred_model=sarvam_chat_model,
            fallback_provider="gemini",
            fallback_model=fb_model,
            timeout_seconds=50.0,
            max_retries=2,
            requires_structured_json=True,
            max_token_budget=6144,
            allow_cloud_fallback=True,
            verification_status="IMPLEMENTED",
        ),
        AiCapability.PRIYA_CONVERSATION: CapabilitySpec(
            capability=AiCapability.PRIYA_CONVERSATION,
            preferred_provider="sarvam",
            preferred_model=sarvam_conversation_model,
            fallback_provider="gemini",
            fallback_model=fb_model,
            timeout_seconds=20.0,
            max_retries=1,
            requires_structured_json=True,
            max_token_budget=1536,
            allow_cloud_fallback=True,
            verification_status="MOCK-VERIFIED",
        ),
        AiCapability.PROJECT_SUMMARY: CapabilitySpec(
            capability=AiCapability.PROJECT_SUMMARY,
            preferred_provider="sarvam",
            preferred_model=sarvam_conversation_model,
            fallback_provider="gemini",
            fallback_model=fb_model,
            timeout_seconds=25.0,
            max_retries=1,
            requires_structured_json=True,
            max_token_budget=1536,
            allow_cloud_fallback=True,
            verification_status="IMPLEMENTED",
        ),
        AiCapability.STT_REST: CapabilitySpec(
            capability=AiCapability.STT_REST,
            preferred_provider="sarvam",
            preferred_model=sarvam_stt_model,
            fallback_provider="unconfigured",
            fallback_model=None,
            timeout_seconds=30.0,
            max_retries=1,
            requires_structured_json=False,
            max_token_budget=0,
            allow_cloud_fallback=False,
            verification_status="BLOCKED",
        ),
        AiCapability.STT_STREAMING: CapabilitySpec(
            capability=AiCapability.STT_STREAMING,
            preferred_provider="sarvam",
            preferred_model=sarvam_stt_model,
            fallback_provider="unconfigured",
            fallback_model=None,
            timeout_seconds=60.0,
            max_retries=0,
            requires_structured_json=False,
            max_token_budget=0,
            allow_cloud_fallback=False,
            verification_status="BLOCKED",
        ),
        AiCapability.TTS_EMOTION_AWARE: CapabilitySpec(
            capability=AiCapability.TTS_EMOTION_AWARE,
            preferred_provider="sarvam",
            preferred_model=sarvam_tts_model,
            fallback_provider="unconfigured",
            fallback_model=None,
            timeout_seconds=20.0,
            max_retries=1,
            requires_structured_json=False,
            max_token_budget=0,
            allow_cloud_fallback=False,
            verification_status="BLOCKED",
        ),
        AiCapability.DOC_VISION_OCR: CapabilitySpec(
            capability=AiCapability.DOC_VISION_OCR,
            preferred_provider="local_tesseract",
            preferred_model="tesseract-5.4.0",
            fallback_provider="sarvam",
            fallback_model="doc-ai-v1",
            timeout_seconds=60.0,
            max_retries=1,
            requires_structured_json=False,
            max_token_budget=0,
            # Confidential customer documents stay local unless cloud OCR is explicitly authorized!
            allow_cloud_fallback=False,
            verification_status="LIVE-VERIFIED",
        ),
    }
