"""Contract drift tests aligning apps/api schemas with packages/contracts/."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest
from jsonschema import Draft202012Validator

from app.core.config import Settings
from app.domain.invariants import validate_visual_spec_v1
from app.main import create_app

pytestmark = pytest.mark.contract

REPO_ROOT = Path(__file__).resolve().parents[4]
CONTRACTS_ROOT = REPO_ROOT / "packages" / "contracts"


def _load_json(path: Path) -> dict[str, Any]:
    data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return data


def test_openapi_snapshot_matches_live_app() -> None:
    snapshot_path = CONTRACTS_ROOT / "openapi" / "precision-api-v1.openapi.json"
    assert snapshot_path.is_file(), "Run scripts/export_contracts.py to generate OpenAPI snapshot."
    live_openapi = create_app(Settings(app_env="test", expose_docs=True, _env_file=None)).openapi()  # type: ignore[call-arg]
    assert _load_json(snapshot_path) == live_openapi


def test_exported_json_schemas_are_valid_draft_2020_12() -> None:
    for schema_name in ("visual-spec-v1.schema.json", "error-envelope-v1.schema.json"):
        schema_path = CONTRACTS_ROOT / "schemas" / schema_name
        assert schema_path.is_file(), f"Missing schema artifact: {schema_path}"
        Draft202012Validator.check_schema(_load_json(schema_path))


def test_visual_spec_fixtures_match_schema_and_backend_validator() -> None:
    schema = _load_json(CONTRACTS_ROOT / "schemas" / "visual-spec-v1.schema.json")
    validator = Draft202012Validator(schema)

    valid_fixture = _load_json(CONTRACTS_ROOT / "examples" / "visual-spec-v1.valid.json")
    assert list(validator.iter_errors(valid_fixture)) == []
    assert validate_visual_spec_v1(valid_fixture).valid is True

    invalid_fixture = _load_json(CONTRACTS_ROOT / "examples" / "visual-spec-v1.invalid.json")
    assert len(list(validator.iter_errors(invalid_fixture))) >= 1
    assert validate_visual_spec_v1(invalid_fixture).valid is False


def test_error_envelope_fixture_matches_schema() -> None:
    schema = _load_json(CONTRACTS_ROOT / "schemas" / "error-envelope-v1.schema.json")
    fixture = _load_json(CONTRACTS_ROOT / "examples" / "error-envelope-v1.example.json")
    Draft202012Validator(schema).validate(fixture)
