"""Database-backed v1 REST endpoints for Precision workspaces and discovery domains.

All routes enforce centralized Supabase Auth JWT verification (`get_current_user`)
and fail closed with 501 when PostgreSQL (`DATABASE_URL`) is not configured.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.dependencies import get_current_user, get_precision_service_dep
from app.core.supabase_jwt import SupabaseIdentity
from app.schemas.common import ErrorEnvelope
from app.schemas.precision import (
    ActivityEventResponse,
    ArchitectureNodeCreateRequest,
    ArchitectureNodeResponse,
    ArchitectureNodeUpdateRequest,
    BlueprintCreateRequest,
    BlueprintVersionResponse,
    BriefCreateRequest,
    BriefResponse,
    BriefSectionResponse,
    BriefSectionUpdateRequest,
    ClarificationCreateRequest,
    ClarificationResponse,
    ClarificationUpdateRequest,
    DecisionCreateRequest,
    DecisionResponse,
    DecisionUpdateRequest,
    DeliverableCreateRequest,
    DeliverableResponse,
    DeliverableUpdateRequest,
    EntityVersionResponse,
    EvidenceSpanCreateRequest,
    EvidenceSpanResponse,
    ExportArtifactResponse,
    ExportCreateRequest,
    GapCreateRequest,
    GapResponse,
    GapUpdateRequest,
    ProjectBundleResponse,
    ProjectCreateRequest,
    ProjectResponse,
    ProjectUpdateRequest,
    RequirementCreateRequest,
    RequirementResponse,
    RequirementUpdateRequest,
    SourceFileCreateRequest,
    SourceFileResponse,
    SourceRequestCreateRequest,
    SourceRequestResponse,
    VersionCompareResponse,
    VersionRestoreRequest,
    VisualPreviewCreateRequest,
    VisualPreviewResponse,
    WorkspaceCreateRequest,
    WorkspaceMemberResponse,
    WorkspaceResponse,
    WorkspaceUpdateRequest,
)
from app.services.precision_service import PrecisionDomainService

router = APIRouter(tags=["precision"])

_RESPONSES: dict[int | str, dict[str, object]] = {
    401: {"model": ErrorEnvelope, "description": "Authentication required."},
    403: {"model": ErrorEnvelope, "description": "Workspace role lacks permission."},
    404: {"model": ErrorEnvelope, "description": "Resource not found or inaccessible."},
    409: {"model": ErrorEnvelope, "description": "Database uniqueness or constraint conflict."},
    422: {"model": ErrorEnvelope, "description": "Validation or domain invariant violation."},
    501: {"model": ErrorEnvelope, "description": "DATABASE_URL is not configured."},
}

SvcDep = Annotated[PrecisionDomainService, Depends(get_precision_service_dep)]
UserDep = Annotated[SupabaseIdentity, Depends(get_current_user)]


# --- Workspaces ---
@router.get("/workspaces", response_model=list[WorkspaceResponse], responses=_RESPONSES)
async def list_workspaces(user: UserDep, svc: SvcDep) -> list[WorkspaceResponse]:
    return await svc.list_workspaces(user)


@router.post(
    "/workspaces",
    response_model=WorkspaceResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_workspace(
    payload: WorkspaceCreateRequest, user: UserDep, svc: SvcDep
) -> WorkspaceResponse:
    return await svc.create_workspace(user, payload)


@router.get("/workspaces/{workspace_id}", response_model=WorkspaceResponse, responses=_RESPONSES)
async def get_workspace(workspace_id: str, user: UserDep, svc: SvcDep) -> WorkspaceResponse:
    return await svc.get_workspace(user, workspace_id)


@router.patch("/workspaces/{workspace_id}", response_model=WorkspaceResponse, responses=_RESPONSES)
async def update_workspace(
    workspace_id: str, payload: WorkspaceUpdateRequest, user: UserDep, svc: SvcDep
) -> WorkspaceResponse:
    return await svc.update_workspace(user, workspace_id, payload)


@router.get(
    "/workspaces/{workspace_id}/members",
    response_model=list[WorkspaceMemberResponse],
    responses=_RESPONSES,
)
async def list_workspace_members(
    workspace_id: str, user: UserDep, svc: SvcDep
) -> list[WorkspaceMemberResponse]:
    return await svc.list_workspace_members(user, workspace_id)


@router.get(
    "/workspaces/{workspace_id}/activity",
    response_model=list[ActivityEventResponse],
    responses=_RESPONSES,
)
async def list_workspace_activity(
    workspace_id: str,
    user: UserDep,
    svc: SvcDep,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[ActivityEventResponse]:
    return await svc.list_workspace_activity(user, workspace_id, limit=limit)


# --- Projects ---
@router.get(
    "/workspaces/{workspace_id}/projects",
    response_model=list[ProjectResponse],
    responses=_RESPONSES,
)
async def list_projects(workspace_id: str, user: UserDep, svc: SvcDep) -> list[ProjectResponse]:
    return await svc.list_projects(user, workspace_id)


@router.post(
    "/workspaces/{workspace_id}/projects",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_project(
    workspace_id: str, payload: ProjectCreateRequest, user: UserDep, svc: SvcDep
) -> ProjectResponse:
    return await svc.create_project(user, workspace_id, payload)


@router.get("/projects/{project_id}", response_model=ProjectResponse, responses=_RESPONSES)
async def get_project(project_id: str, user: UserDep, svc: SvcDep) -> ProjectResponse:
    return await svc.get_project(user, project_id)


@router.patch("/projects/{project_id}", response_model=ProjectResponse, responses=_RESPONSES)
async def update_project(
    project_id: str, payload: ProjectUpdateRequest, user: UserDep, svc: SvcDep
) -> ProjectResponse:
    return await svc.update_project(user, project_id, payload)


@router.delete(
    "/projects/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=_RESPONSES,
)
async def delete_project(project_id: str, user: UserDep, svc: SvcDep) -> None:
    await svc.delete_project(user, project_id)


@router.get(
    "/projects/{project_id}/bundle",
    response_model=ProjectBundleResponse,
    responses=_RESPONSES,
)
async def get_project_bundle(project_id: str, user: UserDep, svc: SvcDep) -> ProjectBundleResponse:
    return await svc.get_project_bundle(user, project_id)


@router.get(
    "/projects/{project_id}/activity",
    response_model=list[ActivityEventResponse],
    responses=_RESPONSES,
)
async def list_project_activity(
    project_id: str,
    user: UserDep,
    svc: SvcDep,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[ActivityEventResponse]:
    return await svc.list_project_activity(user, project_id, limit=limit)


# --- Source intake ---
@router.get(
    "/projects/{project_id}/source-requests",
    response_model=list[SourceRequestResponse],
    responses=_RESPONSES,
)
async def list_source_requests(
    project_id: str, user: UserDep, svc: SvcDep
) -> list[SourceRequestResponse]:
    return await svc.list_source_requests(user, project_id)


@router.post(
    "/projects/{project_id}/source-requests",
    response_model=SourceRequestResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_source_request(
    project_id: str, payload: SourceRequestCreateRequest, user: UserDep, svc: SvcDep
) -> SourceRequestResponse:
    return await svc.create_source_request(user, project_id, payload)


@router.get(
    "/projects/{project_id}/source-files",
    response_model=list[SourceFileResponse],
    responses=_RESPONSES,
)
async def list_source_files(
    project_id: str, user: UserDep, svc: SvcDep
) -> list[SourceFileResponse]:
    return await svc.list_source_files(user, project_id)


@router.post(
    "/projects/{project_id}/source-files",
    response_model=SourceFileResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_source_file(
    project_id: str, payload: SourceFileCreateRequest, user: UserDep, svc: SvcDep
) -> SourceFileResponse:
    return await svc.create_source_file(user, project_id, payload)


# --- Requirements & Evidence ---
@router.get(
    "/projects/{project_id}/requirements",
    response_model=list[RequirementResponse],
    responses=_RESPONSES,
)
async def list_requirements(
    project_id: str, user: UserDep, svc: SvcDep
) -> list[RequirementResponse]:
    return await svc.list_requirements(user, project_id)


@router.post(
    "/projects/{project_id}/requirements",
    response_model=RequirementResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_requirement(
    project_id: str, payload: RequirementCreateRequest, user: UserDep, svc: SvcDep
) -> RequirementResponse:
    return await svc.create_requirement(user, project_id, payload)


@router.patch(
    "/projects/{project_id}/requirements/{requirement_id}",
    response_model=RequirementResponse,
    responses=_RESPONSES,
)
async def update_requirement(
    project_id: str,
    requirement_id: str,
    payload: RequirementUpdateRequest,
    user: UserDep,
    svc: SvcDep,
) -> RequirementResponse:
    return await svc.update_requirement(user, project_id, requirement_id, payload)


@router.post(
    "/projects/{project_id}/requirements/{requirement_id}/evidence",
    response_model=EvidenceSpanResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def add_evidence_span(
    project_id: str,
    requirement_id: str,
    payload: EvidenceSpanCreateRequest,
    user: UserDep,
    svc: SvcDep,
) -> EvidenceSpanResponse:
    return await svc.add_evidence_span(user, project_id, requirement_id, payload)


# --- Gaps & Clarifications ---
@router.get("/projects/{project_id}/gaps", response_model=list[GapResponse], responses=_RESPONSES)
async def list_gaps(project_id: str, user: UserDep, svc: SvcDep) -> list[GapResponse]:
    return await svc.list_gaps(user, project_id)


@router.post(
    "/projects/{project_id}/gaps",
    response_model=GapResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_gap(
    project_id: str, payload: GapCreateRequest, user: UserDep, svc: SvcDep
) -> GapResponse:
    return await svc.create_gap(user, project_id, payload)


@router.patch(
    "/projects/{project_id}/gaps/{gap_id}",
    response_model=GapResponse,
    responses=_RESPONSES,
)
async def update_gap(
    project_id: str, gap_id: str, payload: GapUpdateRequest, user: UserDep, svc: SvcDep
) -> GapResponse:
    return await svc.update_gap(user, project_id, gap_id, payload)


@router.get(
    "/projects/{project_id}/clarifications",
    response_model=list[ClarificationResponse],
    responses=_RESPONSES,
)
async def list_clarifications(
    project_id: str, user: UserDep, svc: SvcDep
) -> list[ClarificationResponse]:
    return await svc.list_clarifications(user, project_id)


@router.post(
    "/projects/{project_id}/clarifications",
    response_model=ClarificationResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_clarification(
    project_id: str, payload: ClarificationCreateRequest, user: UserDep, svc: SvcDep
) -> ClarificationResponse:
    return await svc.create_clarification(user, project_id, payload)


@router.patch(
    "/projects/{project_id}/clarifications/{question_id}",
    response_model=ClarificationResponse,
    responses=_RESPONSES,
)
async def update_clarification(
    project_id: str,
    question_id: str,
    payload: ClarificationUpdateRequest,
    user: UserDep,
    svc: SvcDep,
) -> ClarificationResponse:
    return await svc.update_clarification(user, project_id, question_id, payload)


@router.delete(
    "/projects/{project_id}/clarifications/{question_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=_RESPONSES,
)
async def delete_clarification(
    project_id: str, question_id: str, user: UserDep, svc: SvcDep
) -> None:
    await svc.delete_clarification(user, project_id, question_id)


# --- Architecture ---
@router.get(
    "/projects/{project_id}/architecture",
    response_model=list[ArchitectureNodeResponse],
    responses=_RESPONSES,
)
async def list_architecture_nodes(
    project_id: str, user: UserDep, svc: SvcDep
) -> list[ArchitectureNodeResponse]:
    return await svc.list_architecture_nodes(user, project_id)


@router.post(
    "/projects/{project_id}/architecture",
    response_model=ArchitectureNodeResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_architecture_node(
    project_id: str, payload: ArchitectureNodeCreateRequest, user: UserDep, svc: SvcDep
) -> ArchitectureNodeResponse:
    return await svc.create_architecture_node(user, project_id, payload)


@router.patch(
    "/projects/{project_id}/architecture/{node_id}",
    response_model=ArchitectureNodeResponse,
    responses=_RESPONSES,
)
async def update_architecture_node(
    project_id: str,
    node_id: str,
    payload: ArchitectureNodeUpdateRequest,
    user: UserDep,
    svc: SvcDep,
) -> ArchitectureNodeResponse:
    return await svc.update_architecture_node(user, project_id, node_id, payload)


# --- Visual Preview Studio ---
@router.get(
    "/projects/{project_id}/previews",
    response_model=list[VisualPreviewResponse],
    responses=_RESPONSES,
)
async def list_visual_previews(
    project_id: str, user: UserDep, svc: SvcDep
) -> list[VisualPreviewResponse]:
    return await svc.list_visual_previews(user, project_id)


@router.post(
    "/projects/{project_id}/previews",
    response_model=VisualPreviewResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_visual_preview(
    project_id: str, payload: VisualPreviewCreateRequest, user: UserDep, svc: SvcDep
) -> VisualPreviewResponse:
    return await svc.create_visual_preview(user, project_id, payload)


# --- Decisions ---
@router.get(
    "/projects/{project_id}/decisions",
    response_model=list[DecisionResponse],
    responses=_RESPONSES,
)
async def list_decisions(project_id: str, user: UserDep, svc: SvcDep) -> list[DecisionResponse]:
    return await svc.list_decisions(user, project_id)


@router.post(
    "/projects/{project_id}/decisions",
    response_model=DecisionResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_decision(
    project_id: str, payload: DecisionCreateRequest, user: UserDep, svc: SvcDep
) -> DecisionResponse:
    return await svc.create_decision(user, project_id, payload)


@router.patch(
    "/projects/{project_id}/decisions/{decision_id}",
    response_model=DecisionResponse,
    responses=_RESPONSES,
)
async def update_decision(
    project_id: str,
    decision_id: str,
    payload: DecisionUpdateRequest,
    user: UserDep,
    svc: SvcDep,
) -> DecisionResponse:
    return await svc.update_decision(user, project_id, decision_id, payload)


# --- Blueprints ---
@router.get(
    "/projects/{project_id}/blueprints",
    response_model=list[BlueprintVersionResponse],
    responses=_RESPONSES,
)
async def list_blueprint_versions(
    project_id: str, user: UserDep, svc: SvcDep
) -> list[BlueprintVersionResponse]:
    return await svc.list_blueprint_versions(user, project_id)


@router.post(
    "/projects/{project_id}/blueprints",
    response_model=BlueprintVersionResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_blueprint_version(
    project_id: str, payload: BlueprintCreateRequest, user: UserDep, svc: SvcDep
) -> BlueprintVersionResponse:
    return await svc.create_blueprint_version(user, project_id, payload)


@router.post(
    "/projects/{project_id}/blueprints/{version_id}/restore",
    response_model=BlueprintVersionResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def restore_blueprint_version(
    project_id: str,
    version_id: str,
    payload: VersionRestoreRequest,
    user: UserDep,
    svc: SvcDep,
) -> BlueprintVersionResponse:
    return await svc.restore_blueprint_version(user, project_id, version_id, payload)


# --- Briefs ---
@router.get(
    "/projects/{project_id}/briefs", response_model=list[BriefResponse], responses=_RESPONSES
)
async def list_briefs(project_id: str, user: UserDep, svc: SvcDep) -> list[BriefResponse]:
    return await svc.list_briefs(user, project_id)


@router.post(
    "/projects/{project_id}/briefs",
    response_model=BriefResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_brief(
    project_id: str, payload: BriefCreateRequest, user: UserDep, svc: SvcDep
) -> BriefResponse:
    return await svc.create_brief(user, project_id, payload)


@router.put(
    "/projects/{project_id}/briefs/{brief_id}/sections/{section_key}",
    response_model=BriefSectionResponse,
    responses=_RESPONSES,
)
async def upsert_brief_section(
    project_id: str,
    brief_id: str,
    section_key: str,
    payload: BriefSectionUpdateRequest,
    user: UserDep,
    svc: SvcDep,
) -> BriefSectionResponse:
    return await svc.upsert_brief_section(user, project_id, brief_id, section_key, payload)


# --- Deliverables & Exports ---
@router.get(
    "/projects/{project_id}/deliverables",
    response_model=list[DeliverableResponse],
    responses=_RESPONSES,
)
async def list_deliverables(
    project_id: str, user: UserDep, svc: SvcDep
) -> list[DeliverableResponse]:
    return await svc.list_deliverables(user, project_id)


@router.post(
    "/projects/{project_id}/deliverables",
    response_model=DeliverableResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_deliverable(
    project_id: str, payload: DeliverableCreateRequest, user: UserDep, svc: SvcDep
) -> DeliverableResponse:
    return await svc.create_deliverable(user, project_id, payload)


@router.patch(
    "/projects/{project_id}/deliverables/{deliverable_id}",
    response_model=DeliverableResponse,
    responses=_RESPONSES,
)
async def update_deliverable(
    project_id: str,
    deliverable_id: str,
    payload: DeliverableUpdateRequest,
    user: UserDep,
    svc: SvcDep,
) -> DeliverableResponse:
    return await svc.update_deliverable(user, project_id, deliverable_id, payload)


@router.get(
    "/projects/{project_id}/exports",
    response_model=list[ExportArtifactResponse],
    responses=_RESPONSES,
)
async def list_exports(project_id: str, user: UserDep, svc: SvcDep) -> list[ExportArtifactResponse]:
    return await svc.list_exports(user, project_id)


@router.post(
    "/projects/{project_id}/exports",
    response_model=ExportArtifactResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def create_export(
    project_id: str, payload: ExportCreateRequest, user: UserDep, svc: SvcDep
) -> ExportArtifactResponse:
    return await svc.create_export(user, project_id, payload)


# --- Versions ---
@router.get(
    "/projects/{project_id}/versions",
    response_model=list[EntityVersionResponse],
    responses=_RESPONSES,
)
async def list_entity_versions(
    project_id: str, user: UserDep, svc: SvcDep
) -> list[EntityVersionResponse]:
    return await svc.list_entity_versions(user, project_id)


@router.get(
    "/projects/{project_id}/versions/compare",
    response_model=VersionCompareResponse,
    responses=_RESPONSES,
)
async def compare_versions(
    project_id: str,
    user: UserDep,
    svc: SvcDep,
    left: Annotated[str, Query(min_length=1, max_length=64)],
    right: Annotated[str, Query(min_length=1, max_length=64)],
) -> VersionCompareResponse:
    return await svc.compare_versions(user, project_id, left_id=left, right_id=right)


@router.post(
    "/projects/{project_id}/versions/{version_id}/restore",
    response_model=EntityVersionResponse,
    status_code=status.HTTP_201_CREATED,
    responses=_RESPONSES,
)
async def restore_entity_version(
    project_id: str,
    version_id: str,
    payload: VersionRestoreRequest,
    user: UserDep,
    svc: SvcDep,
) -> EntityVersionResponse:
    return await svc.restore_entity_version(user, project_id, version_id, payload)
