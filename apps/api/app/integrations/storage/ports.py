"""Object storage protocol and honest unconfigured adapter."""

from __future__ import annotations

from typing import Protocol

from app.core.errors import IntegrationNotConfiguredError


class ObjectStoragePort(Protocol):
    """Port for server-side file and export storage."""

    async def put_bytes(self, *, key: str, content: bytes, content_type: str) -> str: ...

    async def get_signed_download_url(self, *, key: str, expires_seconds: int) -> str: ...


class UnconfiguredObjectStorage:
    """Explicit unconfigured adapter — never fakes uploads or download URLs."""

    async def put_bytes(self, *, key: str, content: bytes, content_type: str) -> str:
        _ = (key, content, content_type)
        raise IntegrationNotConfiguredError("Object storage")

    async def get_signed_download_url(self, *, key: str, expires_seconds: int) -> str:
        _ = (key, expires_seconds)
        raise IntegrationNotConfiguredError("Object storage")
