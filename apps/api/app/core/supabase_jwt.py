"""Async Supabase Auth JWT verifier supporting JWKS (RS256/ES256) and rotation.

Security guarantees:
- Cryptographically verifies signatures via PyJWT + cryptography (never trusts decoded claims).
- Explicitly rejects alg="none" and any algorithm outside the configured allowlist.
- Validates issuer (iss), audience (aud), expiry (exp), issued-at (iat), UUID subject (sub),
  and authenticated role (rejects anon/service tokens on user-protected routes).
- Caches JWKS asynchronously with TTL and rate-limited refresh on unknown kid (rotation safety).
- Never logs raw tokens, authorization headers, or JWKS secret data.
"""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

import httpx
import jwt
from jwt.algorithms import ECAlgorithm, RSAAlgorithm

from app.core.config import Settings
from app.core.errors import AuthenticationError, DependencyUnavailableError

_ALLOWED_ASYMMETRIC_ALGS = frozenset({"RS256", "ES256"})
_REQUIRED_CLAIMS = ["exp", "iat", "iss", "aud", "sub"]
_MIN_REFRESH_COOLDOWN_SECONDS = 5.0
_MAX_IAT_SKEW_SECONDS = 10


@dataclass(frozen=True, slots=True)
class SupabaseIdentity:
    """Verified caller identity derived exclusively from a validated Supabase JWT."""

    user_id: str
    email: str | None
    email_verified: bool
    provider: str
    aal: str | None
    session_id: str | None
    role: str
    issued_at: datetime
    expires_at: datetime


class AsyncJwksCache:
    """Thread-safe async JWKS cache with TTL and bounded rotation refresh."""

    def __init__(
        self,
        *,
        jwks_url: str,
        cache_ttl_seconds: int = 300,
        timeout_seconds: float = 5.0,
        http_client: httpx.AsyncClient | None = None,
    ) -> None:
        self._jwks_url = jwks_url
        self._cache_ttl_seconds = cache_ttl_seconds
        self._timeout_seconds = timeout_seconds
        self._http_client = http_client
        self._lock = asyncio.Lock()
        self._keys: dict[str, Any] = {}
        self._fetched_at: float = 0.0

    def _parse_jwks(self, payload: dict[str, Any]) -> dict[str, Any]:
        raw_keys = payload.get("keys")
        if not isinstance(raw_keys, list):
            raise DependencyUnavailableError("Identity provider JWKS document is malformed.")
        parsed: dict[str, Any] = {}
        for jwk in raw_keys:
            if not isinstance(jwk, dict):
                continue
            kid = jwk.get("kid")
            kty = jwk.get("kty")
            use = jwk.get("use")
            if not isinstance(kid, str) or not kid.strip():
                continue
            if use is not None and use != "sig":
                continue
            if kty == "RSA":
                parsed[kid] = RSAAlgorithm.from_jwk(json.dumps(jwk))
            elif kty == "EC":
                parsed[kid] = ECAlgorithm.from_jwk(json.dumps(jwk))
        return parsed

    async def _fetch_jwks(self) -> dict[str, Any]:
        try:
            if self._http_client is not None:
                resp = await self._http_client.get(self._jwks_url, timeout=self._timeout_seconds)
            else:
                async with httpx.AsyncClient(timeout=self._timeout_seconds) as client:
                    resp = await client.get(self._jwks_url)
            resp.raise_for_status()
            payload = resp.json()
            if not isinstance(payload, dict):
                raise DependencyUnavailableError("Identity provider JWKS response was invalid.")
            return self._parse_jwks(payload)
        except DependencyUnavailableError:
            raise
        except (httpx.HTTPError, ValueError) as exc:
            raise DependencyUnavailableError(
                "Unable to retrieve identity provider signing keys."
            ) from exc

    async def get_signing_key(self, kid: str) -> Any | None:
        """Resolve a public signing key by kid, refreshing once if unknown and past cooldown."""
        now = time.monotonic()
        if self._keys and (now - self._fetched_at) < self._cache_ttl_seconds:
            cached = self._keys.get(kid)
            if cached is not None:
                return cached

        async with self._lock:
            now = time.monotonic()
            cache_fresh = bool(self._keys) and (now - self._fetched_at) < self._cache_ttl_seconds
            if cache_fresh and kid in self._keys:
                return self._keys[kid]

            cooldown_ok = (now - self._fetched_at) >= _MIN_REFRESH_COOLDOWN_SECONDS
            if not self._keys or not cache_fresh or cooldown_ok:
                refreshed = await self._fetch_jwks()
                self._keys = refreshed
                self._fetched_at = time.monotonic()
            return self._keys.get(kid)


def _validate_uuid_subject(raw_sub: object) -> str:
    if not isinstance(raw_sub, str) or not raw_sub.strip():
        raise AuthenticationError("Access token is missing a valid subject claim.")
    try:
        return str(uuid.UUID(raw_sub.strip()))
    except ValueError as exc:
        raise AuthenticationError("Access token subject claim is malformed.") from exc


def _extract_email_verified(claims: dict[str, Any]) -> bool:
    if claims.get("email_confirmed_at"):
        return True
    user_meta = claims.get("user_metadata")
    return bool(isinstance(user_meta, dict) and user_meta.get("email_verified") is True)


def _extract_provider(claims: dict[str, Any]) -> str:
    app_meta = claims.get("app_metadata")
    if isinstance(app_meta, dict):
        provider = app_meta.get("provider")
        if isinstance(provider, str) and provider.strip():
            return provider.strip().lower()
    return "email"


class SupabaseJwtVerifier:
    """Validates Supabase Auth access tokens strictly according to project settings."""

    def __init__(
        self,
        *,
        settings: Settings,
        jwks_cache: AsyncJwksCache | None = None,
    ) -> None:
        self._settings = settings
        self._issuer = settings.effective_supabase_jwt_issuer()
        self._audience = settings.supabase_jwt_audience
        self._algorithms = tuple(settings.supabase_jwt_algorithms)
        self._jwks_cache = jwks_cache
        if self._jwks_cache is None:
            jwks_url = settings.effective_supabase_jwks_url()
            if jwks_url and any(a in _ALLOWED_ASYMMETRIC_ALGS for a in self._algorithms):
                self._jwks_cache = AsyncJwksCache(
                    jwks_url=jwks_url,
                    cache_ttl_seconds=settings.supabase_jwks_cache_ttl_seconds,
                    timeout_seconds=settings.supabase_jwks_timeout_seconds,
                )

    async def verify_access_token(self, token: str) -> SupabaseIdentity:
        """Cryptographically verify a Supabase JWT and return a verified SupabaseIdentity."""
        cleaned = token.strip()
        if not cleaned or cleaned.count(".") != 2:
            raise AuthenticationError("Malformed access token.")
        if not self._issuer:
            raise DependencyUnavailableError("Supabase JWT issuer is not configured.")

        try:
            header = jwt.get_unverified_header(cleaned)
        except jwt.PyJWTError as exc:
            raise AuthenticationError("Malformed access token header.") from exc

        alg = header.get("alg")
        if not isinstance(alg, str) or alg.lower() == "none" or alg not in self._algorithms:
            raise AuthenticationError("Access token signing algorithm is not allowed.")

        if alg in _ALLOWED_ASYMMETRIC_ALGS:
            kid = header.get("kid")
            if not isinstance(kid, str) or not kid.strip():
                raise AuthenticationError("Access token is missing a signing key identifier.")
            if self._jwks_cache is None:
                raise DependencyUnavailableError("JWKS verifier is not configured.")
            signing_key = await self._jwks_cache.get_signing_key(kid)
            if signing_key is None:
                raise AuthenticationError("Access token signing key was not recognized.")
        else:
            secret = self._settings.supabase_jwt_secret
            if secret is None or not secret.get_secret_value().strip():
                raise DependencyUnavailableError("Symmetric JWT verification secret is missing.")
            signing_key = secret.get_secret_value()

        try:
            claims: dict[str, Any] = jwt.decode(
                cleaned,
                key=signing_key,
                algorithms=[alg],
                issuer=self._issuer,
                audience=self._audience,
                leeway=_MAX_IAT_SKEW_SECONDS,
                options={
                    "require": _REQUIRED_CLAIMS,
                    "verify_signature": True,
                    "verify_exp": True,
                    "verify_iat": True,
                    "verify_iss": True,
                    "verify_aud": True,
                },
            )
        except jwt.ExpiredSignatureError as exc:
            raise AuthenticationError("Access token has expired.") from exc
        except jwt.PyJWTError as exc:
            raise AuthenticationError("Access token verification failed.") from exc

        role = claims.get("role")
        if role != "authenticated":
            raise AuthenticationError("Access token role is not authorized for user endpoints.")

        sub = _validate_uuid_subject(claims.get("sub"))
        iat_raw = claims.get("iat")
        exp_raw = claims.get("exp")
        if not isinstance(iat_raw, (int, float)) or not isinstance(exp_raw, (int, float)):
            raise AuthenticationError("Access token timestamps are invalid.")
        if iat_raw > time.time() + _MAX_IAT_SKEW_SECONDS:
            raise AuthenticationError("Access token issued-at claim is in the future.")

        email_raw = claims.get("email")
        email = (
            email_raw.strip().lower() if isinstance(email_raw, str) and email_raw.strip() else None
        )
        aal_raw = claims.get("aal")
        aal = aal_raw.strip() if isinstance(aal_raw, str) and aal_raw.strip() else None
        sid_raw = claims.get("session_id")
        session_id = sid_raw.strip() if isinstance(sid_raw, str) and sid_raw.strip() else None

        return SupabaseIdentity(
            user_id=sub,
            email=email,
            email_verified=_extract_email_verified(claims),
            provider=_extract_provider(claims),
            aal=aal,
            session_id=session_id,
            role="authenticated",
            issued_at=datetime.fromtimestamp(iat_raw, tz=UTC),
            expires_at=datetime.fromtimestamp(exp_raw, tz=UTC),
        )
