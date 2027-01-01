"""Unit tests for validated environment-based configuration."""

from __future__ import annotations

import secrets

import pytest
from pydantic import SecretStr, ValidationError

from app.core.config import Settings


def test_default_settings_are_safe_and_honest() -> None:
    settings = Settings(app_env="development", _env_file=None)  # type: ignore[call-arg]
    assert settings.app_name == "Precision"
    assert settings.api_v1_prefix == "/api/v1"
    assert settings.cors_origins == ["http://localhost:3000"]
    assert settings.auth_live_enabled is False
    assert settings.gemini_enabled is False
    assert settings.ocr_enabled is False
    assert settings.sarvam_enabled is False
    assert settings.database_configured() is False
    assert settings.expose_docs is True


def test_production_hides_docs_by_default_and_forbids_wildcard_cors() -> None:
    prod = Settings(
        app_env="production",
        site_url="https://app.precision.example",
        cors_origins=["https://app.precision.example"],
        _env_file=None,  # type: ignore[call-arg]
    )
    assert prod.expose_docs is False

    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            site_url="http://localhost:3000",
            cors_origins=["https://app.precision.example"],
            _env_file=None,  # type: ignore[call-arg]
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            site_url="https://app.precision.example",
            cors_origins=["http://localhost:3000"],
            _env_file=None,  # type: ignore[call-arg]
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            site_url="https://app.precision.example",
            cors_origins=["*"],
            cors_allow_credentials=False,
            _env_file=None,  # type: ignore[call-arg]
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            site_url="https://app.precision.example",
            cors_origins=["https://app.precision.example"],
            db_echo=True,
            _env_file=None,  # type: ignore[call-arg]
        )


def test_wildcard_cors_rejected_when_credentials_enabled() -> None:
    with pytest.raises(ValidationError):
        Settings(
            app_env="development",
            cors_origins="*",
            cors_allow_credentials=True,
            _env_file=None,  # type: ignore[call-arg]
        )


def test_cors_origins_parses_comma_and_json_formats() -> None:
    csv = Settings(
        cors_origins="http://localhost:3000, https://staging.precision.example/",
        _env_file=None,  # type: ignore[call-arg]
    )
    assert csv.cors_origins == ["http://localhost:3000", "https://staging.precision.example"]

    arr = Settings(
        cors_origins='["http://localhost:3000","https://app.precision.example"]',
        _env_file=None,  # type: ignore[call-arg]
    )
    assert arr.cors_origins == ["http://localhost:3000", "https://app.precision.example"]

    with pytest.raises(ValidationError):
        Settings(cors_origins="http://localhost:3000/bad-path", _env_file=None)  # type: ignore[call-arg]


def test_database_url_normalization_and_discrete_composition() -> None:
    dsn_pw = secrets.token_hex(8)
    discrete_pw = secrets.token_hex(8)

    from_url = Settings(
        database_url=SecretStr(
            f"postgresql://user:{dsn_pw}@localhost:5432/precision?sslmode=require"
        ),
        _env_file=None,  # type: ignore[call-arg]
    )
    normalized = from_url.effective_database_url()
    assert normalized is not None
    assert normalized.drivername == "postgresql+asyncpg"
    assert normalized.database == "precision"
    assert "sslmode" not in normalized.query
    assert normalized.query.get("ssl") == "require"
    assert dsn_pw not in repr(from_url)

    discrete = Settings(
        db_host="localhost",
        db_port=5432,
        db_name="precision",
        db_user="postgres",
        db_password=SecretStr(discrete_pw),
        _env_file=None,  # type: ignore[call-arg]
    )
    built = discrete.effective_database_url()
    assert built is not None
    assert built.drivername == "postgresql+asyncpg"
    assert built.password == discrete_pw
    assert discrete_pw not in repr(discrete)

    with pytest.raises(ValidationError):
        Settings(
            database_url=SecretStr("sqlite:///tmp.db"),
            _env_file=None,  # type: ignore[call-arg]
        )


def test_feature_gates_require_credentials_when_enabled() -> None:
    with pytest.raises(ValidationError):
        Settings(gemini_enabled=True, _env_file=None)  # type: ignore[call-arg]
    with pytest.raises(ValidationError):
        Settings(sarvam_enabled=True, _env_file=None)  # type: ignore[call-arg]
