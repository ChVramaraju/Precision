"""Unit and handler tests for Precision core ORM metadata, service guards, and DB error mapping."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.exc import DataError, IntegrityError, OperationalError

from app.core.config import Settings
from app.core.dependencies import get_current_user, get_precision_service_dep
from app.core.errors import AuthorizationError, IntegrationNotConfiguredError, ValidationAppError
from app.core.supabase_jwt import SupabaseIdentity
from app.db.models import Base
from app.domain.enums import DeliverableApprovalState, OffsetUnit, RequirementState
from app.domain.invariants import validate_visual_spec_v1
from app.main import create_app
from app.schemas.precision import (
    DeliverableCreateRequest,
    DeliverableUpdateRequest,
    EvidenceSpanCreateRequest,
    ProjectBundleResponse,
    RequirementCreateRequest,
    SourceFileCreateRequest,
    VisualPreviewCreateRequest,
)
from app.services.precision_service import PrecisionDomainService


def _identity() -> SupabaseIdentity:
    now = datetime.now(tz=UTC)
    return SupabaseIdentity(
        user_id=str(uuid.uuid4()),
        email="owner@precision.test",
        email_verified=True,
        provider="google",
        aal="aal1",
        session_id=str(uuid.uuid4()),
        role="authenticated",
        issued_at=now,
        expires_at=now,
    )


def test_sqlalchemy_metadata_contains_all_32_precision_tables() -> None:
    expected = {
        "user_profiles",
        "user_preferences",
        "workspaces",
        "workspace_memberships",
        "authentication_audit_events",
        "workspace_invitations",
        "projects",
        "source_requests",
        "source_files",
        "source_file_extractions",
        "analysis_runs",
        "requirements",
        "evidence_spans",
        "requirement_gaps",
        "requirement_dependencies",
        "clarification_questions",
        "architecture_nodes",
        "architecture_edges",
        "visual_preview_specs",
        "decisions",
        "blueprint_versions",
        "blueprint_links",
        "briefs",
        "brief_sections",
        "deliverables",
        "export_artifacts",
        "entity_versions",
        "activity_events",
        "privacy_requests",
        "project_comments",
        "assistant_conversations",
        "assistant_messages",
    }
    assert expected.issubset(set(Base.metadata.tables.keys()))
    assert len(Base.metadata.tables) == 32


async def test_service_fails_closed_when_database_unconfigured() -> None:
    svc = PrecisionDomainService(None)
    user = _identity()
    pid = str(uuid.uuid4())
    with pytest.raises(IntegrationNotConfiguredError):
        await svc.list_workspaces(user)
    with pytest.raises(IntegrationNotConfiguredError):
        await svc.get_project_bundle(user, pid)
    with pytest.raises(IntegrationNotConfiguredError):
        await svc.delete_project(user, pid)
    with pytest.raises(IntegrationNotConfiguredError):
        await svc.compare_versions(user, pid, left_id=pid, right_id=pid)


async def test_service_rejects_unsafe_storage_keys_and_invalid_uuids() -> None:
    svc = PrecisionDomainService(None)
    user = _identity()
    bad_file = SourceFileCreateRequest(
        original_filename="spec.pdf",
        content_type="application/pdf",
        byte_size=123,
        sha256_hash="a" * 64,
        storage_provider="SUPABASE_STORAGE",
        storage_object_key="../etc/passwd",
    )
    with pytest.raises(ValidationAppError):
        await svc.create_source_file(user, str(uuid.uuid4()), bad_file)

    bad_win = bad_file.model_copy(update={"storage_object_key": "C:\\Users\\secret.pdf"})
    with pytest.raises(ValidationAppError):
        await svc.create_source_file(user, str(uuid.uuid4()), bad_win)

    bad_preview = VisualPreviewCreateRequest(
        title="Unsafe",
        route_path="/unsafe",
        spec_json={"schema_version": "visual-spec-v1", "id": "p", "title": "x", "route": "/"},
    )
    with pytest.raises(ValidationAppError):
        await svc.create_visual_preview(user, str(uuid.uuid4()), bad_preview)

    with pytest.raises(ValidationAppError):
        await svc.create_deliverable(
            user,
            str(uuid.uuid4()),
            DeliverableCreateRequest(
                external_key="DEL-1",
                title="Unapproved Deliverable",
                approval_state=DeliverableApprovalState.APPROVED,
                approved_by_decision_id=None,
            ),
        )


async def test_api_maps_sqlalchemy_errors_without_leaking_sql_or_dsn() -> None:
    settings = Settings(app_env="test", _env_file=None)  # type: ignore[call-arg]
    app = create_app(settings)
    user = _identity()

    class FailingService:
        async def list_workspaces(self, _user: SupabaseIdentity) -> list[object]:
            raise IntegrityError(
                "INSERT INTO secret_table VALUES ('leaked')",
                {"pw": "super-secret"},
                Exception("duplicate key leaked"),
            )

        async def create_workspace(self, _user: SupabaseIdentity, _payload: object) -> list[object]:
            raise DataError("SELECT 'secret'", {}, Exception("bad uuid"))

        async def get_workspace(self, _user: SupabaseIdentity, _wid: str) -> list[object]:
            raise OperationalError("postgresql://user:secret@host/db", {}, Exception("down"))

        async def update_workspace(
            self, _user: SupabaseIdentity, _wid: str, _p: object
        ) -> list[object]:
            raise AuthorizationError("Cross-tenant denied.")

    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_precision_service_dep] = lambda: FailingService()

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        r409 = await ac.get("/api/v1/workspaces")
        assert r409.status_code == 409
        assert "leaked" not in r409.text
        assert "super-secret" not in r409.text

        r422 = await ac.post("/api/v1/workspaces", json={"name": "Acme", "slug": "acme"})
        assert r422.status_code == 422
        assert "secret" not in r422.text

        r503 = await ac.get(f"/api/v1/workspaces/{uuid.uuid4()}")
        assert r503.status_code == 503
        assert "postgresql://" not in r503.text
        assert "secret" not in r503.text


def test_requirement_create_dto_and_evidence_schema() -> None:
    req = RequirementCreateRequest(
        external_key="REQ-1",
        title="Attendance export",
        state=RequirementState.CONFIRMED,
        evidence=EvidenceSpanCreateRequest(
            source_request_id=str(uuid.uuid4()),
            offset_unit=OffsetUnit.UNICODE_CODEPOINT,
            start_offset=0,
            end_offset=10,
            quote_text="Attendance",
        ),
    )
    assert req.state == RequirementState.CONFIRMED


async def test_update_deliverable_requires_decision_id_for_approval() -> None:
    svc = PrecisionDomainService(None)
    user = _identity()
    pid = str(uuid.uuid4())
    did = str(uuid.uuid4())

    with pytest.raises(ValidationAppError, match="approved_by_decision_id"):
        await svc.update_deliverable(
            user,
            pid,
            did,
            DeliverableUpdateRequest(approval_state=DeliverableApprovalState.APPROVED),
        )

    # With a valid UUID decision ID, validation passes and hits the DB-unconfigured boundary.
    with pytest.raises(IntegrationNotConfiguredError):
        await svc.update_deliverable(
            user,
            pid,
            did,
            DeliverableUpdateRequest(
                approval_state=DeliverableApprovalState.APPROVED,
                approved_by_decision_id=str(uuid.uuid4()),
            ),
        )


def test_visual_spec_v1_rejects_body_props_and_forbidden_keys_accepts_all_24_types() -> None:
    bad_spec = {
        "id": "bad-alert-card",
        "schema_version": "visual-spec-v1",
        "title": "Bad Props",
        "route": "/bad",
        "root": {
            "id": "root",
            "type": "page",
            "children": [
                {"id": "a1", "type": "alert", "props": {"title": "Hi", "body": "Legacy"}},
                {"id": "c1", "type": "card", "props": {"title": "Hi", "body": "Legacy"}},
                {"id": "b1", "type": "button", "props": {"label": "Run", "onclick": "alert(1)"}},
                {"id": "b2", "type": "button", "props": {"label": "Bad", "href": "javascript:x"}},
            ],
        },
    }
    bad_res = validate_visual_spec_v1(bad_spec)
    assert not bad_res.valid
    joined = " | ".join(bad_res.errors)
    assert "body" in joined
    assert "onclick" in joined
    assert "href" in joined

    all_nested_types = [
        ("section", {"title": "Sec", "subtitle": "Sub", "tone": "subtle"}),
        ("header", {"title": "Hdr", "subtitle": "Sub", "align": "left"}),
        ("footer", {"text": "Footer", "align": "center"}),
        ("nav", {"items": ["Overview", "Reports"], "orientation": "horizontal"}),
        ("grid", {"columns": 2, "gap": "md"}),
        ("stack", {"direction": "vertical", "gap": "sm", "align": "start"}),
        ("card", {"title": "Card", "subtitle": "Sub", "emphasis": "default"}),
        ("heading", {"text": "Heading", "level": 2}),
        ("text", {"text": "Body text", "tone": "default", "muted": False}),
        ("badge", {"text": "CONFIRMED", "status": "CONFIRMED", "variant": "soft"}),
        ("button", {"label": "Open", "variant": "primary", "disabled": False, "href": "/next"}),
        ("input", {"label": "Email", "placeholder": "a@b.com", "input_type": "email"}),
        ("textarea", {"label": "Notes", "placeholder": "Type...", "rows": 3}),
        ("select", {"label": "Role", "options": ["Student", "Faculty"]}),
        ("checkbox", {"label": "Accepted", "checked": True}),
        ("table", {"columns": ["A", "B"], "rows": ["1|2"], "caption": "Sample"}),
        ("list", {"items": ["One", "Two"], "ordered": False}),
        ("list-item", {"text": "Item", "meta": "Meta"}),
        ("tabs", {"items": ["Tab 1", "Tab 2"], "active_index": 0}),
        ("stat", {"label": "Count", "value": "12", "delta": "+2"}),
        ("divider", {"label": "Or", "orientation": "horizontal"}),
        ("alert", {"title": "Note", "message": "Details", "tone": "warning"}),
        ("avatar", {"name": "Priya", "initials": "PR", "size": "md"}),
    ]
    good_spec = {
        "id": "all-24-types",
        "schema_version": "visual-spec-v1",
        "title": "All 24 Types",
        "route": "/all",
        "root": {
            "id": "page-root",
            "type": "page",
            "props": {"description": "Complete registry", "layout": "single"},
            "children": [
                {"id": f"n-{idx}", "type": t, "props": p}
                for idx, (t, p) in enumerate(all_nested_types)
            ],
        },
    }
    good_res = validate_visual_spec_v1(good_spec)
    assert good_res.valid, f"Expected valid spec, got errors: {good_res.errors}"
    assert good_res.node_count == 24


def test_project_bundle_schema_defaults_architecture_edges_backward_compatibly() -> None:
    assert "architecture_edges" in ProjectBundleResponse.model_fields
    assert ProjectBundleResponse.model_fields["architecture_edges"].default_factory is not None
