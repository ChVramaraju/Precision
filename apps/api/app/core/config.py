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
    site_url: str = "http://localhost:3000"
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"]
    )
    allowed_redirect_origins: Annotated[list[str], NoDecode] = Field(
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
    google_oauth_enabled: bool = False
    gemini_enabled: bool = False
    ocr_enabled: bool = False
    sarvam_enabled: bool = False
    pgvector_enabled: bool = False
    arq_enabled: bool = False

    # Stage 3.4-3.6 configurable integration adapters (safe fail-closed defaults)
    object_storage_provider: Literal["none", "local", "supabase"] = "none"
    local_storage_dir: str = ".private_storage"
    supabase_storage_bucket: str = "precision-sources"
    storage_signing_secret: SecretStr | None = None
    smtp_host: str | None = None
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_user: str | None = None
    smtp_password: SecretStr | None = None
    smtp_from_email: str | None = None
    smtp_use_tls: bool = True
    ocr_tesseract_cmd: str | None = None
    ai_request_timeout_seconds: float = Field(default=45.0, gt=1.0, le=180.0)
    ai_max_retries: int = Field(default=2, ge=0, le=5)

    # Server-only secrets & Supabase Auth JWT verification settings
    supabase_url: str | None = None
    supabase_jwt_issuer: str | None = None
    supabase_jwks_url: str | None = None
    supabase_jwt_audience: str = "authenticated"
    supabase_jwt_algorithms: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["RS256", "ES256"]
    )
    supabase_jwt_secret: SecretStr | None = None
    supabase_jwks_cache_ttl_seconds: int = Field(default=300, ge=30, le=3600)
    supabase_jwks_timeout_seconds: float = Field(default=5.0, gt=0.0, le=30.0)
    supabase_anon_key: SecretStr | None = None
    supabase_service_role_key: SecretStr | None = None
    gemini_api_key: SecretStr | None = None
    gemini_model: str | None = None
    sarvam_api_key: SecretStr | None = None
    sarvam_chat_model: str = "sarvam-105b"
    sarvam_conversation_model: str = "sarvam-105b-conversations"
    sarvam_stt_model: str = "saaras:v4"
    sarvam_tts_model: str = "bulbul:v4-flash"
    sarvam_tts_speaker: str = "simran_en_customer"
    sarvam_tts_fallback_speaker: str = "priya"
    sarvam_vision_enabled: bool = False
    ai_fallback_enabled: bool = True
    ai_circuit_failure_threshold: int = Field(default=3, ge=1, le=20)
    ai_circuit_reset_seconds: float = Field(default=60.0, gt=1.0, le=600.0)
    ai_cache_ttl_seconds: float = Field(default=300.0, ge=0.0, le=3600.0)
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

    @field_validator("cors_origins", "allowed_redirect_origins", mode="before")
    @classmethod
    def validate_cors_origins(cls, value: object) -> list[str]:
        if value is None:
            return []
        if isinstance(value, (str, list)):
            return _parse_origins(value)
        raise ValueError("Origin lists must be a comma-separated string or JSON list.")

    @field_validator("supabase_jwt_algorithms", mode="before")
    @classmethod
    def validate_jwt_algorithms(cls, value: object) -> list[str]:
        allowed_supported = {"RS256", "ES256", "HS256"}
        if isinstance(value, str):
            raw_list = [part.strip().upper() for part in value.split(",") if part.strip()]
        elif isinstance(value, list):
            raw_list = [str(part).strip().upper() for part in value if str(part).strip()]
        else:
            raise ValueError("SUPABASE_JWT_ALGORITHMS must be a comma-separated string or list.")
        if not raw_list:
            raise ValueError("SUPABASE_JWT_ALGORITHMS must not be empty.")
        for alg in raw_list:
            if alg == "NONE" or alg not in allowed_supported:
                raise ValueError(
                    f"Unsupported or unsafe JWT algorithm '{alg}'. "
                    f"Allowed: {', '.join(sorted(allowed_supported))}."
                )
        return list(dict.fromkeys(raw_list))

    @field_validator("database_url", mode="before")
    @classmethod
    def blank_secret_to_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator(
        "db_password",
        "supabase_jwt_secret",
        "supabase_anon_key",
        "supabase_service_role_key",
        "gemini_api_key",
        "sarvam_api_key",
        "n8n_webhook_secret",
        "resend_api_key",
        "storage_signing_secret",
        "smtp_password",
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
            if self.app_env == "production":
                parsed_site = urlsplit(self.site_url.strip())
                if parsed_site.scheme != "https" or not parsed_site.netloc:
                    raise ValueError("SITE_URL must use HTTPS in production.")
                for origin in self.cors_origins:
                    if not origin.startswith("https://"):
                        raise ValueError(f"CORS origin {origin!r} must use HTTPS in production.")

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

        if "HS256" in self.supabase_jwt_algorithms and (
            self.supabase_jwt_secret is None
            or not self.supabase_jwt_secret.get_secret_value().strip()
        ):
            raise ValueError("HS256 in SUPABASE_JWT_ALGORITHMS requires SUPABASE_JWT_SECRET.")

        if self.auth_live_enabled:
            if not self.supabase_url or not self.supabase_url.strip():
                raise ValueError("AUTH_LIVE_ENABLED=true requires SUPABASE_URL.")
            parsed_sb = urlsplit(self.supabase_url.strip())
            if parsed_sb.scheme not in {"http", "https"} or not parsed_sb.netloc:
                raise ValueError("SUPABASE_URL must be a valid http(s) URL.")
            if self.app_env in {"staging", "production"} and parsed_sb.scheme != "https":
                raise ValueError("SUPABASE_URL must use HTTPS in staging/production.")

        if self.google_oauth_enabled and not self.auth_live_enabled:
            raise ValueError("GOOGLE_OAUTH_ENABLED=true requires AUTH_LIVE_ENABLED=true.")

        return self

    def effective_supabase_jwt_issuer(self) -> str | None:
        """Return explicit issuer override or derive <SUPABASE_URL>/auth/v1."""
        if self.supabase_jwt_issuer and self.supabase_jwt_issuer.strip():
            return self.supabase_jwt_issuer.strip().rstrip("/")
        if self.supabase_url and self.supabase_url.strip():
            return f"{self.supabase_url.strip().rstrip('/')}/auth/v1"
        return None

    def effective_supabase_jwks_url(self) -> str | None:
        """Return explicit JWKS override or derive <SUPABASE_URL>/auth/v1/.well-known/jwks.json."""
        if self.supabase_jwks_url and self.supabase_jwks_url.strip():
            return self.supabase_jwks_url.strip()
        issuer = self.effective_supabase_jwt_issuer()
        if issuer:
            return f"{issuer}/.well-known/jwks.json"
        return None

    def supabase_auth_configured(self) -> bool:
        """Return True only when live Supabase Auth JWT verification settings are complete."""
        return bool(
            self.auth_live_enabled
            and self.effective_supabase_jwt_issuer()
            and (
                self.effective_supabase_jwks_url()
                or (
                    "HS256" in self.supabase_jwt_algorithms and self.supabase_jwt_secret is not None
                )
            )
        )

    def effective_database_url(self) -> URL | None:
        """Build a normalized asyncpg SQLAlchemy URL without logging or mutating secrets."""
        if self.database_url is not None:
            url = make_url(self.database_url.get_secret_value().strip())
            if url.drivername in {"postgres", "postgresql"}:
                url = url.set(drivername="postgresql+asyncpg")
            # asyncpg expects `ssl` rather than libpq's `sslmode` query parameter.
            if url.drivername == "postgresql+asyncpg" and "sslmode" in url.query:
                query = dict(url.query)
                sslmode = query.pop("sslmode")
                if "ssl" not in query and sslmode:
                    query["ssl"] = sslmode
                url = url.set(query=query)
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
