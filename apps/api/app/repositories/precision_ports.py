"""Repository port protocol for Precision core project-domain persistence."""

from __future__ import annotations

from typing import Protocol

from app.domain.auth_policy import WorkspaceRole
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
    VersionRestoreRequest,
    VisualPreviewCreateRequest,
    VisualPreviewResponse,
    WorkspaceCreateRequest,
    WorkspaceMemberResponse,
    WorkspaceResponse,
    WorkspaceUpdateRequest,
)


class PrecisionRepositoryPort(Protocol):
    """Database-backed repository contract for all Precision product domains."""

    @property
    def is_backed(self) -> bool: ...

    async def list_workspaces(self, *, user_id: str) -> list[WorkspaceResponse]: ...
    async def create_workspace(
        self, *, user_id: str, payload: WorkspaceCreateRequest
    ) -> WorkspaceResponse: ...
    async def get_workspace_for_user(
        self, *, user_id: str, workspace_id: str
    ) -> tuple[WorkspaceResponse, WorkspaceRole] | None: ...
    async def update_workspace(
        self, *, user_id: str, workspace_id: str, payload: WorkspaceUpdateRequest
    ) -> WorkspaceResponse: ...
    async def list_workspace_members(
        self, *, user_id: str, workspace_id: str
    ) -> list[WorkspaceMemberResponse]: ...
    async def list_workspace_activity(
        self, *, user_id: str, workspace_id: str, limit: int = 50
    ) -> list[ActivityEventResponse]: ...

    async def resolve_project_access(
        self, *, user_id: str, project_id: str
    ) -> tuple[str, WorkspaceRole] | None: ...
    async def list_projects(self, *, user_id: str, workspace_id: str) -> list[ProjectResponse]: ...
    async def create_project(
        self, *, user_id: str, workspace_id: str, payload: ProjectCreateRequest
    ) -> ProjectResponse: ...
    async def get_project(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> ProjectResponse | None: ...
    async def update_project(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ProjectUpdateRequest,
    ) -> ProjectResponse: ...
    async def delete_project(self, *, user_id: str, workspace_id: str, project_id: str) -> None: ...
    async def get_project_bundle(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> ProjectBundleResponse | None: ...
    async def update_gap(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        gap_id: str,
        payload: GapUpdateRequest,
    ) -> GapResponse: ...
    async def delete_clarification(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        question_id: str,
    ) -> None: ...
    async def update_decision(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        decision_id: str,
        payload: DecisionUpdateRequest,
    ) -> DecisionResponse: ...
    async def list_project_activity(
        self, *, user_id: str, workspace_id: str, project_id: str, limit: int = 50
    ) -> list[ActivityEventResponse]: ...

    async def list_source_requests(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[SourceRequestResponse]: ...
    async def create_source_request(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: SourceRequestCreateRequest,
    ) -> SourceRequestResponse: ...
    async def list_source_files(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[SourceFileResponse]: ...
    async def create_source_file(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: SourceFileCreateRequest,
    ) -> SourceFileResponse: ...

    async def list_requirements(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[RequirementResponse]: ...
    async def create_requirement(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: RequirementCreateRequest,
    ) -> RequirementResponse: ...
    async def update_requirement(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        requirement_id: str,
        payload: RequirementUpdateRequest,
    ) -> RequirementResponse: ...
    async def add_evidence_span(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        requirement_id: str,
        payload: EvidenceSpanCreateRequest,
    ) -> EvidenceSpanResponse: ...

    async def list_gaps(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[GapResponse]: ...
    async def create_gap(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: GapCreateRequest,
    ) -> GapResponse: ...
    async def list_clarifications(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[ClarificationResponse]: ...
    async def create_clarification(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ClarificationCreateRequest,
    ) -> ClarificationResponse: ...
    async def update_clarification(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        question_id: str,
        payload: ClarificationUpdateRequest,
    ) -> ClarificationResponse: ...

    async def list_architecture_nodes(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[ArchitectureNodeResponse]: ...
    async def create_architecture_node(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ArchitectureNodeCreateRequest,
    ) -> ArchitectureNodeResponse: ...
    async def update_architecture_node(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        node_id: str,
        payload: ArchitectureNodeUpdateRequest,
    ) -> ArchitectureNodeResponse: ...

    async def list_visual_previews(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[VisualPreviewResponse]: ...
    async def create_visual_preview(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: VisualPreviewCreateRequest,
        validation_valid: bool,
        validation_errors: list[str],
        node_count: int,
        byte_length: int,
        max_depth_seen: int,
    ) -> VisualPreviewResponse: ...

    async def list_decisions(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[DecisionResponse]: ...
    async def create_decision(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: DecisionCreateRequest,
    ) -> DecisionResponse: ...

    async def list_blueprint_versions(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[BlueprintVersionResponse]: ...
    async def create_blueprint_version(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: BlueprintCreateRequest,
    ) -> BlueprintVersionResponse: ...
    async def restore_blueprint_version(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        version_id: str,
        payload: VersionRestoreRequest,
    ) -> BlueprintVersionResponse: ...

    async def list_briefs(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[BriefResponse]: ...
    async def create_brief(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: BriefCreateRequest,
    ) -> BriefResponse: ...
    async def upsert_brief_section(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        brief_id: str,
        section_key: str,
        payload: BriefSectionUpdateRequest,
    ) -> BriefSectionResponse: ...

    async def list_deliverables(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[DeliverableResponse]: ...
    async def create_deliverable(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: DeliverableCreateRequest,
    ) -> DeliverableResponse: ...
    async def update_deliverable(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        deliverable_id: str,
        payload: DeliverableUpdateRequest,
    ) -> DeliverableResponse: ...

    async def list_exports(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[ExportArtifactResponse]: ...
    async def create_export(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ExportCreateRequest,
    ) -> ExportArtifactResponse: ...

    async def list_entity_versions(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[EntityVersionResponse]: ...
    async def restore_entity_version(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        version_id: str,
        payload: VersionRestoreRequest,
    ) -> EntityVersionResponse: ...
