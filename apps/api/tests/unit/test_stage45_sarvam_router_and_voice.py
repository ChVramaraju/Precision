"""Stage 4.5 tests: Sarvam-first routing, Gemini fallback, circuit breaker, emotion TTS & Vision.

All tests below use deterministic mocked HTTP transports (MOCK-VERIFIED).
They DO NOT claim live Sarvam or Gemini API calls succeeded.
"""

from __future__ import annotations

import base64
import json
from typing import Any

import httpx
import pytest

from app.core.errors import (
    DependencyUnavailableError,
    IntegrationNotConfiguredError,
    ValidationAppError,
)
from app.integrations.ai.gemini_adapter import GeminiStructuredAdapter
from app.integrations.ai.provider_capabilities import (
    AiCapability,
    build_capability_registry,
)
from app.integrations.ai.provider_router import SarvamFirstProviderRouter
from app.integrations.ai.sarvam_provider import SarvamChatProvider
from app.integrations.ai.telemetry import ProviderTelemetryStore
from app.integrations.documents.sarvam_vision import SarvamVisionDocumentAdapter
from app.integrations.voice.emotion import (
    EMOTION_SPEECH_PROFILES,
    FEMALE_VOICE_CANDIDATES,
    classify_response_emotion,
    get_speech_style,
    strip_spoken_emotion_tags,
)
from app.integrations.voice.sarvam_adapter import (
    SarvamVoiceAdapter,
    normalize_stt_language,
    normalize_stt_mime,
)


def test_capability_registry_prefers_sarvam_and_keeps_ocr_local_first() -> None:
    reg = build_capability_registry(gemini_model="gemini-test-model")
    assert reg[AiCapability.REQUIREMENT_EXTRACTION].preferred_provider == "sarvam"
    assert reg[AiCapability.REQUIREMENT_EXTRACTION].preferred_model == "sarvam-105b"
    assert reg[AiCapability.REQUIREMENT_EXTRACTION].fallback_provider == "gemini"
    assert reg[AiCapability.PRIYA_CONVERSATION].preferred_model == "sarvam-105b-conversations"
    # Confidential customer documents stay local unless cloud OCR is explicitly authorized!
    assert reg[AiCapability.DOC_VISION_OCR].preferred_provider == "local_tesseract"
    assert reg[AiCapability.DOC_VISION_OCR].allow_cloud_fallback is False


def test_female_voice_catalog_and_emotion_profiles() -> None:
    assert len(FEMALE_VOICE_CANDIDATES) >= 4
    assert all(c.gender == "female" for c in FEMALE_VOICE_CANDIDATES)
    assert len(EMOTION_SPEECH_PROFILES) == 10

    assert (
        classify_response_emotion(user_message="Hello Priya!", assistant_reply="Welcome!") == "WARM"
    )
    assert (
        classify_response_emotion(user_message="Run check", assistant_reply="Warning: blocked!")
        == "SERIOUS"
    )
    assert (
        classify_response_emotion(
            user_message="I am frustrated with this error",
            assistant_reply="I understand, sorry about that.",
        )
        == "EMPATHETIC"
    )
    assert (
        classify_response_emotion(
            user_message="Check schema", assistant_reply="Postgres RLS uses UNICODE_CODEPOINT."
        )
        == "CALM"
    )
    assert strip_spoken_emotion_tags("[EMOTION:WARM] Hello there!") == "Hello there!"
    exc = get_speech_style("EXCITED")
    calm = get_speech_style("CALM")
    assert 0.5 <= exc.pace <= 2.0 and exc.pace > calm.pace
    assert -0.5 <= exc.pitch <= 0.5 and 0.01 <= exc.temperature <= 1.0


async def test_router_sarvam_first_then_gemini_fallback_and_circuit_breaker(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[str] = []
    sarvam_fail = False

    def handler(request: httpx.Request) -> httpx.Response:
        if "api.sarvam.ai/v2/chat/completions" in str(request.url):
            calls.append("sarvam")
            if sarvam_fail:
                return httpx.Response(503, json={"error": "down"})
            return httpx.Response(
                200,
                json={
                    "choices": [{"message": {"content": json.dumps({"ok": True, "src": "s"})}}],
                    "usage": {"prompt_tokens": 12, "completion_tokens": 8},
                },
            )
        if "generativelanguage.googleapis.com" in str(request.url):
            calls.append("gemini")
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {"content": {"parts": [{"text": json.dumps({"ok": True, "src": "g"})}]}}
                    ],
                    "usageMetadata": {"promptTokenCount": 10, "candidatesTokenCount": 6},
                },
            )
        return httpx.Response(404)

    orig_client = httpx.AsyncClient

    def mock_client(*args: Any, **kwargs: Any) -> httpx.AsyncClient:
        kwargs["transport"] = httpx.MockTransport(handler)
        return orig_client(*args, **kwargs)

    monkeypatch.setattr(httpx, "AsyncClient", mock_client)

    tel = ProviderTelemetryStore()
    tel.breaker._threshold = 2
    router = SarvamFirstProviderRouter(
        sarvam=SarvamChatProvider(api_key="test-sarvam-key", max_retries=0),
        gemini=GeminiStructuredAdapter(
            api_key="test-gemini-key", model="gemini-test", max_retries=0
        ),
        registry=build_capability_registry(gemini_model="gemini-test"),
        fallback_enabled=True,
        cache_ttl_seconds=60.0,
        telemetry=tel,
    )

    # 1. Sarvam succeeds -> Gemini MUST NOT be called!
    r1 = await router.generate_json(
        system_instruction="sys",
        user_content="u1",
        prompt_version="p1",
        schema_version="s1",
        capability=AiCapability.PRIYA_CONVERSATION,
    )
    assert r1.meta.provider == "sarvam"
    assert r1.meta.model == "sarvam-105b-conversations"
    assert calls == ["sarvam"]

    # 2. Identical request hits bounded TTL cache (zero extra credit spend!)
    r1_cached = await router.generate_json(
        system_instruction="sys",
        user_content="u1",
        prompt_version="p1",
        schema_version="s1",
        capability=AiCapability.PRIYA_CONVERSATION,
    )
    assert r1_cached.meta.provider == "sarvam"
    assert calls == ["sarvam"]

    # 3. Sarvam fails -> eligible operation falls back selectively to Gemini!
    sarvam_fail = True
    r2 = await router.generate_json(
        system_instruction="sys",
        user_content="u2",
        prompt_version="p1",
        schema_version="s1",
        capability=AiCapability.REQUIREMENT_EXTRACTION,
        use_cache=False,
    )
    assert r2.meta.provider == "gemini"
    assert calls == ["sarvam", "sarvam", "gemini"]

    # 4. Disallowed fallback refuses silent provider switch!
    with pytest.raises(DependencyUnavailableError):
        await router.generate_json(
            system_instruction="sys",
            user_content="u3",
            prompt_version="p1",
            schema_version="s1",
            allow_fallback_override=False,
            use_cache=False,
        )
    # After 2 failures, Sarvam circuit breaker is OPEN!
    assert tel.breaker.state("sarvam") == "OPEN"
    snap = tel.summary()
    assert snap["providers"]["sarvam"]["requests"] >= 2
    assert snap["providers"]["gemini"]["fallbacks_from_here"] == 1


async def test_router_unconfigured_fails_closed() -> None:
    router = SarvamFirstProviderRouter(
        sarvam=None, gemini=None, registry=build_capability_registry()
    )
    assert not router.is_configured
    with pytest.raises(IntegrationNotConfiguredError):
        await router.generate_json(
            system_instruction="s", user_content="u", prompt_version="p", schema_version="sc"
        )


async def test_sarvam_stt_tts_and_vision_wire_contracts(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[dict[str, Any]] = []
    audio_b64 = base64.b64encode(b"RIFF\x00\x00\x00\x00WAVEfmt ").decode("ascii")

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if url.endswith("/speech-to-text"):
            seen.append({"kind": "stt", "url": url})
            return httpx.Response(200, json={"transcript": "Naaku portal kavali with SSO login."})
        if url.endswith("/text-to-speech"):
            body = json.loads(request.content.decode("utf-8"))
            seen.append({"kind": "tts", "body": body})
            return httpx.Response(200, json={"request_id": "r1", "audios": [audio_b64]})
        if url.endswith("/doc-ai/v1/job/parse"):
            return httpx.Response(200, json={"job_id": "job-1"})
        if url.endswith("/doc-ai/v1/job/job-1/status"):
            return httpx.Response(200, json={"status": "COMPLETED"})
        if url.endswith("/doc-ai/v1/job/job-1/results"):
            return httpx.Response(200, json={"markdown": "# Table\n| A | B |", "pages": [{"p": 1}]})
        return httpx.Response(404)

    orig_client = httpx.AsyncClient

    def mock_client(*args: Any, **kwargs: Any) -> httpx.AsyncClient:
        kwargs["transport"] = httpx.MockTransport(handler)
        return orig_client(*args, **kwargs)

    monkeypatch.setattr(httpx, "AsyncClient", mock_client)

    voice = SarvamVoiceAdapter(api_key="test-key")
    valid_wav = b"RIFF" + (100).to_bytes(4, "little") + b"WAVEfmt " + b"\x00" * 92
    tx = await voice.transcribe(
        audio_bytes=valid_wav,
        mime_type="audio/wav",
        language_code="te-IN",
        mode="codemix",
        keyterms=["Precision", "SSO"],
    )
    assert "SSO login" in tx

    wav = await voice.synthesize(
        text="[EMOTION:EXCITED] All tests passed!",
        language_code="en-IN",
        emotion="EXCITED",
    )
    assert wav.startswith(b"RIFF")
    tts_body = next(s["body"] for s in seen if s["kind"] == "tts")
    assert tts_body["model"] == "bulbul:v4-flash"
    assert tts_body["speaker"] == "simran_en_customer"
    assert tts_body["language_code"] == "en-IN"
    assert "[EMOTION" not in tts_body["text"]
    assert tts_body["pace"] > 1.0

    vision = SarvamVisionDocumentAdapter(api_key="test-key", poll_interval_seconds=0.01)
    v_res = await vision.parse_document(
        content=b"%PDF-1.4", filename="scan.pdf", content_type="application/pdf"
    )
    assert v_res.extractor_provider == "sarvam_doc_ai"
    assert v_res.status == "NEEDS_REVIEW"
    assert "| A | B |" in v_res.extracted_text


async def test_intelligence_service_routes_explicit_capabilities_and_models(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Prove Priya explicitly uses sarvam-105b-conversations while reasoning ops use sarvam-105b."""
    from datetime import UTC, datetime
    from uuid import uuid4

    from app.domain.enums import (
        OffsetUnit,
        ProcessingJobState,
        ProjectLifecycleStatus,
        ProposalStatus,
        RequirementState,
        ReviewStatus,
    )
    from app.schemas.precision import (
        BriefResponse,
        DecisionResponse,
        EvidenceSpanResponse,
        ProjectBundleResponse,
        ProjectResponse,
        RequirementResponse,
        SourceRequestResponse,
    )
    from app.services.intelligence_service import IntelligenceEngineService

    models_seen: list[tuple[str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if "api.sarvam.ai/v2/chat/completions" not in str(request.url):
            return httpx.Response(404)
        body = json.loads(request.content.decode("utf-8"))
        model = str(body["model"])
        sys_txt = str(body["messages"][0]["content"])
        if "Priya" in sys_txt:
            models_seen.append(("priya_chat", model))
            out: dict[str, Any] = {"reply": "Grounded reply."}
        elif '"requirements"' in sys_txt or "'requirements'" in sys_txt:
            models_seen.append(("extract_requirements", model))
            out = {"requirements": []}
        elif '"gaps"' in sys_txt:
            models_seen.append(("detect_conflicts", model))
            out = {"gaps": []}
        elif '"questions"' in sys_txt or "'questions'" in sys_txt:
            models_seen.append(("generate_clarifications", model))
            out = {"questions": []}
        elif '"nodes"' in sys_txt or "'nodes'" in sys_txt:
            models_seen.append(("propose_architecture", model))
            out = {"nodes": []}
        elif "scope_impact" in sys_txt:
            models_seen.append(("analyze_decision_impact", model))
            out = {"scope_impact": "TBD"}
        else:
            models_seen.append(("generate_brief_sections", model))
            out = {"sections": {"executive_summary": "Summary."}}
        return httpx.Response(
            200,
            json={
                "choices": [{"message": {"content": json.dumps(out)}}],
                "usage": {"prompt_tokens": 5, "completion_tokens": 5},
            },
        )

    orig_client = httpx.AsyncClient

    def mock_client(*args: Any, **kwargs: Any) -> httpx.AsyncClient:
        kwargs["transport"] = httpx.MockTransport(handler)
        return orig_client(*args, **kwargs)

    monkeypatch.setattr(httpx, "AsyncClient", mock_client)

    tel = ProviderTelemetryStore()
    router = SarvamFirstProviderRouter(
        sarvam=SarvamChatProvider(api_key="test-sarvam-key", max_retries=0),
        gemini=None,
        registry=build_capability_registry(),
        telemetry=tel,
        cache_ttl_seconds=0.0,
    )
    svc = IntelligenceEngineService(router)

    now = datetime.now(tz=UTC)
    ws_id, pid, uid, sid, rid, did = (str(uuid4()) for _ in range(6))
    bundle = ProjectBundleResponse(
        project=ProjectResponse(
            id=pid,
            workspace_id=ws_id,
            owner_id=uid,
            name="P",
            description="D",
            lifecycle_status=ProjectLifecycleStatus.IN_PROGRESS,
            job_state=ProcessingJobState.NEEDS_REVIEW,
            settings_json={},
            current_blueprint_version_id=None,
            current_version_number=1,
            created_at=now,
            updated_at=now,
            archived_at=None,
        ),
        source_requests=[
            SourceRequestResponse(
                id=sid,
                workspace_id=ws_id,
                project_id=pid,
                version_number=1,
                original_text="Build portal.",
                content_sha256="a" * 64,
                source_kind="PASTED_TEXT",
                metadata_json={},
                created_by=uid,
                created_at=now,
            )
        ],
        source_files=[],
        requirements=[
            RequirementResponse(
                id=rid,
                workspace_id=ws_id,
                project_id=pid,
                external_key="REQ-1",
                title="Portal",
                description="Web portal.",
                state=RequirementState.CONFIRMED,
                review_status=ReviewStatus.APPROVED,
                manually_edited=False,
                rationale=None,
                why_it_matters=None,
                impact=None,
                clarification_note=None,
                suggested_question=None,
                approved_by_decision_id=None,
                version_number=1,
                evidence_spans=[
                    EvidenceSpanResponse(
                        id=str(uuid4()),
                        requirement_id=rid,
                        source_request_id=sid,
                        offset_unit=OffsetUnit.UNICODE_CODEPOINT,
                        start_offset=0,
                        end_offset=12,
                        quote_text="Build portal",
                        verification_status="VERIFIED",
                        created_at=now,
                    )
                ],
                created_at=now,
                updated_at=now,
            )
        ],
        gaps=[],
        clarifications=[],
        architecture_nodes=[],
        architecture_edges=[],
        visual_previews=[],
        decisions=[
            DecisionResponse(
                id=did,
                workspace_id=ws_id,
                project_id=pid,
                external_key="DEC-1",
                title="Auth",
                description="SSO",
                status=ProposalStatus.PROPOSED,
                options_json=["SSO"],
                rationale="",
                scope_impact="",
                timeline_impact="",
                cost_impact="",
                dependency_impact="",
                architecture_impact="",
                affected_entities_json={},
                actor_user_id=uid,
                actor_name="Owner",
                actor_role="OWNER",
                decided_at=now,
                created_at=now,
            )
        ],
        blueprint_versions=[],
        briefs=[
            BriefResponse(
                id=str(uuid4()),
                workspace_id=ws_id,
                project_id=pid,
                blueprint_version_id=None,
                title="Brief",
                version_number=1,
                status="DRAFT",
                read_only=False,
                sections=[],
                created_at=now,
                updated_at=now,
            )
        ],
        deliverables=[],
        exports=[],
        versions=[],
        activities=[],
    )

    await svc.extract_requirements(
        source_request_id=sid, source_text="Build portal.", existing_manual_keys=set()
    )
    await svc.detect_conflicts(bundle=bundle)
    await svc.generate_clarifications(bundle=bundle)
    await svc.propose_architecture(bundle=bundle)
    await svc.analyze_decision_impact(bundle=bundle, decision_id=did)
    await svc.generate_brief_sections(bundle=bundle)
    chat = await svc.priya_chat(bundle=bundle, message="What is confirmed?")

    assert chat.model == "sarvam-105b-conversations"
    assert dict(models_seen) == {
        "extract_requirements": "sarvam-105b",
        "detect_conflicts": "sarvam-105b",
        "generate_clarifications": "sarvam-105b",
        "propose_architecture": "sarvam-105b",
        "analyze_decision_impact": "sarvam-105b",
        "generate_brief_sections": "sarvam-105b",
        "priya_chat": "sarvam-105b-conversations",
    }


async def test_circuit_breaker_recovery_returns_traffic_to_sarvam(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Scenario D: OPEN -> HALF_OPEN after reset window -> CLOSED on Sarvam recovery."""
    import asyncio

    sarvam_up = False
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if "api.sarvam.ai/v2/chat/completions" in str(request.url):
            calls.append("sarvam")
            if not sarvam_up:
                return httpx.Response(503, json={"error": "outage"})
            return httpx.Response(
                200,
                json={"choices": [{"message": {"content": json.dumps({"ok": True})}}]},
            )
        if "generativelanguage.googleapis.com" in str(request.url):
            calls.append("gemini")
            return httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": json.dumps({"ok": True})}]}}]},
            )
        return httpx.Response(404)

    orig_client = httpx.AsyncClient

    def mock_client(*args: Any, **kwargs: Any) -> httpx.AsyncClient:
        kwargs["transport"] = httpx.MockTransport(handler)
        return orig_client(*args, **kwargs)

    monkeypatch.setattr(httpx, "AsyncClient", mock_client)

    tel = ProviderTelemetryStore()
    tel.breaker._threshold = 1
    tel.breaker._reset_seconds = 0.05
    router = SarvamFirstProviderRouter(
        sarvam=SarvamChatProvider(api_key="test-sarvam-key", max_retries=0),
        gemini=GeminiStructuredAdapter(
            api_key="test-gemini-key", model="gemini-test", max_retries=0
        ),
        registry=build_capability_registry(gemini_model="gemini-test"),
        telemetry=tel,
        cache_ttl_seconds=0.0,
    )

    r_fb = await router.generate_json(
        system_instruction="s",
        user_content="u1",
        prompt_version="p1",
        schema_version="s1",
        capability=AiCapability.PRIYA_CONVERSATION,
    )
    assert r_fb.meta.provider == "gemini"
    assert tel.breaker.state("sarvam") == "OPEN"

    # While OPEN, router skips Sarvam directly to Gemini (no wasted outage call).
    r_open = await router.generate_json(
        system_instruction="s",
        user_content="u2",
        prompt_version="p1",
        schema_version="s1",
        capability=AiCapability.PRIYA_CONVERSATION,
    )
    assert r_open.meta.provider == "gemini"
    assert calls == ["sarvam", "gemini", "gemini"]

    # After cooldown expires and Sarvam recovers -> traffic returns to Sarvam & breaker CLOSES!
    await asyncio.sleep(0.08)
    sarvam_up = True
    r_rec = await router.generate_json(
        system_instruction="s",
        user_content="u3",
        prompt_version="p1",
        schema_version="s1",
        capability=AiCapability.PRIYA_CONVERSATION,
    )
    assert r_rec.meta.provider == "sarvam"
    assert r_rec.meta.model == "sarvam-105b-conversations"
    assert tel.breaker.state("sarvam") == "CLOSED"
    assert calls == ["sarvam", "gemini", "gemini", "sarvam"]


async def test_sarvam_stt_normalization_and_error_mapping(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Prove auto->unknown, codec-stripped MIME, magic bytes, and accurate 4xx/5xx mapping."""
    assert normalize_stt_language("auto") == "unknown"
    assert normalize_stt_language("") == "unknown"
    assert normalize_stt_language("  ") == "unknown"
    assert normalize_stt_language("en-IN") == "en-IN"
    assert normalize_stt_language("te-IN") == "te-IN"
    assert normalize_stt_language("xx-YY") == "unknown"

    assert normalize_stt_mime("audio/webm;codecs=opus") == ("audio/webm", "webm")
    assert normalize_stt_mime("audio/ogg; codecs=opus") == ("audio/ogg", "ogg")
    assert normalize_stt_mime("application/octet-stream", b"RIFF\x24\x00\x00\x00WAVEfmt ") == (
        "audio/wav",
        "wav",
    )
    assert normalize_stt_mime("audio/wav", b"\x1a\x45\xdf\xa3" + b"\x00" * 20) == (
        "audio/webm",
        "webm",
    )
    assert normalize_stt_mime("audio/wav", b"OggS" + b"\x00" * 20) == ("audio/ogg", "ogg")

    voice = SarvamVoiceAdapter(api_key="test-key")
    with pytest.raises(ValidationAppError):
        await voice.transcribe(audio_bytes=b"short", mime_type="audio/wav")

    status_code = 200
    response_body: dict[str, Any] = {"transcript": "Hello CampusConnect"}
    captured_content: list[bytes] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if str(request.url).endswith("/speech-to-text"):
            captured_content.append(request.content)
            return httpx.Response(status_code, json=response_body)
        return httpx.Response(404)

    orig_client = httpx.AsyncClient

    def mock_client(*args: Any, **kwargs: Any) -> httpx.AsyncClient:
        kwargs["transport"] = httpx.MockTransport(handler)
        return orig_client(*args, **kwargs)

    monkeypatch.setattr(httpx, "AsyncClient", mock_client)

    sample_wav = b"RIFF" + (100).to_bytes(4, "little") + b"WAVEfmt " + b"\x00" * 92
    tx = await voice.transcribe(
        audio_bytes=sample_wav,
        mime_type="audio/webm;codecs=opus",
        language_code="auto",
        mode="codemix",
    )
    assert tx == "Hello CampusConnect"
    raw_multipart = captured_content[0].decode("latin1")
    assert 'name="language_code"\r\n\r\nunknown\r\n' in raw_multipart
    assert "Content-Type: audio/wav" in raw_multipart
    assert "codecs=opus" not in raw_multipart

    # Sarvam HTTP 400 -> ValidationAppError (422), NOT IntegrationNotConfiguredError (501)
    status_code = 400
    response_body = {"error": {"message": "Invalid audio encoding"}}
    with pytest.raises(ValidationAppError, match="HTTP 400"):
        await voice.transcribe(audio_bytes=sample_wav, mime_type="audio/wav")

    # Sarvam HTTP 503 -> DependencyUnavailableError (503)
    status_code = 503
    response_body = {"error": {"message": "Overloaded"}}
    with pytest.raises(DependencyUnavailableError, match="HTTP 503"):
        await voice.transcribe(audio_bytes=sample_wav, mime_type="audio/wav")

    # Empty transcript -> ValidationAppError (422)
    status_code = 200
    response_body = {"transcript": "   "}
    with pytest.raises(ValidationAppError, match="No clear speech"):
        await voice.transcribe(audio_bytes=sample_wav, mime_type="audio/wav")


def test_schema_quality_gate_rejects_placeholder_echoes() -> None:
    """Reject literal '...' echoes inside question items and top-level decision impacts."""
    from app.integrations.ai.provider_router import _check_schema_quality

    clar_schema = {
        "type": "object",
        "required": ["questions"],
        "properties": {
            "questions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["external_key", "question_text", "reason", "priority"],
                    "properties": {
                        "external_key": {"type": "string"},
                        "question_text": {"type": "string"},
                        "reason": {"type": "string"},
                        "priority": {"type": "string", "enum": ["HIGH", "MEDIUM", "LOW"]},
                    },
                },
            }
        },
    }
    bad_clar = {
        "questions": [
            {"external_key": "Q-1", "question_text": "...", "reason": "...", "priority": "HIGH"}
        ]
    }
    assert (
        _check_schema_quality(bad_clar, clar_schema) == "placeholder_echo:questions.question_text"
    )

    good_clar = {
        "questions": [
            {
                "external_key": "Q-1",
                "question_text": "Which notification channels are required for CampusConnect?",
                "reason": "Client did not finalize email, SMS, or push channels.",
                "priority": "HIGH",
            }
        ]
    }
    assert _check_schema_quality(good_clar, clar_schema) is None

    impact_schema = {
        "type": "object",
        "required": ["scope_impact", "timeline_impact"],
        "properties": {
            "scope_impact": {"type": "string"},
            "timeline_impact": {"type": "string"},
        },
    }
    assert _check_schema_quality(
        {"scope_impact": "...", "timeline_impact": "TBD later"}, impact_schema
    ) == ("placeholder_echo:scope_impact")
    assert _check_schema_quality(
        {"scope_impact": "", "timeline_impact": "Adds review phase"}, impact_schema
    ) == ("placeholder_echo:scope_impact")
    assert (
        _check_schema_quality(
            {"scope_impact": "Adds channel integration", "timeline_impact": "Needs scoping"},
            impact_schema,
        )
        is None
    )
