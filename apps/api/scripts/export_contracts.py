"""Export authoritative OpenAPI snapshot, JSON Schemas, and synthetic examples.

Run from apps/api/:
    uv run python scripts/export_contracts.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

API_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = API_ROOT.parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.core.config import Settings  # noqa: E402
from app.domain.enums import VisualNestedType, VisualRootType  # noqa: E402
from app.domain.invariants import (  # noqa: E402
    VISUAL_SPEC_MAX_DEPTH,
    VISUAL_SPEC_MAX_NODES,
    VISUAL_SPEC_MAX_PAYLOAD_BYTES,
    VISUAL_SPEC_MAX_STRING_LENGTH,
    VISUAL_SPEC_SCHEMA_VERSION,
)
from app.main import create_app  # noqa: E402
from app.schemas.common import ErrorEnvelope  # noqa: E402


def build_visual_spec_json_schema() -> dict[str, Any]:
    """Build Draft 2020-12 JSON Schema for visual-spec-v1 (1 root-only page + 23 nested types)."""
    nested_types = sorted(item.value for item in VisualNestedType)

    def node_variant(
        *,
        node_type: str,
        properties: dict[str, Any],
        allow_children: bool = True,
    ) -> dict[str, Any]:
        schema_props: dict[str, Any] = {
            "id": {
                "type": "string",
                "minLength": 1,
                "maxLength": 64,
                "pattern": "^[A-Za-z0-9][A-Za-z0-9._\\-:]{0,63}$",
            },
            "type": {"const": node_type},
            "props": {
                "type": "object",
                "additionalProperties": False,
                "properties": properties,
            },
            "target_node_id": {
                "type": "string",
                "minLength": 1,
                "maxLength": 64,
                "pattern": "^[A-Za-z0-9][A-Za-z0-9._\\-:]{0,63}$",
            },
        }
        if allow_children:
            schema_props["children"] = {
                "type": "array",
                "maxItems": VISUAL_SPEC_MAX_NODES,
                "items": {"$ref": "#/$defs/anyNode"},
            }
        return {
            "type": "object",
            "additionalProperties": False,
            "required": ["id", "type"],
            "properties": schema_props,
        }

    str_prop = {"type": "string", "maxLength": VISUAL_SPEC_MAX_STRING_LENGTH}
    str_list_prop = {"type": "array", "maxItems": 50, "items": str_prop}
    bool_prop = {"type": "boolean"}
    int_prop = {"type": "integer"}
    safe_href_prop = {
        "type": "string",
        "maxLength": VISUAL_SPEC_MAX_STRING_LENGTH,
        "pattern": "^(https?://|/[^/])",
    }

    variant_props: dict[str, dict[str, Any]] = {
        "section": {"title": str_prop, "subtitle": str_prop, "tone": str_prop},
        "header": {"title": str_prop, "subtitle": str_prop, "align": str_prop},
        "footer": {"text": str_prop, "align": str_prop},
        "nav": {"items": str_list_prop, "orientation": str_prop},
        "grid": {"columns": int_prop, "gap": str_prop},
        "stack": {"direction": str_prop, "gap": str_prop, "align": str_prop},
        "card": {"title": str_prop, "subtitle": str_prop, "emphasis": str_prop},
        "heading": {"text": str_prop, "level": int_prop},
        "text": {"text": str_prop, "tone": str_prop, "muted": bool_prop},
        "badge": {"text": str_prop, "status": str_prop, "variant": str_prop},
        "button": {
            "label": str_prop,
            "variant": str_prop,
            "disabled": bool_prop,
            "href": safe_href_prop,
        },
        "input": {
            "label": str_prop,
            "placeholder": str_prop,
            "input_type": str_prop,
            "required": bool_prop,
        },
        "textarea": {
            "label": str_prop,
            "placeholder": str_prop,
            "rows": int_prop,
            "required": bool_prop,
        },
        "select": {
            "label": str_prop,
            "options": str_list_prop,
            "placeholder": str_prop,
            "required": bool_prop,
        },
        "checkbox": {"label": str_prop, "checked": bool_prop, "required": bool_prop},
        "table": {
            "columns": str_list_prop,
            "rows": {
                "type": "array",
                "maxItems": 50,
                "items": {
                    "type": "array",
                    "maxItems": 20,
                    "items": {"type": ["string", "number", "boolean", "null"]},
                },
            },
            "caption": str_prop,
        },
        "list": {"items": str_list_prop, "ordered": bool_prop},
        "list-item": {"text": str_prop, "meta": str_prop},
        "tabs": {"items": str_list_prop, "active_index": int_prop},
        "stat": {"label": str_prop, "value": str_prop, "delta": str_prop},
        "divider": {"label": str_prop, "orientation": str_prop},
        "alert": {"title": str_prop, "message": str_prop, "tone": str_prop},
        "avatar": {"name": str_prop, "initials": str_prop, "size": str_prop},
    }

    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "$id": "https://precision.local/contracts/schemas/visual-spec-v1.schema.json",
        "title": "Precision Visual Preview Specification v1",
        "description": (
            "Strict allowlisted JSON wireframe specification (24 types total: 1 root-only "
            "'page' and 23 nested types). Tree depth <= 8, total node count <= 120, "
            "canonical UTF-8 serialized payload <= 65536 bytes, and two-pass target_node_id "
            "reference checks are enforced authoritatively by the backend validator."
        ),
        "x-precision-limits": {
            "max_depth": VISUAL_SPEC_MAX_DEPTH,
            "max_nodes": VISUAL_SPEC_MAX_NODES,
            "max_payload_bytes": VISUAL_SPEC_MAX_PAYLOAD_BYTES,
            "max_string_length": VISUAL_SPEC_MAX_STRING_LENGTH,
        },
        "type": "object",
        "additionalProperties": False,
        "required": ["id", "schema_version", "title", "route", "root"],
        "properties": {
            "id": {"type": "string", "minLength": 1, "maxLength": 64},
            "schema_version": {"const": VISUAL_SPEC_SCHEMA_VERSION},
            "title": {
                "type": "string",
                "minLength": 1,
                "maxLength": VISUAL_SPEC_MAX_STRING_LENGTH,
            },
            "route": {
                "type": "string",
                "minLength": 1,
                "maxLength": VISUAL_SPEC_MAX_STRING_LENGTH,
            },
            "root": {"$ref": "#/$defs/pageNode"},
        },
        "$defs": {
            "pageNode": node_variant(
                node_type=VisualRootType.PAGE.value,
                properties={"description": str_prop, "layout": str_prop},
                allow_children=True,
            ),
            "anyNode": {
                "oneOf": [
                    node_variant(
                        node_type=nested_type,
                        properties=variant_props[nested_type],
                        allow_children=True,
                    )
                    for nested_type in nested_types
                ]
            },
        },
    }


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    settings = Settings(app_env="test", expose_docs=True, database_url=None)
    application = create_app(settings)

    contracts_root = REPO_ROOT / "packages" / "contracts"
    _write_json(contracts_root / "openapi" / "precision-api-v1.openapi.json", application.openapi())
    _write_json(
        contracts_root / "schemas" / "visual-spec-v1.schema.json",
        build_visual_spec_json_schema(),
    )

    error_schema = ErrorEnvelope.model_json_schema()
    error_schema["$schema"] = "https://json-schema.org/draft/2020-12/schema"
    error_schema["$id"] = "https://precision.local/contracts/schemas/error-envelope-v1.schema.json"
    _write_json(contracts_root / "schemas" / "error-envelope-v1.schema.json", error_schema)

    _write_json(
        contracts_root / "examples" / "visual-spec-v1.valid.json",
        {
            "id": "page-student-dashboard",
            "schema_version": "visual-spec-v1",
            "title": "Student Attendance Overview",
            "route": "/student/attendance",
            "root": {
                "id": "root-page",
                "type": "page",
                "props": {"description": "Synthetic student attendance summary wireframe."},
                "children": [
                    {
                        "id": "cta-jump",
                        "type": "button",
                        "props": {"label": "Jump to Summary", "variant": "primary"},
                        "target_node_id": "summary-card",
                    },
                    {
                        "id": "summary-card",
                        "type": "card",
                        "props": {"title": "Attendance Rate", "subtitle": "Current semester"},
                        "children": [
                            {
                                "id": "attendance-stat",
                                "type": "stat",
                                "props": {"label": "Overall", "value": "92%"},
                            }
                        ],
                    },
                ],
            },
        },
    )
    _write_json(
        contracts_root / "examples" / "visual-spec-v1.invalid.json",
        {
            "id": "page-invalid-nested",
            "schema_version": "visual-spec-v1",
            "title": "Invalid Spec Example",
            "route": "/invalid",
            "root": {
                "id": "root-page",
                "type": "page",
                "children": [
                    {
                        "id": "illegal-nested-page",
                        "type": "page",
                        "target_node_id": "missing-node",
                    }
                ],
            },
        },
    )
    _write_json(
        contracts_root / "examples" / "error-envelope-v1.example.json",
        {
            "code": "VALIDATION_ERROR",
            "message": "Request validation failed.",
            "request_id": "00000000-0000-4000-8000-000000000001",
            "details": [
                {
                    "field": "body.spec",
                    "code": "missing",
                    "message": "Field required",
                }
            ],
        },
    )


if __name__ == "__main__":
    main()
