"""Business-logic & authorization service for Precision core database-backed domains.

Enforces:
- Honest fail-closed 501 when PostgreSQL is unconfigured.
- Strict workspace RBAC (VIEWER read, EDITOR write/export, ADMIN/OWNER settings).
- Exact UUID parsing -> 422 on malformed identifiers (never 500).
- Product invariants (UNICODE_CODEPOINT evidence verification, no fabricated client answers,
  visual-spec-v1 two-pass validation, safe object-storage keys, APPROVED deliverables need
  decision provenance).
"""

from __future__ import annotations

import uuid

from app.core.errors import (
    AuthorizationError,
    IntegrationNotConfiguredError,
    NotFoundError,
    ValidationAppError,
)
from app.core.supabase_jwt import SupabaseIdentity
from app.domain.auth_policy import Permission, WorkspaceRole, has_permission
from app.domain.enums import (
    DeliverableApprovalState,
    OffsetUnit,
    QuestionStatus,
    RequirementState,
)
from app.domain.invariants import (
    validate_no_fabricated_client_answer,
    validate_visual_spec_v1,
    verify_evidence_span,
)
from app.repositories.precision_sqlalchemy import SqlAlchemyPrecisionRepository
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


def _validate_uuid(raw: str, label: str = "id") -> str:
    try:
        return str(uuid.UUID(raw))
    except ValueError as exc:
        raise ValidationAppError(f"Invalid UUID for '{label}'.") from exc


def _validate_safe_storage_key(key: str) -> None:
    cleaned = key.strip()
    if (
        not cleaned
        or cleaned.startswith("/")
        or ".." in cleaned
        or "\\" in cleaned
        or ":" in cleaned
    ):
        raise ValidationAppError(
            "storage_object_key must be a safe relative object key (no local paths or '..')."
        )


class PrecisionDomainService:
    """Authoritative service layer bridging FastAPI routes and PostgreSQL repositories."""

    def __init__(self, repo: SqlAlchemyPrecisionRepository | None) -> None:
        self._repo = repo

    def _require_repo(self) -> SqlAlchemyPrecisionRepository:
        if self._repo is None or not self._repo.is_backed:
            raise IntegrationNotConfiguredError(
                "Precision PostgreSQL persistence",
                message=(
                    "DATABASE_URL is not configured. Precision domain persistence fails closed "
                    "until PostgreSQL is connected."
                ),
            )
        return self._repo

    async def _require_workspace_permission(
        self, identity: SupabaseIdentity, workspace_id: str, permission: Permission
    ) -> tuple[SqlAlchemyPrecisionRepository, str, WorkspaceRole]:
        repo = self._require_repo()
        safe_ws_id = _validate_uuid(workspace_id, "workspace_id")
        resolved = await repo.get_workspace_for_user(
            user_id=identity.user_id, workspace_id=safe_ws_id
        )
        if resolved is None:
            raise AuthorizationError("You do not have access to this workspace.")
        _, role = resolved
        if not has_permission(role, permission):
            raise AuthorizationError("Your workspace role lacks permission for this action.")
        return repo, safe_ws_id, role

    async def _require_project_permission(
        self, identity: SupabaseIdentity, project_id: str, permission: Permission
    ) -> tuple[SqlAlchemyPrecisionRepository, str, str, WorkspaceRole]:
        repo = self._require_repo()
        safe_proj_id = _validate_uuid(project_id, "project_id")
        access = await repo.resolve_project_access(
            user_id=identity.user_id, project_id=safe_proj_id
        )
        if access is None:
            raise NotFoundError("Project was not found or access is denied.")
        ws_id, role = access
        if not has_permission(role, permission):
            raise AuthorizationError("Your workspace role lacks permission for this action.")
        return repo, ws_id, safe_proj_id, role

    # --- Workspaces ---
    async def list_workspaces(self, identity: SupabaseIdentity) -> list[WorkspaceResponse]:
        return await self._require_repo().list_workspaces(user_id=identity.user_id)

    async def create_workspace(
        self, identity: SupabaseIdentity, payload: WorkspaceCreateRequest
    ) -> WorkspaceResponse:
        return await self._require_repo().create_workspace(
            user_id=identity.user_id, payload=payload
        )

    async def get_workspace(
        self, identity: SupabaseIdentity, workspace_id: str
    ) -> WorkspaceResponse:
        repo, safe_ws_id, _ = await self._require_workspace_permission(
            identity, workspace_id, Permission.PROJECT_READ
        )
        resolved = await repo.get_workspace_for_user(
            user_id=identity.user_id, workspace_id=safe_ws_id
        )
        if resolved is None:
            raise NotFoundError("Workspace was not found.")
        return resolved[0]

    async def update_workspace(
        self,
        identity: SupabaseIdentity,
        workspace_id: str,
        payload: WorkspaceUpdateRequest,
    ) -> WorkspaceResponse:
        repo, safe_ws_id, _ = await self._require_workspace_permission(
            identity, workspace_id, Permission.WORKSPACE_SETTINGS_WRITE
        )
        return await repo.update_workspace(
            user_id=identity.user_id, workspace_id=safe_ws_id, payload=payload
        )

    async def list_workspace_members(
        self, identity: SupabaseIdentity, workspace_id: str
    ) -> list[WorkspaceMemberResponse]:
        repo, safe_ws_id, _ = await self._require_workspace_permission(
            identity, workspace_id, Permission.MEMBERS_READ
        )
        return await repo.list_workspace_members(user_id=identity.user_id, workspace_id=safe_ws_id)

    async def list_workspace_activity(
        self, identity: SupabaseIdentity, workspace_id: str, *, limit: int = 50
    ) -> list[ActivityEventResponse]:
        repo, safe_ws_id, _ = await self._require_workspace_permission(
            identity, workspace_id, Permission.AUDIT_READ
        )
        return await repo.list_workspace_activity(
            user_id=identity.user_id, workspace_id=safe_ws_id, limit=min(max(limit, 1), 200)
        )

    # --- Projects ---
    async def list_projects(
        self, identity: SupabaseIdentity, workspace_id: str
    ) -> list[ProjectResponse]:
        repo, safe_ws_id, _ = await self._require_workspace_permission(
            identity, workspace_id, Permission.PROJECT_READ
        )
        return await repo.list_projects(user_id=identity.user_id, workspace_id=safe_ws_id)

    async def create_project(
        self, identity: SupabaseIdentity, workspace_id: str, payload: ProjectCreateRequest
    ) -> ProjectResponse:
        repo, safe_ws_id, _ = await self._require_workspace_permission(
            identity, workspace_id, Permission.PROJECT_WRITE
        )
        return await repo.create_project(
            user_id=identity.user_id, workspace_id=safe_ws_id, payload=payload
        )

    async def get_project(self, identity: SupabaseIdentity, project_id: str) -> ProjectResponse:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        proj = await repo.get_project(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )
        if proj is None:
            raise NotFoundError("Project was not found.")
        return proj

    async def update_project(
        self, identity: SupabaseIdentity, project_id: str, payload: ProjectUpdateRequest
    ) -> ProjectResponse:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.update_project(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    async def delete_project(self, identity: SupabaseIdentity, project_id: str) -> None:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_DELETE
        )
        await repo.delete_project(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def get_project_bundle(
        self, identity: SupabaseIdentity, project_id: str
    ) -> ProjectBundleResponse:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        bundle = await repo.get_project_bundle(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )
        if bundle is None:
            raise NotFoundError("Project was not found.")
        return bundle

    async def update_gap(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        gap_id: str,
        payload: GapUpdateRequest,
    ) -> GapResponse:
        safe_gap_id = _validate_uuid(gap_id, "gap_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.update_gap(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            gap_id=safe_gap_id,
            payload=payload,
        )

    async def delete_clarification(
        self, identity: SupabaseIdentity, project_id: str, question_id: str
    ) -> None:
        safe_q_id = _validate_uuid(question_id, "question_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        await repo.delete_clarification(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            question_id=safe_q_id,
        )

    async def update_decision(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        decision_id: str,
        payload: DecisionUpdateRequest,
    ) -> DecisionResponse:
        safe_d_id = _validate_uuid(decision_id, "decision_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.update_decision(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            decision_id=safe_d_id,
            payload=payload,
        )

    async def compare_versions(
        self, identity: SupabaseIdentity, project_id: str, *, left_id: str, right_id: str
    ) -> VersionCompareResponse:
        safe_left = _validate_uuid(left_id, "left")
        safe_right = _validate_uuid(right_id, "right")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        bps = await repo.list_blueprint_versions(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )
        bp_map = {v.id: v for v in bps}
        if safe_left in bp_map and safe_right in bp_map:
            lv, rv = bp_map[safe_left], bp_map[safe_right]
        else:
            evs = await repo.list_entity_versions(
                user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
            )
            ev_map = {v.id: v for v in evs}
            if safe_left not in ev_map or safe_right not in ev_map:
                raise NotFoundError("One or both version IDs were not found in this project.")
            lv_ev, rv_ev = ev_map[safe_left], ev_map[safe_right]
            all_keys = sorted(set(lv_ev.snapshot_json) | set(rv_ev.snapshot_json))
            changed = [
                k for k in all_keys if lv_ev.snapshot_json.get(k) != rv_ev.snapshot_json.get(k)
            ]
            return VersionCompareResponse(
                left_version_id=lv_ev.id,
                left_version_number=lv_ev.version_number,
                right_version_id=rv_ev.id,
                right_version_number=rv_ev.version_number,
                changed_keys=changed,
                left_snapshot=lv_ev.snapshot_json,
                right_snapshot=rv_ev.snapshot_json,
            )
        all_keys = sorted(set(lv.snapshot_json) | set(rv.snapshot_json))
        changed = [k for k in all_keys if lv.snapshot_json.get(k) != rv.snapshot_json.get(k)]
        return VersionCompareResponse(
            left_version_id=lv.id,
            left_version_number=lv.version_number,
            right_version_id=rv.id,
            right_version_number=rv.version_number,
            changed_keys=changed,
            left_snapshot=lv.snapshot_json,
            right_snapshot=rv.snapshot_json,
        )

    async def list_project_activity(
        self, identity: SupabaseIdentity, project_id: str, *, limit: int = 50
    ) -> list[ActivityEventResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_project_activity(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            limit=min(max(limit, 1), 200),
        )

    # --- Source intake ---
    async def list_source_requests(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[SourceRequestResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_source_requests(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_source_request(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        payload: SourceRequestCreateRequest,
    ) -> SourceRequestResponse:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_source_request(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    async def list_source_files(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[SourceFileResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_source_files(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_source_file(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        payload: SourceFileCreateRequest,
    ) -> SourceFileResponse:
        _validate_safe_storage_key(payload.storage_object_key)
        if payload.source_request_id is not None:
            _validate_uuid(payload.source_request_id, "source_request_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_source_file(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    # --- Requirements & Evidence ---
    async def list_requirements(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[RequirementResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_requirements(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def _verify_evidence_against_source(
        self,
        repo: SqlAlchemyPrecisionRepository,
        identity: SupabaseIdentity,
        ws_id: str,
        proj_id: str,
        ev: EvidenceSpanCreateRequest,
    ) -> None:
        safe_src_id = _validate_uuid(ev.source_request_id, "source_request_id")
        src_text = await repo.get_source_request_text(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=proj_id,
            source_request_id=safe_src_id,
        )
        if src_text is None:
            raise NotFoundError("Referenced source request was not found in this project.")
        check = verify_evidence_span(
            source_text=src_text,
            start=ev.start_offset,
            end=ev.end_offset,
            quote=ev.quote_text,
            offset_unit=OffsetUnit.UNICODE_CODEPOINT,
        )
        if not check.valid:
            raise ValidationAppError(check.reason or "Evidence span failed verification.")

    async def create_requirement(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        payload: RequirementCreateRequest,
    ) -> RequirementResponse:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        if payload.state == RequirementState.MISSING and payload.evidence is not None:
            raise ValidationAppError("MISSING requirements must not attach fabricated evidence.")
        if (
            payload.state in {RequirementState.CONFIRMED, RequirementState.UNCLEAR}
            and payload.evidence is None
            and payload.approved_by_decision_id is None
        ):
            raise ValidationAppError(
                f"{payload.state.value} requirements require verified evidence "
                "or an approved decision ID."
            )
        if payload.evidence is not None:
            await self._verify_evidence_against_source(
                repo, identity, ws_id, safe_proj_id, payload.evidence
            )
        if payload.approved_by_decision_id is not None:
            _validate_uuid(payload.approved_by_decision_id, "approved_by_decision_id")
        return await repo.create_requirement(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    async def update_requirement(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        requirement_id: str,
        payload: RequirementUpdateRequest,
    ) -> RequirementResponse:
        safe_req_id = _validate_uuid(requirement_id, "requirement_id")
        if payload.approved_by_decision_id is not None:
            _validate_uuid(payload.approved_by_decision_id, "approved_by_decision_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.update_requirement(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            requirement_id=safe_req_id,
            payload=payload,
        )

    async def add_evidence_span(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        requirement_id: str,
        payload: EvidenceSpanCreateRequest,
    ) -> EvidenceSpanResponse:
        safe_req_id = _validate_uuid(requirement_id, "requirement_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        await self._verify_evidence_against_source(repo, identity, ws_id, safe_proj_id, payload)
        return await repo.add_evidence_span(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            requirement_id=safe_req_id,
            payload=payload,
        )

    # --- Gaps & Clarifications ---
    async def list_gaps(self, identity: SupabaseIdentity, project_id: str) -> list[GapResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_gaps(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_gap(
        self, identity: SupabaseIdentity, project_id: str, payload: GapCreateRequest
    ) -> GapResponse:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_gap(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    async def list_clarifications(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[ClarificationResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_clarifications(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_clarification(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        payload: ClarificationCreateRequest,
    ) -> ClarificationResponse:
        if payload.gap_id is not None:
            _validate_uuid(payload.gap_id, "gap_id")
        if payload.requirement_id is not None:
            _validate_uuid(payload.requirement_id, "requirement_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_clarification(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    async def update_clarification(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        question_id: str,
        payload: ClarificationUpdateRequest,
    ) -> ClarificationResponse:
        safe_q_id = _validate_uuid(question_id, "question_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        existing_list = await repo.list_clarifications(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )
        existing = next((q for q in existing_list if q.id == safe_q_id), None)
        if existing is None:
            raise NotFoundError("Clarification question was not found.")
        effective_status = payload.status or existing.status
        effective_answer = (
            payload.client_answer if payload.client_answer is not None else existing.client_answer
        )
        violations = validate_no_fabricated_client_answer(
            origin=existing.origin,
            status=effective_status,
            client_answer=effective_answer,
            answer_actor=payload.answer_actor or existing.answer_actor,
        )
        if violations:
            raise ValidationAppError(violations[0])
        if (
            effective_status in {QuestionStatus.ANSWERED, QuestionStatus.RESOLVED}
            and not effective_answer.strip()
        ):
            raise ValidationAppError(
                "An unanswered clarification question cannot be marked ANSWERED or RESOLVED."
            )
        return await repo.update_clarification(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            question_id=safe_q_id,
            payload=payload,
        )

    # --- Architecture ---
    async def list_architecture_nodes(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[ArchitectureNodeResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_architecture_nodes(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_architecture_node(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        payload: ArchitectureNodeCreateRequest,
    ) -> ArchitectureNodeResponse:
        if payload.parent_node_id is not None:
            _validate_uuid(payload.parent_node_id, "parent_node_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_architecture_node(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    async def update_architecture_node(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        node_id: str,
        payload: ArchitectureNodeUpdateRequest,
    ) -> ArchitectureNodeResponse:
        safe_node_id = _validate_uuid(node_id, "node_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.update_architecture_node(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            node_id=safe_node_id,
            payload=payload,
        )

    # --- Visual Preview Studio ---
    async def list_visual_previews(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[VisualPreviewResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_visual_previews(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_visual_preview(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        payload: VisualPreviewCreateRequest,
    ) -> VisualPreviewResponse:
        if payload.architecture_node_id is not None:
            _validate_uuid(payload.architecture_node_id, "architecture_node_id")
        check = validate_visual_spec_v1(payload.spec_json)
        if not check.valid:
            raise ValidationAppError(f"Invalid visual-spec-v1 payload: {'; '.join(check.errors)}")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_visual_preview(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
            validation_valid=check.valid,
            validation_errors=list(check.errors),
            node_count=check.node_count,
            byte_length=check.byte_length,
            max_depth_seen=check.max_depth_seen,
        )

    # --- Decisions ---
    async def list_decisions(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[DecisionResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_decisions(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_decision(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        payload: DecisionCreateRequest,
    ) -> DecisionResponse:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_decision(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    # --- Blueprints ---
    async def list_blueprint_versions(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[BlueprintVersionResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_blueprint_versions(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_blueprint_version(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        payload: BlueprintCreateRequest,
    ) -> BlueprintVersionResponse:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_blueprint_version(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    async def restore_blueprint_version(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        version_id: str,
        payload: VersionRestoreRequest,
    ) -> BlueprintVersionResponse:
        safe_ver_id = _validate_uuid(version_id, "version_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.restore_blueprint_version(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            version_id=safe_ver_id,
            payload=payload,
        )

    # --- Briefs ---
    async def list_briefs(self, identity: SupabaseIdentity, project_id: str) -> list[BriefResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_briefs(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_brief(
        self, identity: SupabaseIdentity, project_id: str, payload: BriefCreateRequest
    ) -> BriefResponse:
        if payload.blueprint_version_id is not None:
            _validate_uuid(payload.blueprint_version_id, "blueprint_version_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_brief(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    async def upsert_brief_section(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        brief_id: str,
        section_key: str,
        payload: BriefSectionUpdateRequest,
    ) -> BriefSectionResponse:
        safe_brief_id = _validate_uuid(brief_id, "brief_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.upsert_brief_section(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            brief_id=safe_brief_id,
            section_key=section_key.strip(),
            payload=payload,
        )

    # --- Deliverables & Exports ---
    async def list_deliverables(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[DeliverableResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_deliverables(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_deliverable(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        payload: DeliverableCreateRequest,
    ) -> DeliverableResponse:
        if (
            payload.approval_state == DeliverableApprovalState.APPROVED
            and payload.approved_by_decision_id is None
        ):
            raise ValidationAppError(
                "APPROVED deliverables require an approved_by_decision_id provenance record."
            )
        if payload.related_requirement_id is not None:
            _validate_uuid(payload.related_requirement_id, "related_requirement_id")
        if payload.approved_by_decision_id is not None:
            _validate_uuid(payload.approved_by_decision_id, "approved_by_decision_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.create_deliverable(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    async def update_deliverable(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        deliverable_id: str,
        payload: DeliverableUpdateRequest,
    ) -> DeliverableResponse:
        safe_deliv_id = _validate_uuid(deliverable_id, "deliverable_id")
        if (
            payload.approval_state == DeliverableApprovalState.APPROVED
            and payload.approved_by_decision_id is None
        ):
            raise ValidationAppError(
                "Promoting a deliverable to APPROVED requires approved_by_decision_id."
            )
        if payload.approved_by_decision_id is not None:
            _validate_uuid(payload.approved_by_decision_id, "approved_by_decision_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.update_deliverable(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            deliverable_id=safe_deliv_id,
            payload=payload,
        )

    async def list_exports(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[ExportArtifactResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_exports(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def create_export(
        self, identity: SupabaseIdentity, project_id: str, payload: ExportCreateRequest
    ) -> ExportArtifactResponse:
        if payload.storage_object_key is not None:
            _validate_safe_storage_key(payload.storage_object_key)
        if payload.blueprint_version_id is not None:
            _validate_uuid(payload.blueprint_version_id, "blueprint_version_id")
        if payload.brief_id is not None:
            _validate_uuid(payload.brief_id, "brief_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.EXPORT_CREATE
        )
        return await repo.create_export(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            payload=payload,
        )

    # --- Versions ---
    async def list_entity_versions(
        self, identity: SupabaseIdentity, project_id: str
    ) -> list[EntityVersionResponse]:
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_READ
        )
        return await repo.list_entity_versions(
            user_id=identity.user_id, workspace_id=ws_id, project_id=safe_proj_id
        )

    async def restore_entity_version(
        self,
        identity: SupabaseIdentity,
        project_id: str,
        version_id: str,
        payload: VersionRestoreRequest,
    ) -> EntityVersionResponse:
        safe_ver_id = _validate_uuid(version_id, "version_id")
        repo, ws_id, safe_proj_id, _ = await self._require_project_permission(
            identity, project_id, Permission.PROJECT_WRITE
        )
        return await repo.restore_entity_version(
            user_id=identity.user_id,
            workspace_id=ws_id,
            project_id=safe_proj_id,
            version_id=safe_ver_id,
            payload=payload,
        )
