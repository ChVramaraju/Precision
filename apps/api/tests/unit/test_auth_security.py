"""Unit tests for Supabase JWT validation, JWKS caching/rotation, and config security."""

from __future__ import annotations

import json
import secrets
import time
import uuid
from typing import Any

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from jwt.algorithms import ECAlgorithm, RSAAlgorithm
from pydantic import SecretStr, ValidationError

from app.core.config import Settings
from app.core.errors import AuthenticationError
from app.core.supabase_jwt import AsyncJwksCache, SupabaseJwtVerifier

TEST_SUPABASE_URL = "https://exampleproj.supabase.co"
TEST_ISSUER = f"{TEST_SUPABASE_URL}/auth/v1"
TEST_JWKS_URL = f"{TEST_ISSUER}/.well-known/jwks.json"


def _make_rsa_jwk(kid: str) -> tuple[Any, dict[str, Any]]:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    jwk = json.loads(RSAAlgorithm.to_jwk(private_key.public_key()))
    jwk["kid"] = kid
    jwk["use"] = "sig"
    jwk["alg"] = "RS256"
    return private_key, jwk


def _make_ec_jwk(kid: str) -> tuple[Any, dict[str, Any]]:
    private_key = ec.generate_private_key(ec.SECP256R1())
    jwk = json.loads(ECAlgorithm.to_jwk(private_key.public_key()))
    jwk["kid"] = kid
    jwk["use"] = "sig"
    jwk["alg"] = "ES256"
    return private_key, jwk


def _make_claims(**overrides: Any) -> dict[str, Any]:
    now = int(time.time())
    claims: dict[str, Any] = {
        "sub": str(uuid.uuid4()),
        "iss": TEST_ISSUER,
        "aud": "authenticated",
        "iat": now - 5,
        "exp": now + 300,
        "role": "authenticated",
        "email": "user@precision.example",
        "email_confirmed_at": "2026-12-31T10:00:00Z",
        "app_metadata": {"provider": "google"},
        "session_id": str(uuid.uuid4()),
    }
    claims.update(overrides)
    return claims


def _build_verifier(
    jwks_keys: list[dict[str, Any]],
    *,
    algorithms: list[str] | None = None,
    jwt_secret: str | None = None,
) -> SupabaseJwtVerifier:
    settings = Settings(
        app_env="test",
        auth_live_enabled=True,
        supabase_url=TEST_SUPABASE_URL,
        supabase_jwt_algorithms=algorithms or ["RS256", "ES256"],
        supabase_jwt_secret=SecretStr(jwt_secret) if jwt_secret else None,
        _env_file=None,  # type: ignore[call-arg]
    )

    def handler(request: httpx.Request) -> httpx.Response:
        assert str(request.url) == TEST_JWKS_URL
        return httpx.Response(200, json={"keys": jwks_keys})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    cache = AsyncJwksCache(jwks_url=TEST_JWKS_URL, cache_ttl_seconds=300, http_client=client)
    return SupabaseJwtVerifier(settings=settings, jwks_cache=cache)


async def test_valid_rs256_and_es256_tokens() -> None:
    rsa_priv, rsa_jwk = _make_rsa_jwk("kid-rsa-1")
    ec_priv, ec_jwk = _make_ec_jwk("kid-ec-1")
    verifier = _build_verifier([rsa_jwk, ec_jwk])

    user_id = str(uuid.uuid4())
    rsa_tok = jwt.encode(
        _make_claims(sub=user_id), rsa_priv, algorithm="RS256", headers={"kid": "kid-rsa-1"}
    )
    identity_rsa = await verifier.verify_access_token(rsa_tok)
    assert identity_rsa.user_id == user_id
    assert identity_rsa.provider == "google"
    assert identity_rsa.email_verified is True

    ec_tok = jwt.encode(
        _make_claims(sub=user_id, app_metadata={"provider": "email"}),
        ec_priv,
        algorithm="ES256",
        headers={"kid": "kid-ec-1"},
    )
    identity_ec = await verifier.verify_access_token(ec_tok)
    assert identity_ec.user_id == user_id
    assert identity_ec.provider == "email"


async def test_jwks_key_rotation_refreshes_on_unknown_kid() -> None:
    old_priv, old_jwk = _make_rsa_jwk("kid-old")
    new_priv, new_jwk = _make_rsa_jwk("kid-new")
    state = {"keys": [old_jwk], "calls": 0}

    settings = Settings(
        app_env="test",
        auth_live_enabled=True,
        supabase_url=TEST_SUPABASE_URL,
        _env_file=None,  # type: ignore[call-arg]
    )

    def handler(_request: httpx.Request) -> httpx.Response:
        state["calls"] = int(state["calls"]) + 1  # type: ignore[arg-type]
        return httpx.Response(200, json={"keys": state["keys"]})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    cache = AsyncJwksCache(jwks_url=TEST_JWKS_URL, cache_ttl_seconds=300, http_client=client)
    # Simulate old key fetched earlier (> 5s cooldown ago)
    old_tok = jwt.encode(_make_claims(), old_priv, algorithm="RS256", headers={"kid": "kid-old"})
    verifier = SupabaseJwtVerifier(settings=settings, jwks_cache=cache)
    await verifier.verify_access_token(old_tok)
    assert state["calls"] == 1

    # Rotate key and push clock past 5s refresh cooldown
    state["keys"] = [new_jwk]
    cache._fetched_at -= 10.0
    new_tok = jwt.encode(_make_claims(), new_priv, algorithm="RS256", headers={"kid": "kid-new"})
    identity = await verifier.verify_access_token(new_tok)
    assert identity.role == "authenticated"
    assert state["calls"] == 2


async def test_rejects_invalid_expired_wrong_issuer_audience_role_and_alg() -> None:
    rsa_priv, rsa_jwk = _make_rsa_jwk("kid-1")
    attacker_priv, _attacker_jwk = _make_rsa_jwk("kid-1")
    verifier = _build_verifier([rsa_jwk])

    invalid_tokens = [
        "not-a-jwt",
        jwt.encode(_make_claims(), "", algorithm="none"),
        jwt.encode(
            _make_claims(),
            secrets.token_hex(32),
            algorithm="HS256",
            headers={"kid": "kid-1"},
        ),
        jwt.encode(_make_claims(), attacker_priv, algorithm="RS256", headers={"kid": "kid-1"}),
        jwt.encode(
            _make_claims(exp=int(time.time()) - 120),
            rsa_priv,
            algorithm="RS256",
            headers={"kid": "kid-1"},
        ),
        jwt.encode(
            _make_claims(iat=int(time.time()) + 120),
            rsa_priv,
            algorithm="RS256",
            headers={"kid": "kid-1"},
        ),
        jwt.encode(
            _make_claims(iss="https://other-project.supabase.co/auth/v1"),
            rsa_priv,
            algorithm="RS256",
            headers={"kid": "kid-1"},
        ),
        jwt.encode(
            _make_claims(aud="wrong-audience"),
            rsa_priv,
            algorithm="RS256",
            headers={"kid": "kid-1"},
        ),
        jwt.encode(
            _make_claims(sub="not-a-uuid"),
            rsa_priv,
            algorithm="RS256",
            headers={"kid": "kid-1"},
        ),
        jwt.encode(
            _make_claims(role="anon"),
            rsa_priv,
            algorithm="RS256",
            headers={"kid": "kid-1"},
        ),
    ]

    for bad_token in invalid_tokens:
        with pytest.raises(AuthenticationError):
            await verifier.verify_access_token(bad_token)

    missing_sub_claims = _make_claims()
    del missing_sub_claims["sub"]
    missing_sub_tok = jwt.encode(
        missing_sub_claims, rsa_priv, algorithm="RS256", headers={"kid": "kid-1"}
    )
    with pytest.raises(AuthenticationError):
        await verifier.verify_access_token(missing_sub_tok)


def test_supabase_auth_settings_guards() -> None:
    with pytest.raises(ValidationError):
        Settings(app_env="development", auth_live_enabled=True, _env_file=None)  # type: ignore[call-arg]

    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            auth_live_enabled=True,
            supabase_url="http://insecure.supabase.co",
            cors_origins=["https://app.precision.example"],
            _env_file=None,  # type: ignore[call-arg]
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="development",
            google_oauth_enabled=True,
            auth_live_enabled=False,
            _env_file=None,  # type: ignore[call-arg]
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="development",
            supabase_jwt_algorithms=["HS256"],
            _env_file=None,  # type: ignore[call-arg]
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="development",
            supabase_jwt_algorithms=["none"],
            _env_file=None,  # type: ignore[call-arg]
        )
