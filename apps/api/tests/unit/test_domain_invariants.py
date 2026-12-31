"""Unit tests enforcing all Precision domain invariants."""

from __future__ import annotations

from typing import Any

from app.domain.enums import (
    ALLOWED_VISUAL_TYPES,
    DeliverableApprovalState,
    OffsetUnit,
    ProposalStatus,
    QuestionOrigin,
    QuestionStatus,
    RequirementState,
)
from app.domain.invariants import (
    VISUAL_SPEC_MAX_NODES,
    VISUAL_SPEC_MAX_PAYLOAD_BYTES,
    RequirementDraftSnapshot,
    VersionRecordSnapshot,
    merge_reanalysis_preserving_manual_edits,
    validate_deliverable_separation,
    validate_no_fabricated_client_answer,
    validate_proposal_scope_separation,
    validate_requirement_invariant,
    validate_version_history_operation,
    validate_visual_spec_v1,
    verify_evidence_span,
    verify_original_request_preserved,
)


def test_exactly_three_requirement_states() -> None:
    assert {state.value for state in RequirementState} == {"CONFIRMED", "UNCLEAR", "MISSING"}


def test_original_request_preservation_is_exact() -> None:
    original = "Students can check attendance and marks."
    assert verify_original_request_preserved(original, original) is True
    assert verify_original_request_preserved(original, original + " Please add fees.") is False


def test_evidence_span_uses_unicode_codepoint_offsets() -> None:
    # Emoji occupies 2 UTF-16 code units in JS but 1 Unicode code point in Python/canonical spec.
    source = "🎓 Students check attendance; సంతోష్ can update marks."
    quote = "Students check attendance"
    start = source.index(quote)
    end = start + len(quote)

    assert verify_evidence_span(
        source_text=source,
        start=start,
        end=end,
        quote=quote,
        offset_unit=OffsetUnit.UNICODE_CODEPOINT,
    ).valid
    assert not verify_evidence_span(
        source_text=source,
        start=start + 1,  # simulated UTF-16 drift error
        end=end + 1,
        quote=quote,
    ).valid


def test_requirement_evidence_and_authorized_decision_rules() -> None:
    source = "Students can view attendance."
    confirmed_with_evidence = RequirementDraftSnapshot(
        id="req-1",
        title="Attendance view",
        description="Students view attendance.",
        state=RequirementState.CONFIRMED,
        evidence_quote="view attendance",
        evidence_start=source.index("view attendance"),
        evidence_end=source.index("view attendance") + len("view attendance"),
        offset_unit=OffsetUnit.UNICODE_CODEPOINT,
        manually_edited=False,
    )
    assert (
        validate_requirement_invariant(source_text=source, requirement=confirmed_with_evidence)
        == []
    )

    confirmed_without_backing = RequirementDraftSnapshot(
        id="req-2",
        title="Payments",
        description="Online fees.",
        state=RequirementState.CONFIRMED,
        evidence_quote=None,
        evidence_start=None,
        evidence_end=None,
        offset_unit=None,
        manually_edited=False,
    )
    assert validate_requirement_invariant(source_text=source, requirement=confirmed_without_backing)

    confirmed_with_decision = RequirementDraftSnapshot(
        id="req-2",
        title="Payments",
        description="Approved via client decision.",
        state=RequirementState.CONFIRMED,
        evidence_quote=None,
        evidence_start=None,
        evidence_end=None,
        offset_unit=None,
        manually_edited=False,
        approved_by_decision_id="dec-1",
    )
    assert (
        validate_requirement_invariant(
            source_text=source,
            requirement=confirmed_with_decision,
            authorized_decision_ids=frozenset({"dec-1"}),
        )
        == []
    )

    missing_with_fake_evidence = RequirementDraftSnapshot(
        id="req-3",
        title="Auth",
        description="Login method unspecified.",
        state=RequirementState.MISSING,
        evidence_quote="view attendance",
        evidence_start=13,
        evidence_end=28,
        offset_unit=OffsetUnit.UNICODE_CODEPOINT,
        manually_edited=False,
    )
    assert validate_requirement_invariant(
        source_text=source, requirement=missing_with_fake_evidence
    )


def test_proposal_deliverable_answer_and_history_invariants() -> None:
    assert validate_proposal_scope_separation(
        proposal_status=ProposalStatus.PROPOSED,
        promote_to_confirmed_scope=True,
        decision_actor="owner",
        decision_role="client",
        decision_recorded_at="2026-12-31T14:00:00Z",
    )
    assert (
        validate_proposal_scope_separation(
            proposal_status=ProposalStatus.ACCEPTED,
            promote_to_confirmed_scope=True,
            decision_actor="owner",
            decision_role="client",
            decision_recorded_at="2026-12-31T14:00:00Z",
        )
        == []
    )
    assert validate_deliverable_separation(
        approval_state=DeliverableApprovalState.PROPOSED,
        in_official_checklist=True,
    )
    assert validate_no_fabricated_client_answer(
        origin=QuestionOrigin.AI_GENERATED,
        status=QuestionStatus.ANSWERED,
        client_answer="Use SSO",
        answer_actor=None,
    )

    versions = [VersionRecordSnapshot(id="v1", version_number=1, read_only=True)]
    assert validate_version_history_operation(
        existing_versions=versions, operation="UPDATE", target_version_id="v1"
    )
    assert (
        validate_version_history_operation(
            existing_versions=versions, operation="RESTORE", target_version_id="v1"
        )
        == []
    )


def test_manual_edits_survive_reanalysis() -> None:
    manual = RequirementDraftSnapshot(
        id="req-1",
        title="Manual Title",
        description="Human refined",
        state=RequirementState.CONFIRMED,
        evidence_quote="attendance",
        evidence_start=0,
        evidence_end=10,
        offset_unit=OffsetUnit.UNICODE_CODEPOINT,
        manually_edited=True,
    )
    overwritten_attempt = RequirementDraftSnapshot(
        id="req-1",
        title="AI Overwrite",
        description="Model guess",
        state=RequirementState.UNCLEAR,
        evidence_quote="attendance",
        evidence_start=0,
        evidence_end=10,
        offset_unit=OffsetUnit.UNICODE_CODEPOINT,
        manually_edited=False,
    )
    new_item = RequirementDraftSnapshot(
        id="req-2",
        title="New Req",
        description="Fresh item",
        state=RequirementState.MISSING,
        evidence_quote=None,
        evidence_start=None,
        evidence_end=None,
        offset_unit=None,
        manually_edited=False,
    )
    merged = merge_reanalysis_preserving_manual_edits(
        existing=[manual], incoming=[overwritten_attempt, new_item]
    )
    assert merged[0].title == "Manual Title"
    assert merged[1].id == "req-2"


def test_visual_spec_v1_two_pass_and_security_rules() -> None:
    assert len(ALLOWED_VISUAL_TYPES) == 24
    valid_spec: dict[str, Any] = {
        "id": "p1",
        "schema_version": "visual-spec-v1",
        "title": "Dashboard",
        "route": "/dashboard",
        "root": {
            "id": "root",
            "type": "page",
            "children": [
                {
                    "id": "forward-btn",
                    "type": "button",
                    "props": {"label": "Go", "href": "/details"},
                    "target_node_id": "target-card",
                },
                {
                    "id": "target-card",
                    "type": "card",
                    "props": {"title": "Details"},
                },
            ],
        },
    }
    res = validate_visual_spec_v1(valid_spec)
    assert res.valid is True
    assert res.node_count == 3

    nested_page = {
        **valid_spec,
        "root": {
            "id": "root",
            "type": "page",
            "children": [{"id": "bad", "type": "page"}],
        },
    }
    assert not validate_visual_spec_v1(nested_page).valid

    bad_ref = {
        **valid_spec,
        "root": {
            "id": "root",
            "type": "page",
            "children": [{"id": "b1", "type": "button", "target_node_id": "missing"}],
        },
    }
    assert any("missing target_node_id" in err for err in validate_visual_spec_v1(bad_ref).errors)

    xss_prop = {
        **valid_spec,
        "root": {
            "id": "root",
            "type": "page",
            "children": [
                {
                    "id": "b1",
                    "type": "button",
                    "props": {"href": "javascript:alert(1)", "onclick": "evil()"},
                }
            ],
        },
    }
    xss_res = validate_visual_spec_v1(xss_prop)
    assert not xss_res.valid
    assert len(xss_res.errors) >= 2

    # Node count cap
    too_many_children = [
        {"id": f"n{i}", "type": "text", "props": {"text": "x"}}
        for i in range(VISUAL_SPEC_MAX_NODES + 5)
    ]
    cap_res = validate_visual_spec_v1(
        {**valid_spec, "root": {"id": "root", "type": "page", "children": too_many_children}}
    )
    assert not cap_res.valid

    # Depth cap (root=0 ... depth=9 fails)
    leaf: dict[str, Any] = {"id": "d9", "type": "text", "props": {"text": "deep"}}
    for d in range(8, 0, -1):
        leaf = {"id": f"d{d}", "type": "stack", "children": [leaf]}
    depth_res = validate_visual_spec_v1(
        {**valid_spec, "root": {"id": "root", "type": "page", "children": [leaf]}}
    )
    assert not depth_res.valid

    # 64 KiB UTF-8 payload cap
    oversized = {
        **valid_spec,
        "root": {
            "id": "root",
            "type": "page",
            "children": [
                {"id": f"big{i}", "type": "text", "props": {"text": "a" * 450}} for i in range(150)
            ],
        },
    }
    over_res = validate_visual_spec_v1(oversized)
    assert not over_res.valid
    assert over_res.byte_length > VISUAL_SPEC_MAX_PAYLOAD_BYTES
