"""Root router mounting unversioned probes and versioned API routes."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.endpoints.health import infra_router
from app.api.v1.router import api_v1_router


def build_root_router(*, api_v1_prefix: str) -> APIRouter:
    router = APIRouter()
    router.include_router(infra_router)
    router.include_router(api_v1_router, prefix=api_v1_prefix)
    return router
