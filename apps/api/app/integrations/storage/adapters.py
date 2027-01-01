"""Private object storage adapters (local dev filesystem, Supabase Storage, fail-closed)."""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
import time
from pathlib import Path

import httpx

from app.core.config import Settings
from app.core.errors import AuthorizationError, IntegrationNotConfiguredError, ValidationAppError
from app.integrations.storage.ports import ObjectStoragePort, UnconfiguredObjectStorage

ALLOWED_UPLOAD_MIME_TYPES: frozenset[str] = frozenset(
    {
        "text/plain",
        "text/markdown",
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "image/png",
        "image/jpeg",
        "image/webp",
    }
)

_SAFE_KEY_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9/_\-.]{0,510}$")


def sanitize_storage_key(key: str) -> str:
    """Validate and normalize a relative private object key (blocks path traversal)."""
    cleaned = key.strip()
    if (
        not cleaned
        or cleaned.startswith("/")
        or "\\" in cleaned
        or ":" in cleaned
        or ".." in cleaned.split("/")
        or not _SAFE_KEY_RE.match(cleaned)
    ):
        raise ValidationAppError("Invalid object storage key.")
    return cleaned


def validate_upload_bytes(*, filename: str, content_type: str, content: bytes, max_mb: int) -> str:
    """Verify upload size limit, allowed MIME type, and file magic bytes."""
    if not content:
        raise ValidationAppError("Uploaded file must not be empty.")
    max_bytes = max_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise ValidationAppError(f"Uploaded file exceeds maximum allowed size of {max_mb} MB.")

    normalized_mime = content_type.split(";", 1)[0].strip().lower()
    if normalized_mime not in ALLOWED_UPLOAD_MIME_TYPES:
        raise ValidationAppError(
            f"Unsupported file type '{normalized_mime}'. "
            "Allowed: PDF, DOCX, TXT, MD, PNG, JPEG, WEBP."
        )

    # Magic-byte signature inspection to reject disguised executables/scripts.
    if normalized_mime == "application/pdf" and not content.startswith(b"%PDF-"):
        raise ValidationAppError("File content does not match PDF signature (%PDF-).")
    if (
        normalized_mime == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        and not content.startswith(b"PK\x03\x04")
    ):
        raise ValidationAppError("File content does not match DOCX ZIP signature.")
    if normalized_mime == "image/png" and not content.startswith(b"\x89PNG\r\n\x1a\n"):
        raise ValidationAppError("File content does not match PNG signature.")
    if normalized_mime == "image/jpeg" and not content.startswith(b"\xff\xd8\xff"):
        raise ValidationAppError("File content does not match JPEG signature.")
    if normalized_mime == "image/webp" and not (
        content.startswith(b"RIFF") and content[8:12] == b"WEBP"
    ):
        raise ValidationAppError("File content does not match WEBP signature.")
    if normalized_mime in {"text/plain", "text/markdown"} and b"\x00" in content[:4096]:
        raise ValidationAppError("Text upload contains unexpected binary null bytes.")

    safe_name = Path(filename).name
    if not safe_name:
        raise ValidationAppError("Uploaded filename is required.")
    return normalized_mime


def sign_download_token(*, secret: str, key: str, expires_at: int) -> str:
    msg = f"{key}:{expires_at}".encode()
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def verify_download_token(*, secret: str, key: str, expires_at: int, token: str) -> None:
    if expires_at < int(time.time()):
        raise AuthorizationError("Signed download link has expired.")
    expected = sign_download_token(secret=secret, key=key, expires_at=expires_at)
    if not hmac.compare_digest(expected, token):
        raise AuthorizationError("Invalid signed download signature.")


class LocalPrivateObjectStorage:
    """Private filesystem object storage for local development and isolated testing.

    Files live strictly outside `public/` and are served only via short-lived
    HMAC-signed backend endpoints after workspace authorization checks.
    """

    def __init__(self, *, root_dir: Path, signing_secret: str) -> None:
        self._root = root_dir.resolve()
        self._root.mkdir(parents=True, exist_ok=True)
        self._signing_secret = signing_secret

    @property
    def provider_name(self) -> str:
        return "LOCAL_PRIVATE"

    @property
    def signing_secret(self) -> str:
        return self._signing_secret

    def _resolve_path(self, key: str) -> Path:
        safe = sanitize_storage_key(key)
        target = (self._root / safe).resolve()
        if self._root not in target.parents and target != self._root:
            raise ValidationAppError("Storage path escapes private storage root.")
        return target

    async def put_bytes(self, *, key: str, content: bytes, content_type: str) -> str:
        _ = content_type
        target = self._resolve_path(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_suffix(target.suffix + f".tmp-{secrets.token_hex(6)}")
        tmp.write_bytes(content)
        tmp.replace(target)
        return sanitize_storage_key(key)

    async def get_bytes(self, *, key: str) -> bytes:
        target = self._resolve_path(key)
        if not target.is_file():
            raise ValidationAppError("Stored object was not found.")
        return target.read_bytes()

    async def delete_object(self, *, key: str) -> None:
        target = self._resolve_path(key)
        if target.is_file():
            target.unlink()

    async def get_signed_download_url(self, *, key: str, expires_seconds: int) -> str:
        safe = sanitize_storage_key(key)
        ttl = max(30, min(expires_seconds, 3600))
        exp = int(time.time()) + ttl
        sig = sign_download_token(secret=self._signing_secret, key=safe, expires_at=exp)
        return f"/api/v1/storage/download?key={safe}&exp={exp}&sig={sig}"


class SupabaseObjectStorage:
    """Private Supabase Storage bucket REST adapter (server-side service key only)."""

    def __init__(self, *, supabase_url: str, service_role_key: str, bucket: str) -> None:
        self._base = supabase_url.rstrip("/")
        self._key = service_role_key
        self._bucket = bucket

    @property
    def provider_name(self) -> str:
        return "SUPABASE_STORAGE"

    def _headers(self, content_type: str | None = None) -> dict[str, str]:
        hdrs = {
            "Authorization": f"Bearer {self._key}",
            "apikey": self._key,
        }
        if content_type:
            hdrs["Content-Type"] = content_type
        return hdrs

    async def put_bytes(self, *, key: str, content: bytes, content_type: str) -> str:
        safe = sanitize_storage_key(key)
        url = f"{self._base}/storage/v1/object/{self._bucket}/{safe}"
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                content=content,
                headers={**self._headers(content_type), "x-upsert": "false"},
            )
            if resp.status_code >= 400:
                raise IntegrationNotConfiguredError(
                    "Supabase Storage upload",
                    message=f"Private bucket upload failed (HTTP {resp.status_code}).",
                )
        return safe

    async def get_bytes(self, *, key: str) -> bytes:
        safe = sanitize_storage_key(key)
        url = f"{self._base}/storage/v1/object/authenticated/{self._bucket}/{safe}"
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.get(url, headers=self._headers())
            if resp.status_code >= 400:
                raise ValidationAppError(
                    f"Could not fetch private object (HTTP {resp.status_code})."
                )
            return resp.content

    async def delete_object(self, *, key: str) -> None:
        safe = sanitize_storage_key(key)
        url = f"{self._base}/storage/v1/object/{self._bucket}/{safe}"
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.delete(url, headers=self._headers())
            if resp.status_code >= 400 and resp.status_code != 404:
                raise IntegrationNotConfiguredError(
                    "Supabase Storage delete",
                    message=f"Could not delete private object (HTTP {resp.status_code}).",
                )

    async def get_signed_download_url(self, *, key: str, expires_seconds: int) -> str:
        safe = sanitize_storage_key(key)
        ttl = max(30, min(expires_seconds, 3600))
        url = f"{self._base}/storage/v1/object/sign/{self._bucket}/{safe}"
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                url, json={"expiresIn": ttl}, headers=self._headers("application/json")
            )
            if resp.status_code >= 400:
                raise IntegrationNotConfiguredError(
                    "Supabase Storage signed URL",
                    message=f"Could not sign private download URL (HTTP {resp.status_code}).",
                )
            signed_path = str(resp.json().get("signedURL", ""))
            return (
                f"{self._base}/storage/v1{signed_path}"
                if signed_path.startswith("/")
                else signed_path
            )


def build_object_storage(settings: Settings) -> ObjectStoragePort:
    """Resolve the configured private ObjectStoragePort (defaults to fail-closed)."""
    if settings.object_storage_provider == "local":
        secret = (
            settings.storage_signing_secret.get_secret_value()
            if settings.storage_signing_secret
            else None
        )
        if not secret:
            if settings.app_env == "production":
                raise IntegrationNotConfiguredError(
                    "Object storage signing secret",
                    message="STORAGE_SIGNING_SECRET is required in production.",
                )
            # Ephemeral in-memory signing secret for local dev/test only (never persisted).
            secret = _EPHEMERAL_DEV_SIGNING_SECRET
        return LocalPrivateObjectStorage(
            root_dir=Path(settings.local_storage_dir),
            signing_secret=secret,
        )

    if (
        settings.object_storage_provider == "supabase"
        and settings.supabase_url
        and settings.supabase_service_role_key
    ):
        return SupabaseObjectStorage(
            supabase_url=settings.supabase_url,
            service_role_key=settings.supabase_service_role_key.get_secret_value(),
            bucket=settings.supabase_storage_bucket,
        )
    return UnconfiguredObjectStorage()


_EPHEMERAL_DEV_SIGNING_SECRET = secrets.token_urlsafe(32)
