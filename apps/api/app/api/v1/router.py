"""Version 1 API router aggregation."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.contracts import router as contracts_router
from app.api.v1.endpoints.health import v1_health_router
from app.api.v1.endpoints.precision import router as precision_router
from app.api.v1.endpoints.stage3 import router as stage3_router

api_v1_router = APIRouter()
api_v1_router.include_router(v1_health_router)
api_v1_router.include_router(auth_router)
api_v1_router.include_router(contracts_router)
api_v1_router.include_router(precision_router)
api_v1_router.include_router(stage3_router)
