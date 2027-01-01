"""Unit tests for redacting JSON logs, HMAC webhook checks, and fail-closed auth."""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import secrets

import pytest

from app.core.config import Settings
from app.core.errors import IntegrationNotConfiguredError
from app.core.security import require_auth_context, verify_hmac_sha256_signature
from app.observability.logging import RedactingJsonFormatter, redact_string, request_id_ctx


def test_redact_string_scrubs_dsn_bearer_and_api_keys() -> None:
    dsn_pw = secrets.token_hex(8)
    bearer_tok = ".".join(["hdr", secrets.token_hex(6), secrets.token_hex(6)])
    api_tok = "".join(["AI", "za", secrets.token_hex(12)])

    raw = (
        f"Failed postgresql+asyncpg://admin:{dsn_pw}@db.internal:5432/precision "
        f"Authorization: Bearer {bearer_tok} "
        f"key={api_tok}"
    )
    scrubbed = redact_string(raw)
    assert dsn_pw not in scrubbed
    assert bearer_tok not in scrubbed
    assert api_tok not in scrubbed
    assert "[REDACTED]" in scrubbed


def test_json_formatter_includes_request_id_and_redacts_extra_fields() -> None:
    dsn_pw = secrets.token_hex(6)
    extra_key_val = secrets.token_hex(8)
    formatter = RedactingJsonFormatter(service="precision-api", environment="test")
    record = logging.LogRecord(
        name="precision.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=10,
        msg=f"Connected to postgres://u:{dsn_pw}@host/db",
        args=(),
        exc_info=None,
    )
    record.api_key = extra_key_val
    record.safe_field = "visible"

    token = request_id_ctx.set("req-abc-123")
    try:
        rendered = formatter.format(record)
    finally:
        request_id_ctx.reset(token)

    parsed = json.loads(rendered)
    assert parsed["request_id"] == "req-abc-123"
    assert parsed["api_key"] == "[REDACTED]"
    assert extra_key_val not in rendered
    assert parsed["safe_field"] == "visible"
    assert f"{dsn_pw}@" not in parsed["message"]


def test_hmac_sha256_verification_and_replay_window() -> None:
    payload = b'{"event":"test"}'
    webhook_key = secrets.token_hex(16)
    ts = 1_700_000_000
    sig = hmac.new(webhook_key.encode(), f"{ts}.".encode() + payload, hashlib.sha256).hexdigest()

    assert verify_hmac_sha256_signature(
        payload=payload,
        secret=webhook_key,
        provided_signature=f"sha256={sig}",
        timestamp_epoch=ts,
        now_epoch=ts + 60,
    )
    assert not verify_hmac_sha256_signature(
        payload=payload,
        secret=webhook_key,
        provided_signature=sig,
        timestamp_epoch=ts,
        now_epoch=ts + 301,
    )
    assert not verify_hmac_sha256_signature(
        payload=payload,
        secret=webhook_key,
        provided_signature=secrets.token_hex(16),
        timestamp_epoch=ts,
        now_epoch=ts,
    )


async def test_require_auth_context_fails_closed() -> None:
    settings = Settings(app_env="test", auth_live_enabled=False, _env_file=None)  # type: ignore[call-arg]
    with pytest.raises(IntegrationNotConfiguredError) as exc_info:
        await require_auth_context(settings)
    assert exc_info.value.status_code == 501
    assert exc_info.value.code == "INTEGRATION_NOT_CONFIGURED"
