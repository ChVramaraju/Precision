"""Stateless contract endpoints active in Milestone 1."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.dependencies import get_visual_spec_service_dep
from app.schemas.domain import VisualSpecValidationRequest, VisualSpecValidationResponse
from app.services.visual_spec_service import VisualSpecService

router = APIRouter(prefix="/visual-specs", tags=["contracts"])


@router.post(
    "/validate",
    response_model=VisualSpecValidationResponse,
    summary="Validate a visual-spec-v1 JSON payload",
)
async def validate_visual_spec(
    payload: VisualSpecValidationRequest,
    service: Annotated[VisualSpecService, Depends(get_visual_spec_service_dep)],
) -> VisualSpecValidationResponse:
    return service.validate(payload)
