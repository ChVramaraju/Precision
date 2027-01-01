"""Integration tests for Supabase Auth endpoints, JWT enforcement, and workspace isolation.

Uses deterministic mocked JWKS responses and in-memory repository test doubles.
These tests DO NOT verify live Google OAuth or real Supabase/PostgreSQL infrastructure.
"""

from __future__ import annotations

import json
import time
import uuid
from datetime import UTC, datetime
from typing import Any

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from httpx import ASGITransport, AsyncClient
from jwt.algorithms import RSAAlgorithm

from app.core.config import Settings
from app.core.dependencies import (
    get_auth_audit_repository_dep,
    get_auth_profile_repository_dep,
    get_jwt_verifier_dep,
)
from app.core.supabase_jwt import AsyncJwksCache, SupabaseJwtVerifier
from app.domain.auth_policy import WorkspaceRole
from app.main import create_app
from app.repositories.auth_ports import AuthAuditEventRecord, ProfileUpdateData
from app.schemas.auth import UserPreferencesDTO, UserProfileResponse, WorkspaceMembershipDTO

pytestmark = pytest.mark.integration

SUPABASE_URL = "https://mockproj.supabase.co"
ISSUER = f"{SUPABASE_URL}/auth/v1"
JWKS_URL = f"{ISSUER}/.well-known/jwks.json"


class InMemoryAuthProfileRepo:
    """MOCKED test double simulating nikhil/db UserProfile & WorkspaceMembership storage."""

    def __init__(self, alice_id: str, bob_id: str) -> None:
        self._memberships: dict[str, list[WorkspaceMembershipDTO]] = {
            alice_id: [
                WorkspaceMembershipDTO(
                    workspace_id="ws-alice",
                    workspace_name="Alice Workspace",
                    workspace_slug="alice-ws",
                    role=WorkspaceRole.OWNER,
                )
            ],
            bob_id: [
                WorkspaceMembershipDTO(
                    workspace_id="ws-bob",
                    workspace_name="Bob Workspace",
                    workspace_slug="bob-ws",
                    role=WorkspaceRole.OWNER,
                )
            ],
        }
        self._profiles: dict[str, UserProfileResponse] = {
            alice_id: UserProfileResponse(
                user_id=alice_id,
                email="alice@precision.example",
                email_verified=True,
                display_name="Alice",
                avatar_url=None,
                preferences=UserPreferencesDTO(),
                updated_at=datetime.now(tz=UTC),
            )
        }

    @property
    def is_backed(self) -> bool:
        return True

    async def ensure_provisioned(self, *, user_id: str, email: str | None) -> None:
        _ = (user_id, email)

    async def get_memberships(self, *, user_id: str) -> list[WorkspaceMembershipDTO]:
        return self._memberships.get(user_id, [])

    async def get_membership_role(self, *, user_id: str, workspace_id: str) -> WorkspaceRole | None:
        for item in self._memberships.get(user_id, []):
            if item.workspace_id == workspace_id:
                return item.role
        return None

    async def get_profile(
        self, *, user_id: str, email: str | None, email_verified: bool
    ) -> UserProfileResponse | None:
        _ = (email, email_verified)
        return self._profiles.get(user_id)

    async def update_profile(
        self,
        *,
        user_id: str,
        email: str | None,
        email_verified: bool,
        patch: ProfileUpdateData,
    ) -> UserProfileResponse:
        existing = self._profiles[user_id]
        prefs = existing.preferences.model_copy(
            update={
                k: v
                for k, v in {
                    "theme": patch.theme,
                    "locale": patch.locale,
                    "email_notifications": patch.email_notifications,
                }.items()
                if v is not None
            }
        )
        updated = existing.model_copy(
            update={
                "email": email,
                "email_verified": email_verified,
                "display_name": patch.display_name or existing.display_name,
                "avatar_url": patch.avatar_url
                if patch.avatar_url is not None
                else existing.avatar_url,
                "preferences": prefs,
                "updated_at": datetime.now(tz=UTC),
            }
        )
        self._profiles[user_id] = updated
        return updated


class InMemoryAuthAuditRepo:
    """MOCKED test double capturing audit events without raw token data."""

    def __init__(self) -> None:
        self.events: list[AuthAuditEventRecord] = []

    async def record(self, event: AuthAuditEventRecord) -> bool:
        self.events.append(event)
        return True


def _make_keypair_and_token(
    user_id: str, *, provider: str = "google"
) -> tuple[dict[str, Any], str]:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    jwk = json.loads(RSAAlgorithm.to_jwk(private_key.public_key()))
    jwk["kid"] = "integration-kid-1"
    jwk["use"] = "sig"
    jwk["alg"] = "RS256"
    now = int(time.time())
    token = jwt.encode(
        {
            "sub": user_id,
            "iss": ISSUER,
            "aud": "authenticated",
            "iat": now - 5,
            "exp": now + 600,
            "role": "authenticated",
            "email": "alice@precision.example",
            "email_confirmed_at": "2026-12-31T10:00:00Z",
            "app_metadata": {"provider": provider},
            "session_id": str(uuid.uuid4()),
        },
        private_key,
        algorithm="RS256",
        headers={"kid": "integration-kid-1"},
    )
    return jwk, token


async def test_unconfigured_auth_routes_fail_closed(client: AsyncClient) -> None:
    status_resp = await client.get("/api/v1/auth/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "not_configured"
    assert status_resp.json()["persistence_mode"] == "boundary_only"

    for method, path in (
        ("GET", "/api/v1/auth/me"),
        ("GET", "/api/v1/auth/session"),
        ("GET", "/api/v1/auth/profile"),
        ("PATCH", "/api/v1/auth/profile"),
        ("GET", "/api/v1/auth/permissions"),
        ("POST", "/api/v1/auth/logout"),
    ):
        resp = await client.request(method, path, json={} if method == "PATCH" else None)
        assert resp.status_code == 501
        assert resp.json()["code"] == "INTEGRATION_NOT_CONFIGURED"


async def test_authenticated_flows_rbac_isolation_and_profile_updates() -> None:
    alice_id = str(uuid.uuid4())
    bob_id = str(uuid.uuid4())
    alice_jwk, alice_token = _make_keypair_and_token(alice_id, provider="google")
    # Re-use same keypair by creating Bob's token signed separately with a 2nd JWK.
    bob_jwk, bob_token = _make_keypair_and_token(bob_id, provider="email")
    bob_jwk["kid"] = "integration-kid-2"
    bob_key_header_fixed = jwt.get_unverified_header(bob_token)
    _ = bob_key_header_fixed

    # Rebuild Bob's token cleanly with kid-2 via same helper pattern.
    bob_priv = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    bob_jwk = json.loads(RSAAlgorithm.to_jwk(bob_priv.public_key()))
    bob_jwk["kid"] = "integration-kid-2"
    bob_jwk["use"] = "sig"
    bob_jwk["alg"] = "RS256"
    now = int(time.time())
    bob_token = jwt.encode(
        {
            "sub": bob_id,
            "iss": ISSUER,
            "aud": "authenticated",
            "iat": now - 5,
            "exp": now + 600,
            "role": "authenticated",
            "email": "bob@precision.example",
            "email_confirmed_at": "2026-12-31T10:00:00Z",
            "app_metadata": {"provider": "email"},
        },
        bob_priv,
        algorithm="RS256",
        headers={"kid": "integration-kid-2"},
    )

    settings = Settings(
        app_env="test",
        auth_live_enabled=True,
        google_oauth_enabled=True,
        supabase_url=SUPABASE_URL,
        _env_file=None,  # type: ignore[call-arg]
    )
    app = create_app(settings)

    jwks_client = httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda _req: httpx.Response(200, json={"keys": [alice_jwk, bob_jwk]})
        )
    )
    verifier = SupabaseJwtVerifier(
        settings=settings,
        jwks_cache=AsyncJwksCache(jwks_url=JWKS_URL, http_client=jwks_client),
    )
    profile_repo = InMemoryAuthProfileRepo(alice_id, bob_id)
    audit_repo = InMemoryAuthAuditRepo()

    app.dependency_overrides[get_jwt_verifier_dep] = lambda: verifier
    app.dependency_overrides[get_auth_profile_repository_dep] = lambda: profile_repo
    app.dependency_overrides[get_auth_audit_repository_dep] = lambda: audit_repo

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        # Missing bearer token -> 401
        assert (await ac.get("/api/v1/auth/me")).status_code == 401

        alice_headers = {"Authorization": f"Bearer {alice_token}"}
        bob_headers = {"Authorization": f"Bearer {bob_token}"}

        # /status truthful
        st = await ac.get("/api/v1/auth/status")
        assert st.status_code == 200
        assert st.json()["status"] == "active"
        assert st.json()["google_oauth_enabled"] is True

        # /me & /session never echo raw JWT
        me = await ac.get("/api/v1/auth/me", headers=alice_headers)
        assert me.status_code == 200
        assert me.json()["user_id"] == alice_id
        assert me.json()["provider"] == "google"
        assert me.json()["workspaces"][0]["workspace_id"] == "ws-alice"
        assert alice_token not in me.text

        sess = await ac.get("/api/v1/auth/session", headers=alice_headers)
        assert sess.status_code == 200
        assert sess.json()["authenticated"] is True
        assert alice_token not in sess.text

        # Profile read/update + mass-assignment guard
        prof = await ac.get("/api/v1/auth/profile", headers=alice_headers)
        assert prof.status_code == 200
        assert prof.json()["display_name"] == "Alice"

        bad_patch = await ac.patch(
            "/api/v1/auth/profile",
            headers=alice_headers,
            json={"display_name": "Alice", "role": "OWNER"},
        )
        assert bad_patch.status_code == 422

        bad_avatar = await ac.patch(
            "/api/v1/auth/profile",
            headers=alice_headers,
            json={"avatar_url": "javascript:alert(1)"},
        )
        assert bad_avatar.status_code == 422

        blank_name = await ac.patch(
            "/api/v1/auth/profile",
            headers=alice_headers,
            json={"display_name": "   "},
        )
        assert blank_name.status_code == 422

        blank_locale = await ac.patch(
            "/api/v1/auth/profile",
            headers=alice_headers,
            json={"locale": " "},
        )
        assert blank_locale.status_code == 422

        good_patch = await ac.patch(
            "/api/v1/auth/profile",
            headers=alice_headers,
            json={"display_name": "Alice R.", "theme": "dark"},
        )
        assert good_patch.status_code == 200
        assert good_patch.json()["display_name"] == "Alice R."
        assert good_patch.json()["preferences"]["theme"] == "dark"

        # Workspace permissions + cross-workspace isolation
        alice_perms = await ac.get(
            "/api/v1/auth/permissions?workspace_id=ws-alice", headers=alice_headers
        )
        assert alice_perms.status_code == 200
        assert alice_perms.json()["role"] == "OWNER"
        assert "workspace:settings:write" in alice_perms.json()["permissions"]

        bob_denied = await ac.get(
            "/api/v1/auth/permissions?workspace_id=ws-alice", headers=bob_headers
        )
        assert bob_denied.status_code == 403
        assert bob_denied.json()["code"] == "FORBIDDEN"

        # Logout records audit event
        logout_resp = await ac.post("/api/v1/auth/logout", headers=alice_headers)
        assert logout_resp.status_code == 200
        assert logout_resp.json()["audit_recorded"] is True
        event_types = [e.event_type for e in audit_repo.events]
        assert event_types == ["PROFILE_UPDATED", "LOGOUT_REQUESTED"]
