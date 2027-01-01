"""Integration tests for FastAPI middleware, routes, probes, CORS, and error envelopes."""

from __future__ import annotations

import os

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr

from app.core.config import Settings
from app.db.session import DatabaseManager
from app.main import create_app
from tests.conftest import StubDatabaseProbeRepository, apply_probe_override

pytestmark = pytest.mark.integration


async def test_liveness_and_security_headers(client: AsyncClient) -> None:
    for path in ("/health", "/health/live", "/api/v1/health/live"):
        resp = await client.get(path, headers={"X-Request-ID": "trace-001"})
        assert resp.status_code == 200
        assert resp.headers["X-Request-ID"] == "trace-001"
        assert resp.headers["X-Content-Type-Options"] == "nosniff"
        assert resp.headers["X-Frame-Options"] == "DENY"
        body = resp.json()
        assert body["status"] == "ok"
        assert body["service"] == "Precision"
    assert (await client.get("/api/v1/health/live")).headers["Cache-Control"] == "no-store"


async def test_readiness_honest_states(
    app: FastAPI,
    client: AsyncClient,
    ready_probe_override: StubDatabaseProbeRepository,
    unavailable_probe_override: StubDatabaseProbeRepository,
) -> None:
    # Default: DB unconfigured -> 503 not_ready (never fakes DB ready)
    resp = await client.get("/health/ready")
    assert resp.status_code == 503
    assert resp.json()["status"] == "not_ready"
    assert resp.json()["checks"]["database"]["status"] == "not_configured"

    apply_probe_override(app, ready_probe_override)
    resp_ready = await client.get("/api/v1/health/ready")
    assert resp_ready.status_code == 200
    assert resp_ready.json()["status"] == "ready"

    apply_probe_override(app, unavailable_probe_override)
    resp_down = await client.get("/health/ready")
    assert resp_down.status_code == 503
    assert resp_down.json()["checks"]["database"]["status"] == "unavailable"


async def test_system_and_auth_status_are_truthful(client: AsyncClient) -> None:
    sys_resp = await client.get("/api/v1/system/status")
    assert sys_resp.status_code == 200
    caps = sys_resp.json()["capabilities"]
    assert caps["http_foundation"]["status"] == "active"
    assert caps["visual_spec_validator"]["status"] == "active"
    assert caps["database"]["status"] == "boundary_only"
    assert caps["ai_analysis"]["status"] == "disabled"
    assert caps["authentication"]["status"] == "not_configured"

    auth_resp = await client.get("/api/v1/auth/status")
    assert auth_resp.status_code == 200
    auth_body = auth_resp.json()
    assert auth_body["auth_authority"] == "supabase_auth"
    assert auth_body["live_auth_enabled"] is False
    assert auth_body["google_oauth_enabled"] is False
    assert auth_body["backend_endpoints"]["me"] == "/api/v1/auth/me"
    assert auth_body["backend_endpoints"]["permissions"] == "/api/v1/auth/permissions"


async def test_visual_spec_validate_endpoint(client: AsyncClient) -> None:
    valid_payload = {
        "spec": {
            "id": "p1",
            "schema_version": "visual-spec-v1",
            "title": "Demo",
            "route": "/demo",
            "root": {
                "id": "root",
                "type": "page",
                "children": [
                    {"id": "btn", "type": "button", "target_node_id": "hdr"},
                    {"id": "hdr", "type": "heading", "props": {"text": "Title", "level": 2}},
                ],
            },
        }
    }
    ok = await client.post("/api/v1/visual-specs/validate", json=valid_payload)
    assert ok.status_code == 200
    assert ok.json()["valid"] is True
    assert ok.json()["node_count"] == 3

    bad = await client.post(
        "/api/v1/visual-specs/validate",
        json={"spec": {"schema_version": "wrong", "root": {"id": "r", "type": "card"}}},
    )
    assert bad.status_code == 200
    assert bad.json()["valid"] is False
    assert len(bad.json()["errors"]) >= 1


async def test_cors_and_error_envelopes(client: AsyncClient) -> None:
    preflight_ok = await client.options(
        "/api/v1/health/live",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert preflight_ok.headers.get("access-control-allow-origin") == "http://localhost:3000"

    preflight_denied = await client.options(
        "/api/v1/health/live",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert preflight_denied.headers.get("access-control-allow-origin") is None

    not_found = await client.get("/api/v1/does-not-exist")
    assert not_found.status_code == 404
    assert not_found.json()["code"] == "NOT_FOUND"
    assert not_found.json()["request_id"]

    validation_err = await client.post("/api/v1/visual-specs/validate", json={"wrong": 1})
    assert validation_err.status_code == 422
    assert validation_err.json()["code"] == "VALIDATION_ERROR"
    assert validation_err.json()["details"]

    too_large = await client.post(
        "/api/v1/visual-specs/validate",
        content=b"{}",
        headers={"Content-Length": "99999999"},
    )
    assert too_large.status_code == 413
    assert too_large.json()["code"] == "PAYLOAD_TOO_LARGE"


async def test_unhandled_exception_does_not_leak_traceback() -> None:
    app = create_app(Settings(app_env="test", database_url=None, _env_file=None))  # type: ignore[call-arg]

    @app.get("/_boom")
    async def boom() -> None:
        raise RuntimeError("secret-internal-database-password")

    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        resp = await ac.get("/_boom")
    assert resp.status_code == 500
    assert resp.json()["code"] == "INTERNAL_ERROR"
    assert "secret-internal-database-password" not in resp.text
    assert "Traceback" not in resp.text


@pytest.mark.postgres
async def test_live_postgresql_ping_when_configured() -> None:
    test_dsn = os.getenv("TEST_DATABASE_URL", "").strip()
    if not test_dsn:
        pytest.skip("TEST_DATABASE_URL not configured; live PostgreSQL test blocked.")
    settings = Settings(app_env="test", database_url=SecretStr(test_dsn), _env_file=None)  # type: ignore[call-arg]
    manager = DatabaseManager(settings)
    try:
        result = await manager.ping()
        assert result.status == "ready"
    finally:
        await manager.dispose()
