"""Stateless service exposing authoritative Visual Preview JSON Schema v1 validation."""

from __future__ import annotations

from app.core.config import Settings
from app.domain.invariants import (
    VISUAL_SPEC_MAX_DEPTH,
    VISUAL_SPEC_MAX_NODES,
    VISUAL_SPEC_SCHEMA_VERSION,
    validate_visual_spec_v1,
)
from app.schemas.domain import VisualSpecValidationRequest, VisualSpecValidationResponse


class VisualSpecService:
    """Validates candidate visual-spec-v1 payloads deterministically on the backend."""

    def __init__(self, *, settings: Settings) -> None:
        self._max_bytes = settings.visual_spec_max_bytes

    def validate(self, request: VisualSpecValidationRequest) -> VisualSpecValidationResponse:
        result = validate_visual_spec_v1(
            request.spec,
            max_payload_bytes=self._max_bytes,
        )
        return VisualSpecValidationResponse(
            valid=result.valid,
            schema_version=VISUAL_SPEC_SCHEMA_VERSION,
            errors=list(result.errors),
            node_count=result.node_count,
            byte_length=result.byte_length,
            max_depth_seen=result.max_depth_seen,
            limits={
                "max_depth": VISUAL_SPEC_MAX_DEPTH,
                "max_nodes": VISUAL_SPEC_MAX_NODES,
                "max_payload_bytes": self._max_bytes,
            },
        )
