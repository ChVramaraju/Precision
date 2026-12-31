"""Validated environment-based application configuration."""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy.engine import URL, make_url

AppEnv = Literal["development", "test", "staging", "production"]
LogLevel = Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"]

VISUAL_SPEC_MAX_PAYLOAD_BYTES = 64 * 1024  # 64 KiB UTF-8 canonical limit


def _parse_origins(raw: str | list[str]) -> list[str]:
    if isinstance(raw, list):
        candidates = [str(item).strip() for item in raw]
    else:
        text = raw.strip()
        if not text:
            return []
        if text.startswith("["):
            parsed = json.loads(text)
            if not isinstance(parsed, list):
                raise ValueError("CORS_ORIGINS JSON value must be a list of origin strings.")
            candidates = [str(item).strip() for item in parsed]
        else:
            candidates = [part.strip() for part in text.split(",")]

    cleaned: list[str] = []
    for origin in candidates:
        if not origin:
            continue
        if origin == "*":
            cleaned.append(origin)
            continue
        parts = urlsplit(origin)
        if parts.scheme not in {"http", "https"} or not parts.netloc:
            raise ValueError(f"Invalid CORS origin format: {origin!r}")
        if parts.path not in {"", "/"} or parts.query or parts.fragment:
            raise ValueError(f"CORS origin must not include path, query, or fragment: {origin!r}")
        normalized = f"{parts.scheme}://{parts.netloc}"
        if normalized not in cleaned:
            cleaned.append(normalized)
    return cleaned


class Settings(BaseSettings):
    """Precision API runtime configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
        populate_by_name=True,
    )

    # Application
    app_env: AppEnv = "development"
    app_name: str = Field(default="Precision", min_length=1, max_length=64)
    app_version: str = Field(default="0.1.0", min_length=1, max_length=32)
    api_v1_prefix: str = Field(default="/api/v1", min_length=1)
    api_host: str = "127.0.0.1"
    api_port: int = Field(default=8000, ge=1, le=65535)
    log_level: LogLevel = "INFO"
    expose_docs: bool | None = None

    # Security & CORS
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"]
    )
    cors_allow_credentials: bool = True
    max_request_body_bytes: int = Field(default=1_048_576, ge=1024, le=50 * 1024 * 1024)
    max_upload_mb: int = Field(default=15, ge=1, le=100)
    visual_spec_max_bytes: int = Field(
        default=VISUAL_SPEC_MAX_PAYLOAD_BYTES,
        ge=1024,
        le=VISUAL_SPEC_MAX_PAYLOAD_BYTES,
    )

    # PostgreSQL configuration (connection boundary; no implicit tables or fake DB)
    database_url: SecretStr | None = None
    db_host: str | None = None
    db_port: int = Field(default=5432, ge=1, le=65535)
    db_name: str | None = None
    db_user: str | None = None
    db_password: SecretStr | None = None
    db_pool_size: int = Field(default=5, ge=1, le=50)
    db_max_overflow: int = Field(default=10, ge=0, le=50)
    db_connect_timeout_seconds: float = Field(default=5.0, gt=0.0, le=60.0)
    db_echo: bool = False

    # Explicit feature gates (off by default until implemented & verified)
    auth_live_enabled: bool = False
    gemini_enabled: bool = False
    ocr_enabled: bool = False
    sarvam_enabled: bool = False
    pgvector_enabled: bool = False
    arq_enabled: bool = False

    # Server-only secrets (never exposed in logs, responses, or client bundles)
    supabase_url: str | None = None
    supabase_anon_key: SecretStr | None = None
    supabase_service_role_key: SecretStr | None = None
    gemini_api_key: SecretStr | None = None
    gemini_model: str | None = None
    sarvam_api_key: SecretStr | None = None
    n8n_webhook_base_url: str | None = None
    n8n_webhook_secret: SecretStr | None = None
    resend_api_key: SecretStr | None = None

    @field_validator("api_v1_prefix")
    @classmethod
    def validate_prefix(cls, value: str) -> str:
        normalized = value.strip().rstrip("/")
        if not normalized.startswith("/"):
            raise ValueError("API_V1_PREFIX must start with '/'.")
        return normalized or "/api/v1"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def validate_cors_origins(cls, value: object) -> list[str]:
        if value is None:
            return []
        if isinstance(value, (str, list)):
            return _parse_origins(value)
        raise ValueError("CORS_ORIGINS must be a comma-separated string or JSON list.")

    @field_validator("database_url", mode="before")
    @classmethod
    def blank_secret_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator(
        "db_password",
        "supabase_anon_key",
        "supabase_service_role_key",
        "gemini_api_key",
        "sarvam_api_key",
        "n8n_webhook_secret",
        "resend_api_key",
        mode="before",
    )
    @classmethod
    def blank_optional_secrets_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @model_validator(mode="after")
    def validate_security_and_consistency(self) -> Settings:
        if self.expose_docs is None:
            self.expose_docs = self.app_env in {"development", "test"}

        if self.cors_allow_credentials and "*" in self.cors_origins:
            raise ValueError(
                "CORS_ORIGINS cannot include wildcard '*' when CORS_ALLOW_CREDENTIALS is true."
            )

        if self.app_env in {"staging", "production"}:
            if "*" in self.cors_origins:
                raise ValueError("Wildcard CORS origin '*' is forbidden in staging/production.")
            if self.db_echo:
                raise ValueError("DB_ECHO must be false in staging/production.")

        if self.database_url is not None:
            raw_url = self.database_url.get_secret_value().strip()
            parsed = make_url(raw_url)
            if not parsed.drivername.startswith(("postgresql", "postgres")):
                raise ValueError(
                    "DATABASE_URL must use a PostgreSQL scheme (postgresql+asyncpg://...)."
                )

        if self.gemini_enabled and not (self.gemini_api_key and self.gemini_model):
            raise ValueError("GEMINI_ENABLED=true requires both GEMINI_API_KEY and GEMINI_MODEL.")

        if self.sarvam_enabled and not self.sarvam_api_key:
            raise ValueError("SARVAM_ENABLED=true requires SARVAM_API_KEY.")

        return self

    def effective_database_url(self) -> URL | None:
        """Build a normalized asyncpg SQLAlchemy URL without logging or mutating secrets."""
        if self.database_url is not None:
            url = make_url(self.database_url.get_secret_value().strip())
            if url.drivername in {"postgres", "postgresql"}:
                return url.set(drivername="postgresql+asyncpg")
            return url

        if self.db_host and self.db_name and self.db_user:
            password = self.db_password.get_secret_value() if self.db_password else None
            return URL.create(
                drivername="postgresql+asyncpg",
                username=self.db_user,
                password=password,
                host=self.db_host,
                port=self.db_port,
                database=self.db_name,
            )

        return None

    def database_configured(self) -> bool:
        """Return True if a PostgreSQL connection target is explicitly configured."""
        return self.effective_database_url() is not None


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached runtime settings (call cache_clear() in tests when overriding env)."""
    return Settings()
