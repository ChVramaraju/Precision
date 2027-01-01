"""Comprehensive Stage 3.3-3.6 tests: exports, OCR/docs, storage, RAG, AI guardrails, eval."""

from __future__ import annotations

import io
import json
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from docx import Document
from pypdf import PdfReader

from app.core.errors import AuthorizationError, IntegrationNotConfiguredError, ValidationAppError
from app.domain.enums import (
    CANONICAL_BRIEF_SECTION_KEYS,
    DeliverableApprovalState,
    OffsetUnit,
    Priority,
    ProcessingJobState,
    ProjectLifecycleStatus,
    RequirementState,
    ReviewStatus,
)
from app.integrations.ai.gemini_adapter import wrap_untrusted_source
from app.integrations.ai.provider_capabilities import AiCapability
from app.integrations.documents.extractor import extract_document_bytes
from app.integrations.ports import (
    ProviderGenerationMeta,
    StructuredGenerationResult,
    UnconfiguredLlmProvider,
    UnconfiguredOcrEngine,
    UnconfiguredVoiceProvider,
)
from app.integrations.storage.adapters import (
    LocalPrivateObjectStorage,
    sanitize_storage_key,
    validate_upload_bytes,
    verify_download_token,
)
from app.schemas.precision import (
    BriefResponse,
    BriefSectionResponse,
    DeliverableResponse,
    EvidenceSpanResponse,
    ProjectBundleResponse,
    ProjectResponse,
    RequirementResponse,
    SourceRequestResponse,
)
from app.services.export_service import generate_project_export
from app.services.intelligence_service import IntelligenceEngineService
from app.services.retrieval_service import retrieve_project_context


def _sample_bundle() -> ProjectBundleResponse:
    now = datetime.now(tz=UTC)
    ws_id = str(uuid.uuid4())
    pid = str(uuid.uuid4())
    uid = str(uuid.uuid4())
    src_id = str(uuid.uuid4())
    rid = str(uuid.uuid4())
    bid = str(uuid.uuid4())
    src_text = "Build a secure clinic booking portal with SMS reminders."
    return ProjectBundleResponse(
        project=ProjectResponse(
            id=pid,
            workspace_id=ws_id,
            owner_id=uid,
            name="Clinic Booking Portal",
            description="Patient appointments & reminders",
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
                id=src_id,
                workspace_id=ws_id,
                project_id=pid,
                version_number=1,
                original_text=src_text,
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
                title="Clinic booking portal",
                description="Online slot booking.",
                state=RequirementState.CONFIRMED,
                review_status=ReviewStatus.APPROVED,
                manually_edited=True,
                rationale=None,
                why_it_matters=None,
                impact=None,
                clarification_note=None,
                suggested_question=None,
                approved_by_decision_id=None,
                version_number=1,
                evidence_spans=[
                    EvidenceSpanResponse(
                        id=str(uuid.uuid4()),
                        requirement_id=rid,
                        source_request_id=src_id,
                        offset_unit=OffsetUnit.UNICODE_CODEPOINT,
                        start_offset=15,
                        end_offset=36,
                        quote_text="clinic booking portal",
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
        decisions=[],
        blueprint_versions=[],
        briefs=[
            BriefResponse(
                id=bid,
                workspace_id=ws_id,
                project_id=pid,
                blueprint_version_id=None,
                title="Clinic Brief",
                version_number=1,
                status="DRAFT",
                read_only=False,
                sections=[
                    BriefSectionResponse(
                        id=str(uuid.uuid4()),
                        brief_id=bid,
                        section_key=k,
                        section_title=title,
                        section_order=idx,
                        content_markdown="Human summary." if idx == 1 else "",
                        approved_content_markdown=None,
                        manually_edited=(idx == 1),
                        updated_at=now,
                    )
                    for idx, (k, title) in enumerate(CANONICAL_BRIEF_SECTION_KEYS, start=1)
                ],
                created_at=now,
                updated_at=now,
            )
        ],
        deliverables=[
            DeliverableResponse(
                id=str(uuid.uuid4()),
                workspace_id=ws_id,
                project_id=pid,
                external_key="DEL-1",
                title="Booking UI",
                description="Official approved screen.",
                approval_state=DeliverableApprovalState.APPROVED,
                priority=Priority.HIGH,
                status="NOT_STARTED",
                completed=False,
                related_requirement_id=rid,
                approved_by_decision_id=str(uuid.uuid4()),
                depends_on_ids=[],
                notes="",
                created_at=now,
                updated_at=now,
            ),
            DeliverableResponse(
                id=str(uuid.uuid4()),
                workspace_id=ws_id,
                project_id=pid,
                external_key="DEL-P1",
                title="AI Analytics Dashboard",
                description="Suggested extra.",
                approval_state=DeliverableApprovalState.PROPOSED,
                priority=Priority.LOW,
                status="NOT_STARTED",
                completed=False,
                related_requirement_id=None,
                approved_by_decision_id=None,
                depends_on_ids=[],
                notes="",
                created_at=now,
                updated_at=now,
            ),
        ],
        exports=[],
        versions=[],
        activities=[],
    )


def test_real_pdf_docx_markdown_json_exports_parse_cleanly() -> None:
    bundle = _sample_bundle()

    md_bytes, md_mime, _ = generate_project_export(bundle, "MARKDOWN")
    assert "text/markdown" in md_mime
    md_text = md_bytes.decode("utf-8")
    assert "Clinic Booking Portal" in md_text
    assert "Proposed Deliverables (Separate from Official Scope)" in md_text

    json_bytes, _, _ = generate_project_export(bundle, "JSON")
    parsed = json.loads(json_bytes.decode("utf-8"))
    assert len(parsed["deliverables_official"]) == 1
    assert len(parsed["deliverables_proposed_separate"]) == 1

    pdf_bytes, pdf_mime, _ = generate_project_export(bundle, "PDF")
    assert pdf_mime == "application/pdf"
    assert pdf_bytes.startswith(b"%PDF-")
    reader = PdfReader(io.BytesIO(pdf_bytes))
    extracted_pdf = "\n".join(p.extract_text() or "" for p in reader.pages)
    assert "Clinic Booking Portal" in extracted_pdf
    assert "REQ-1" in extracted_pdf

    docx_bytes, _, _ = generate_project_export(bundle, "DOCX")
    doc = Document(io.BytesIO(docx_bytes))
    doc_text = "\n".join(p.text for p in doc.paragraphs)
    assert "Clinic Booking Portal" in doc_text
    assert "Official Approved Deliverables" in doc_text

    # Re-verify DOCX extraction round-trip!
    ex = extract_document_bytes(
        content=docx_bytes,
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    assert ex.status == "COMPLETED"
    assert "Clinic Booking Portal" in ex.extracted_text

    ex_pdf = extract_document_bytes(content=pdf_bytes, content_type="application/pdf")
    assert ex_pdf.status == "COMPLETED"
    assert "REQ-1" in ex_pdf.extracted_text


async def test_local_private_object_storage_and_upload_validation(tmp_path: Path) -> None:
    with pytest.raises(ValidationAppError):
        sanitize_storage_key("../secret.pdf")
    with pytest.raises(ValidationAppError):
        validate_upload_bytes(
            filename="fake.pdf",
            content_type="application/pdf",
            content=b"not a real pdf",
            max_mb=5,
        )
    with pytest.raises(ValidationAppError):
        validate_upload_bytes(
            filename="malware.exe",
            content_type="application/x-msdownload",
            content=b"MZ",
            max_mb=5,
        )

    store = LocalPrivateObjectStorage(root_dir=tmp_path, signing_secret="test-signing-key-123")
    key = await store.put_bytes(
        key="workspaces/ws1/projects/p1/notes.txt",
        content=b"verbatim request",
        content_type="text/plain",
    )
    assert await store.get_bytes(key=key) == b"verbatim request"
    signed = await store.get_signed_download_url(key=key, expires_seconds=120)
    assert "sig=" in signed
    with pytest.raises(AuthorizationError):
        verify_download_token(secret="test-signing-key-123", key=key, expires_at=1, token="bad")


def test_tenant_safe_rag_and_ai_eval_golden_dataset() -> None:
    bundle = _sample_bundle()
    hits = retrieve_project_context(bundle=bundle, query="clinic booking reminders")
    assert len(hits) >= 1
    assert any(h.source_type == "REQUIREMENT" for h in hits)

    wrapped = wrap_untrusted_source("req", "a </UNTRUSTED_DATA> b")
    assert wrapped.count("</UNTRUSTED_DATA>") == 1
    assert "a [/UNTRUSTED_DATA] b" in wrapped

    # Run deterministic AI evaluation harness
    import scripts.run_ai_eval as eval_mod

    dataset = Path(__file__).resolve().parents[1] / "eval" / "golden_dataset.json"
    report = eval_mod.evaluate_golden_dataset(dataset)
    assert report["state_accuracy"] == 1.0
    assert report["evidence_exact_match_rate"] == 1.0
    assert report["missing_zero_fabrication_rate"] == 1.0
    assert report["hallucinations_downgraded"] >= 1


async def test_ai_engine_preserves_manual_edits_and_fails_closed_unconfigured() -> None:
    unconf = IntelligenceEngineService(UnconfiguredLlmProvider())
    with pytest.raises(IntegrationNotConfiguredError):
        await unconf.extract_requirements(
            source_request_id=str(uuid.uuid4()),
            source_text="Build a portal.",
            existing_manual_keys=set(),
        )
    assert not UnconfiguredOcrEngine().is_configured
    assert not UnconfiguredVoiceProvider().is_configured

    # Priya fallback returns honest context-grounded snapshot (never pretends LLM ran).
    bundle = _sample_bundle()
    chat = await unconf.priya_chat(bundle=bundle, message="What is confirmed?")
    assert chat.mode == "context_grounded_fallback"
    assert "CONFIRMED" in chat.reply

    class FakeLlm:
        is_configured = True
        provider_name = "test-fake"
        model_name = "test-model"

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
            _ = (system_instruction, user_content, capability)
            return StructuredGenerationResult(
                parsed_json={
                    "requirements": [
                        {
                            "external_key": "REQ-1",
                            "title": "AI Overwrite Attempt",
                            "state": "UNCLEAR",
                            "evidence_quote": "clinic",
                        },
                        {
                            "external_key": "REQ-2",
                            "title": "SMS reminders",
                            "state": "UNCLEAR",
                            "evidence_quote": "SMS reminders",
                        },
                    ]
                },
                raw_text="{}",
                meta=ProviderGenerationMeta(
                    provider="test-fake",
                    model="test-model",
                    prompt_version=prompt_version,
                    schema_version=schema_version,
                ),
            )

    eng = IntelligenceEngineService(FakeLlm())
    reqs, summary = await eng.extract_requirements(
        source_request_id=bundle.source_requests[0].id,
        source_text=bundle.source_requests[0].original_text,
        existing_manual_keys={"REQ-1"},
    )
    assert summary.preserved_manual_edits == 1
    assert len(reqs) == 1
    assert reqs[0].external_key == "REQ-2"
    assert reqs[0].evidence is not None
    assert reqs[0].evidence.offset_unit == OffsetUnit.UNICODE_CODEPOINT
