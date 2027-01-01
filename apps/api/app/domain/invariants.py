"""Deterministic domain invariants for Precision (zero framework or SDK dependencies)."""

from __future__ import annotations

import json
import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from app.domain.enums import (
    ALLOWED_VISUAL_TYPES,
    DeliverableApprovalState,
    OffsetUnit,
    ProposalStatus,
    QuestionOrigin,
    QuestionStatus,
    RequirementState,
    VisualRootType,
)

VISUAL_SPEC_SCHEMA_VERSION = "visual-spec-v1"
VISUAL_SPEC_MAX_DEPTH = 8
VISUAL_SPEC_MAX_NODES = 120
VISUAL_SPEC_MAX_PAYLOAD_BYTES = 64 * 1024  # 64 KiB UTF-8
VISUAL_SPEC_MAX_STRING_LENGTH = 500
VISUAL_SPEC_MAX_ID_LENGTH = 64

_SAFE_NODE_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._\-:]{0,63}$")
_SAFE_URL_SCHEME_RE = re.compile(r"^(https?://|/[^/])")
_FORBIDDEN_PROP_KEYS = frozenset(
    {
        "__proto__",
        "constructor",
        "prototype",
        "dangerouslysetinnerhtml",
        "innerhtml",
        "outerhtml",
        "html",
        "script",
        "code",
        "jsx",
        "javascript",
        "eval",
        "fn",
        "function",
    }
)
_COMPONENT_ALLOWED_PROPS: dict[str, frozenset[str]] = {
    "page": frozenset({"description", "layout"}),
    "section": frozenset({"title", "subtitle", "tone"}),
    "header": frozenset({"title", "subtitle", "align"}),
    "footer": frozenset({"text", "align"}),
    "nav": frozenset({"items", "orientation"}),
    "grid": frozenset({"columns", "gap"}),
    "stack": frozenset({"direction", "gap", "align"}),
    "card": frozenset({"title", "subtitle", "emphasis"}),
    "heading": frozenset({"text", "level"}),
    "text": frozenset({"text", "tone", "muted"}),
    "badge": frozenset({"text", "status", "variant"}),
    "button": frozenset({"label", "variant", "disabled", "href"}),
    "input": frozenset({"label", "placeholder", "input_type", "required"}),
    "textarea": frozenset({"label", "placeholder", "rows", "required"}),
    "select": frozenset({"label", "options", "placeholder", "required"}),
    "checkbox": frozenset({"label", "checked", "required"}),
    "table": frozenset({"columns", "rows", "caption"}),
    "list": frozenset({"items", "ordered"}),
    "list-item": frozenset({"text", "meta"}),
    "tabs": frozenset({"items", "active_index"}),
    "stat": frozenset({"label", "value", "delta"}),
    "divider": frozenset({"label", "orientation"}),
    "alert": frozenset({"title", "message", "tone"}),
    "avatar": frozenset({"name", "initials", "size"}),
}


@dataclass(frozen=True, slots=True)
class EvidenceCheckResult:
    valid: bool
    reason: str | None = None


@dataclass(frozen=True, slots=True)
class VisualSpecCheckResult:
    valid: bool
    errors: tuple[str, ...]
    node_count: int
    byte_length: int
    max_depth_seen: int


@dataclass(frozen=True, slots=True)
class RequirementDraftSnapshot:
    id: str
    title: str
    description: str
    state: RequirementState
    evidence_quote: str | None
    evidence_start: int | None
    evidence_end: int | None
    offset_unit: OffsetUnit | None
    manually_edited: bool
    approved_by_decision_id: str | None = None


@dataclass(frozen=True, slots=True)
class VersionRecordSnapshot:
    id: str
    version_number: int
    read_only: bool
    restored_from_version_id: str | None = None


def verify_original_request_preserved(original: str, candidate: str) -> bool:
    """Original client request wording must remain byte-for-byte unchanged."""
    return original == candidate


def verify_evidence_span(
    *,
    source_text: str,
    start: int,
    end: int,
    quote: str,
    offset_unit: OffsetUnit = OffsetUnit.UNICODE_CODEPOINT,
) -> EvidenceCheckResult:
    """Verify an evidence span against source text using Unicode code-point offsets."""
    if offset_unit != OffsetUnit.UNICODE_CODEPOINT:
        return EvidenceCheckResult(False, "offset_unit must be UNICODE_CODEPOINT.")
    if not quote:
        return EvidenceCheckResult(False, "Evidence quote must not be empty.")
    if start < 0 or end <= start:
        return EvidenceCheckResult(False, "Evidence span bounds must satisfy 0 <= start < end.")
    if end > len(source_text):
        return EvidenceCheckResult(False, "Evidence span end exceeds source text length.")
    sliced = source_text[start:end]
    if sliced != quote:
        return EvidenceCheckResult(
            False,
            "Evidence quote does not match source_text[start:end] code-point slice.",
        )
    return EvidenceCheckResult(True)


def validate_requirement_invariant(
    *,
    source_text: str,
    requirement: RequirementDraftSnapshot,
    authorized_decision_ids: frozenset[str] = frozenset(),
) -> list[str]:
    """Validate state, evidence provenance, and authorized-decision backing."""
    errors: list[str] = []
    has_evidence = (
        requirement.evidence_quote is not None
        or requirement.evidence_start is not None
        or requirement.evidence_end is not None
    )
    has_authorized_decision = (
        requirement.approved_by_decision_id is not None
        and requirement.approved_by_decision_id in authorized_decision_ids
    )

    if requirement.state in {RequirementState.CONFIRMED, RequirementState.UNCLEAR}:
        if has_evidence:
            if (
                requirement.evidence_start is None
                or requirement.evidence_end is None
                or requirement.evidence_quote is None
            ):
                errors.append(f"Requirement '{requirement.id}' has an incomplete evidence span.")
            else:
                check = verify_evidence_span(
                    source_text=source_text,
                    start=requirement.evidence_start,
                    end=requirement.evidence_end,
                    quote=requirement.evidence_quote,
                    offset_unit=requirement.offset_unit or OffsetUnit.UNICODE_CODEPOINT,
                )
                if not check.valid:
                    errors.append(f"Requirement '{requirement.id}': {check.reason}")
        elif not has_authorized_decision:
            errors.append(
                f"Requirement '{requirement.id}' ({requirement.state.value}) requires "
                "verified evidence or an authorized decision record."
            )
    elif requirement.state == RequirementState.MISSING and has_evidence:
        errors.append(
            f"Requirement '{requirement.id}' (MISSING) must not attach fabricated evidence."
        )

    return errors


def validate_proposal_scope_separation(
    *,
    proposal_status: ProposalStatus,
    promote_to_confirmed_scope: bool,
    decision_actor: str | None,
    decision_role: str | None,
    decision_recorded_at: str | None,
) -> list[str]:
    """AI proposals stay separate from confirmed scope unless human approval is recorded."""
    if not promote_to_confirmed_scope:
        return []
    errors: list[str] = []
    if proposal_status not in {ProposalStatus.ACCEPTED, ProposalStatus.EDITED}:
        errors.append(
            "Only ACCEPTED or EDITED proposals may promote into confirmed scope "
            f"(received {proposal_status.value})."
        )
    if not decision_actor or not decision_actor.strip():
        errors.append("Promoting a proposal requires an attributed decision actor.")
    if not decision_role or not decision_role.strip():
        errors.append("Promoting a proposal requires an attributed decision role.")
    if not decision_recorded_at or not decision_recorded_at.strip():
        errors.append("Promoting a proposal requires a UTC decision timestamp.")
    return errors


def validate_deliverable_separation(
    *,
    approval_state: DeliverableApprovalState,
    in_official_checklist: bool,
) -> list[str]:
    """Proposed deliverables must never be silently mixed into the official checklist."""
    if in_official_checklist and approval_state != DeliverableApprovalState.APPROVED:
        return ["Only APPROVED deliverables may appear in the official deliverables checklist."]
    return []


def validate_no_fabricated_client_answer(
    *,
    origin: QuestionOrigin,
    status: QuestionStatus,
    client_answer: str,
    answer_actor: str | None,
) -> list[str]:
    """Prevent AI or automated workflows from fabricating client answers."""
    if (status in {QuestionStatus.ANSWERED, QuestionStatus.RESOLVED} or client_answer.strip()) and (
        origin in {QuestionOrigin.AI_GENERATED, QuestionOrigin.GENERATED_SAMPLE}
        and (not answer_actor or not answer_actor.strip())
    ):
        return [
            "Generated clarification questions cannot carry ANSWERED/RESOLVED status "
            "or answer text without explicit human/client provenance."
        ]
    return []


def merge_reanalysis_preserving_manual_edits(
    *,
    existing: Sequence[RequirementDraftSnapshot],
    incoming: Sequence[RequirementDraftSnapshot],
) -> tuple[RequirementDraftSnapshot, ...]:
    """Keep manually edited requirements untouched when new analysis arrives."""
    existing_by_id = {item.id: item for item in existing}
    merged: dict[str, RequirementDraftSnapshot] = {}

    for item in existing:
        if item.manually_edited:
            merged[item.id] = item

    for candidate in incoming:
        prior = existing_by_id.get(candidate.id)
        if prior is not None and prior.manually_edited:
            merged[candidate.id] = prior
        else:
            merged[candidate.id] = candidate

    return tuple(merged.values())


def validate_version_history_operation(
    *,
    existing_versions: Sequence[VersionRecordSnapshot],
    operation: str,
    target_version_id: str | None = None,
) -> list[str]:
    """Enforce read-only historical versions and append-only restore semantics."""
    by_id = {v.id: v for v in existing_versions}
    if operation in {"UPDATE", "DELETE", "MUTATE"}:
        if target_version_id is None or target_version_id not in by_id:
            return ["Target historical version was not found."]
        if by_id[target_version_id].read_only:
            return [
                f"Historical version '{target_version_id}' is read-only and cannot be modified."
            ]
        return []
    if operation == "RESTORE":
        if target_version_id is None or target_version_id not in by_id:
            return ["Cannot restore: source historical version was not found."]
        return []
    return [f"Unsupported version history operation: {operation!r}."]


def _validate_prop_value(
    *,
    node_id: str,
    key: str,
    value: Any,
    errors: list[str],
) -> None:
    lower_key = key.lower()
    if lower_key in _FORBIDDEN_PROP_KEYS or lower_key.startswith("on"):
        errors.append(f"Node '{node_id}': forbidden unsafe prop '{key}'.")
        return
    if isinstance(value, str):
        if len(value) > VISUAL_SPEC_MAX_STRING_LENGTH:
            errors.append(
                f"Node '{node_id}': prop '{key}' exceeds {VISUAL_SPEC_MAX_STRING_LENGTH} chars."
            )
        if key == "href" and value and not _SAFE_URL_SCHEME_RE.match(value):
            errors.append(
                f"Node '{node_id}': href must use http://, https://, or a safe relative path."
            )
    elif isinstance(value, (bool, int, float)) or value is None:
        return
    elif isinstance(value, list):
        if len(value) > 50:
            errors.append(f"Node '{node_id}': prop '{key}' list exceeds 50 items.")
            return
        for item in value:
            if isinstance(item, str) and len(item) > VISUAL_SPEC_MAX_STRING_LENGTH:
                errors.append(
                    f"Node '{node_id}': list entry in '{key}' exceeds "
                    f"{VISUAL_SPEC_MAX_STRING_LENGTH} chars."
                )
            elif isinstance(item, list):
                if len(item) > 20:
                    errors.append(f"Node '{node_id}': nested row in '{key}' exceeds 20 cells.")
                for cell in item:
                    if not isinstance(cell, (str, int, float, bool)) and cell is not None:
                        errors.append(
                            f"Node '{node_id}': nested cell in '{key}' must be primitive."
                        )
            elif not isinstance(item, (str, int, float, bool)) and item is not None:
                errors.append(f"Node '{node_id}': list entry in '{key}' must be primitive.")
    else:
        errors.append(f"Node '{node_id}': prop '{key}' has unsupported type.")


def canonical_json_utf8_bytes(payload: Mapping[str, Any]) -> int:
    """Measure canonical UTF-8 payload size deterministically."""
    return len(json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8"))


def validate_visual_spec_v1(
    spec: Mapping[str, Any],
    *,
    max_payload_bytes: int = VISUAL_SPEC_MAX_PAYLOAD_BYTES,
) -> VisualSpecCheckResult:
    """Authoritative two-pass validator for Visual Preview JSON Schema v1.

    Pass 1 walks the full tree collecting node IDs, enforcing root-only 'page',
    allowlisted 24 component types, strict component-specific props, forbidden
    code/event keys, depth <= 8, total node count <= 120, and string/payload limits.
    Pass 2 validates all target_node_id references (supports valid forward refs).
    """
    errors: list[str] = []
    byte_length = canonical_json_utf8_bytes(spec)

    if spec.get("schema_version") != VISUAL_SPEC_SCHEMA_VERSION:
        errors.append(
            f"Unsupported schema_version '{spec.get('schema_version')}'. "
            f"Expected '{VISUAL_SPEC_SCHEMA_VERSION}'."
        )

    if byte_length > max_payload_bytes:
        errors.append(
            f"Payload is {byte_length} UTF-8 bytes, exceeding limit of {max_payload_bytes} bytes."
        )

    for top_key in ("id", "title", "route"):
        val = spec.get(top_key)
        if not isinstance(val, str) or not val.strip():
            errors.append(f"Top-level field '{top_key}' must be a non-empty string.")
        elif len(val) > VISUAL_SPEC_MAX_STRING_LENGTH:
            errors.append(
                f"Top-level field '{top_key}' exceeds {VISUAL_SPEC_MAX_STRING_LENGTH} chars."
            )

    root = spec.get("root")
    if not isinstance(root, Mapping):
        errors.append("Root node must be an object with type 'page'.")
        return VisualSpecCheckResult(False, tuple(errors), 0, byte_length, 0)

    if root.get("type") != VisualRootType.PAGE.value:
        errors.append("Root node must have type 'page'.")

    seen_ids: set[str] = set()
    ref_checks: list[tuple[str, str]] = []
    node_count = 0
    max_depth_seen = 0

    def walk(node: Mapping[str, Any], depth: int, *, is_root: bool) -> None:
        nonlocal node_count, max_depth_seen
        node_count += 1
        max_depth_seen = max(max_depth_seen, depth)

        if depth > VISUAL_SPEC_MAX_DEPTH:
            errors.append(
                f"Node '{node.get('id', '?')}' exceeds max depth ({VISUAL_SPEC_MAX_DEPTH})."
            )
            return

        if node_count > VISUAL_SPEC_MAX_NODES:
            if node_count == VISUAL_SPEC_MAX_NODES + 1:
                errors.append(f"Spec exceeds max node count ({VISUAL_SPEC_MAX_NODES}).")
            return

        node_id = node.get("id")
        safe_id_label = node_id if isinstance(node_id, str) else "<missing>"
        if not isinstance(node_id, str) or not _SAFE_NODE_ID_RE.match(node_id):
            errors.append(
                f"Node id '{safe_id_label}' must match {_SAFE_NODE_ID_RE.pattern} "
                f"(max {VISUAL_SPEC_MAX_ID_LENGTH} chars)."
            )
        elif node_id in seen_ids:
            errors.append(f"Duplicate node id '{node_id}'.")
        else:
            seen_ids.add(node_id)

        node_type = node.get("type")
        if not isinstance(node_type, str) or node_type not in ALLOWED_VISUAL_TYPES:
            errors.append(f"Disallowed component type '{node_type}' on node '{safe_id_label}'.")
        elif not is_root and node_type == VisualRootType.PAGE.value:
            errors.append(f"Root-only type 'page' cannot appear nested (node '{safe_id_label}').")

        props = node.get("props")
        if props is not None:
            if not isinstance(props, Mapping):
                errors.append(f"Node '{safe_id_label}': props must be an object.")
            else:
                allowed_props = (
                    _COMPONENT_ALLOWED_PROPS.get(node_type, frozenset())
                    if isinstance(node_type, str)
                    else frozenset()
                )
                for key, val in props.items():
                    if not isinstance(key, str):
                        errors.append(f"Node '{safe_id_label}': prop keys must be strings.")
                        continue
                    if key.lower() in _FORBIDDEN_PROP_KEYS or key.lower().startswith("on"):
                        errors.append(f"Node '{safe_id_label}': forbidden unsafe prop '{key}'.")
                        continue
                    if allowed_props and key not in allowed_props:
                        errors.append(
                            f"Node '{safe_id_label}': prop '{key}' is not allowed on "
                            f"component type '{node_type}'."
                        )
                        continue
                    _validate_prop_value(node_id=safe_id_label, key=key, value=val, errors=errors)

        target_node_id = node.get("target_node_id")
        if target_node_id is not None:
            if not isinstance(target_node_id, str) or not target_node_id:
                errors.append(f"Node '{safe_id_label}': target_node_id must be a non-empty string.")
            else:
                ref_checks.append((safe_id_label, target_node_id))

        children = node.get("children")
        if children is not None:
            if not isinstance(children, list):
                errors.append(f"Node '{safe_id_label}': children must be a list.")
            else:
                for child in children:
                    if not isinstance(child, Mapping):
                        errors.append(
                            f"Node '{safe_id_label}': every child node must be an object."
                        )
                        continue
                    walk(child, depth + 1, is_root=False)

    walk(root, 0, is_root=True)

    # Pass 2: validate target_node_id references (supports valid forward references).
    for from_id, target_id in ref_checks:
        if target_id not in seen_ids:
            errors.append(f"Node '{from_id}' references missing target_node_id '{target_id}'.")

    return VisualSpecCheckResult(
        valid=len(errors) == 0,
        errors=tuple(errors),
        node_count=node_count,
        byte_length=byte_length,
        max_depth_seen=max_depth_seen,
    )
