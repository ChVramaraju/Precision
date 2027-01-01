"""Regression tests for Final Customer Readiness Validation fixes."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any, cast

import pytest

from app.core.errors import ValidationAppError
from app.core.supabase_jwt import SupabaseIdentity
from app.domain.auth_policy import WorkspaceRole
from app.domain.enums import (
    ArchitectureKind,
    Priority,
    QuestionOrigin,
    QuestionStatus,
)
from app.schemas.precision import (
    ClarificationResponse,
    ClarificationUpdateRequest,
    DeliverableUpdateRequest,
)
from app.schemas.stage3 import AiProposedNodeCandidate
from app.services.intelligence_service import IntelligenceEngineService
from app.services.precision_service import PrecisionDomainService


def test_clarification_update_schema_supports_editing() -> None:
    req = ClarificationUpdateRequest(
        question_text="What resume file formats are accepted?",
        reason="Validation rules depend on accepted MIME types.",
        priority=Priority.HIGH,
        status=QuestionStatus.READY_TO_SEND,
    )
    assert req.question_text == "What resume file formats are accepted?"
    assert req.priority == Priority.HIGH


def test_deliverable_update_schema_supports_editing() -> None:
    req = DeliverableUpdateRequest(
        title="Internship Discovery Portal",
        description="Search, filter, and apply workflows for college students.",
        priority=Priority.HIGH,
    )
    assert req.title == "Internship Discovery Portal"
    assert req.priority == Priority.HIGH


def test_architecture_candidate_normalization_accepts_lowercase_kind() -> None:
    raw = {
        "external_key": "NODE-1",
        "kind": "portal",
        "name": "Student Portal",
        "summary": "Internship search and application tracker.",
        "technical_rationale": "Dedicated portal separates student UX from admin workflows.",
        "related_requirement_ids": [],
        "extra_model_field": "ignored",
    }
    clean = {k: v for k, v in raw.items() if k in AiProposedNodeCandidate.model_fields}
    clean["kind"] = str(clean["kind"]).strip().upper()
    cand = AiProposedNodeCandidate.model_validate(clean)
    assert cand.kind == ArchitectureKind.PORTAL
    assert cand.name == "Student Portal"


@pytest.mark.asyncio
async def test_unanswered_clarification_cannot_be_resolved_in_service() -> None:
    """Service must reject RESOLVED/ANSWERED status when client_answer is empty."""
    q_id = "11111111-1111-4111-8111-111111111111"
    p_id = "22222222-2222-4222-8222-222222222222"
    w_id = "33333333-3333-4333-8333-333333333333"
    now = datetime.now(tz=UTC)

    class _FakeRepo:
        is_backed = True

        async def resolve_project_access(
            self, *, user_id: str, project_id: str
        ) -> tuple[str, WorkspaceRole]:
            return (w_id, WorkspaceRole.OWNER)

        async def list_clarifications(
            self, *, user_id: str, workspace_id: str, project_id: str
        ) -> list[ClarificationResponse]:
            return [
                ClarificationResponse(
                    id=q_id,
                    workspace_id=w_id,
                    project_id=p_id,
                    external_key="Q-01",
                    question_text="What file types are allowed?",
                    reason="Upload validation",
                    priority=Priority.HIGH,
                    suggested_options_json=[],
                    status=QuestionStatus.DRAFT,
                    origin=QuestionOrigin.USER_CUSTOM,
                    client_answer="",
                    created_at=now,
                    updated_at=now,
                )
            ]

    svc = PrecisionDomainService.__new__(PrecisionDomainService)
    svc._repo = cast(Any, _FakeRepo())
    user = SupabaseIdentity(
        user_id="44444444-4444-4444-8444-444444444444",
        email="qa@precision.test",
        email_verified=True,
        provider="email",
        aal="aal1",
        session_id="sess-qa-1",
        role="authenticated",
        issued_at=now,
        expires_at=now + timedelta(hours=1),
    )
    with pytest.raises(ValidationAppError, match="unanswered"):
        await svc.update_clarification(
            user,
            p_id,
            q_id,
            ClarificationUpdateRequest(status=QuestionStatus.RESOLVED, answer_actor="QA Tester"),
        )


def test_intelligence_service_exists() -> None:
    assert IntelligenceEngineService is not None


def test_schema_quality_gate_rejects_placeholders_and_missing_keys() -> None:
    from app.integrations.ai.provider_router import _check_schema_quality

    schema = {
        "type": "object",
        "required": ["gaps"],
        "properties": {
            "gaps": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["external_key", "kind", "title"],
                    "properties": {
                        "external_key": {"type": "string"},
                        "kind": {"type": "string", "enum": ["GAP", "CONFLICT"]},
                        "title": {"type": "string"},
                    },
                },
            }
        },
    }
    assert _check_schema_quality({}, schema) == "missing_key:gaps"
    assert (
        _check_schema_quality(
            {"gaps": [{"external_key": "GAP-1", "kind": "GAP", "title": "..."}]}, schema
        )
        == "placeholder_echo:gaps.title"
    )
    assert (
        _check_schema_quality(
            {"gaps": [{"external_key": "GAP-1", "kind": "BOGUS", "title": "Real gap"}]}, schema
        )
        == "invalid_enum:gaps.kind"
    )
    assert (
        _check_schema_quality(
            {"gaps": [{"external_key": "GAP-1", "kind": "GAP", "title": "Missing SLA"}]}, schema
        )
        is None
    )
