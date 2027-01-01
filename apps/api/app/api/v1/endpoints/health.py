"""Health, readiness, and truthful system capability endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from app.core.dependencies import get_health_service_dep
from app.schemas.common import HealthResponse, ReadinessResponse, SystemStatusResponse
from app.services.health_service import HealthService

infra_router = APIRouter(tags=["health"])
v1_health_router = APIRouter(tags=["health"])


@infra_router.get(
    "/health",
    response_model=HealthResponse,
    summary="Process liveness check",
)
@infra_router.get(
    "/health/live",
    response_model=HealthResponse,
    summary="Process liveness probe",
)
@v1_health_router.get(
    "/health/live",
    response_model=HealthResponse,
    summary="Process liveness probe (v1)",
)
async def liveness(
    service: Annotated[HealthService, Depends(get_health_service_dep)],
) -> HealthResponse:
    return service.get_liveness()


@infra_router.get(
    "/health/ready",
    response_model=ReadinessResponse,
    summary="Dependency readiness probe",
    responses={
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "model": ReadinessResponse,
            "description": "One or more required dependencies are unconfigured or unavailable.",
        }
    },
)
@v1_health_router.get(
    "/health/ready",
    response_model=ReadinessResponse,
    summary="Dependency readiness probe (v1)",
    responses={
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "model": ReadinessResponse,
            "description": "One or more required dependencies are unconfigured or unavailable.",
        }
    },
)
async def readiness(
    response: Response,
    service: Annotated[HealthService, Depends(get_health_service_dep)],
) -> ReadinessResponse:
    report = await service.get_readiness()
    if report.status != "ready":
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return report


@v1_health_router.get(
    "/system/status",
    response_model=SystemStatusResponse,
    summary="Truthful runtime capability status",
)
async def system_status(
    service: Annotated[HealthService, Depends(get_health_service_dep)],
) -> SystemStatusResponse:
    return await service.get_system_status()
