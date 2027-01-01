"""Structured JSON logging with correlation IDs and secret redaction."""

from __future__ import annotations

import json
import logging
import re
import sys
from contextvars import ContextVar
from datetime import UTC, datetime
from typing import Any

request_id_ctx: ContextVar[str | None] = ContextVar("precision_request_id", default=None)

_SENSITIVE_KEY_PARTS = (
    "password",
    "secret",
    "token",
    "api_key",
    "apikey",
    "authorization",
    "cookie",
    "service_role",
    "dsn",
    "database_url",
    "private_key",
    "credential",
    "auth_code",
    "authorization_code",
    "session_id",
)

_URL_CREDS_RE = re.compile(r"([a-zA-Z][a-zA-Z0-9+.-]*://[^:\s/]+:)([^@\s]+)(@)")
_BEARER_RE = re.compile(r"(?i)(bearer\s+)[A-Za-z0-9._\-+/=]+")
_API_KEY_RE = re.compile(
    r"\b(AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|gh[pousr]_[0-9A-Za-z]{20,})\b"
)

_STANDARD_RECORD_ATTRS = frozenset(logging.makeLogRecord({}).__dict__.keys())


def _is_sensitive_key(key: str) -> bool:
    lowered = key.lower()
    return any(part in lowered for part in _SENSITIVE_KEY_PARTS)


def redact_string(value: str) -> str:
    """Scrub connection credentials, bearer tokens, and common key patterns."""
    redacted = _URL_CREDS_RE.sub(r"\1[REDACTED]\3", value)
    redacted = _BEARER_RE.sub(r"\1[REDACTED]", redacted)
    redacted = _API_KEY_RE.sub("[REDACTED]", redacted)
    return redacted


def redact_value(value: Any, *, key: str | None = None) -> Any:
    """Recursively redact sensitive keys and credential-like strings."""
    if key is not None and _is_sensitive_key(key):
        return "[REDACTED]"
    if isinstance(value, str):
        return redact_string(value)
    if isinstance(value, dict):
        return {str(k): redact_value(v, key=str(k)) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [redact_value(item) for item in value]
    return value


class RedactingJsonFormatter(logging.Formatter):
    """Formats log records as single-line JSON without leaking secrets or raw bodies."""

    def __init__(self, *, service: str, environment: str) -> None:
        super().__init__()
        self._service = service
        self._environment = environment

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.fromtimestamp(record.created, tz=UTC).isoformat(),
            "severity": record.levelname,
            "service": self._service,
            "environment": self._environment,
            "logger": record.name,
            "message": redact_string(record.getMessage()),
        }
        req_id = request_id_ctx.get()
        if req_id is not None:
            payload["request_id"] = req_id

        extra: dict[str, Any] = {}
        for attr, val in record.__dict__.items():
            if attr in _STANDARD_RECORD_ATTRS or attr.startswith("_"):
                continue
            extra[attr] = redact_value(val, key=attr)
        if extra:
            payload.update(extra)

        if record.exc_info and record.exc_info[0] is not None:
            payload["exception_type"] = record.exc_info[0].__name__

        return json.dumps(payload, default=str, ensure_ascii=False)


def configure_logging(*, level: str, service: str, environment: str) -> None:
    """Configure root and app logging to emit structured JSON to stdout."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(RedactingJsonFormatter(service=service, environment=environment))

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.addHandler(handler)
    root_logger.setLevel(numeric_level)

    for noisy in ("uvicorn.access", "sqlalchemy.engine"):
        logger = logging.getLogger(noisy)
        logger.handlers.clear()
        logger.propagate = True
