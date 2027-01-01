"""Async SQLAlchemy repository for Stage 3.3-3.6 capabilities.

Preserves all Precision security guarantees:
- Calls `apply_rls_user_context(session, user_id)` (`SET LOCAL`) in every transaction.
- Filters explicitly by `workspace_id` / `project_id` / `user_id` for defense-in-depth.
- Resolves actor display names server-side from `user_profiles` (never trusts client strings).
- Never modifies immutable tables or weakens database triggers.
"""

from __future__ import annotations

import hashlib
import re
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.errors import AuthorizationError, ConflictError, NotFoundError, ValidationAppError
from app.db.models.auth_identity import (
    UserPreferences,
    UserProfile,
    WorkspaceMembership,
)
from app.db.models.precision_core import (
    ActivityEvent,
    AnalysisRun,
    ArchitectureEdge,
    ArchitectureNode,
    AssistantConversation,
    AssistantMessage,
    BlueprintLink,
    BlueprintVersion,
    Brief,
    BriefSection,
    DecisionRecord,
    EntityVersion,
    EvidenceSpan,
    ExportArtifact,
    PrivacyRequest,
    Project,
    ProjectComment,
    Requirement,
    RequirementDependency,
    RequirementGap,
    SourceFile,
    SourceFileExtraction,
    SourceRequest,
    WorkspaceInvitation,
)
from app.db.session import apply_rls_user_context
from app.domain.auth_policy import WorkspaceRole
from app.domain.enums import CANONICAL_BRIEF_SECTION_KEYS
from app.observability.logging import request_id_ctx
from app.schemas.precision import (
    ArchitectureEdgeResponse,
    ArchitectureNodeResponse,
    ExportArtifactResponse,
    GapResponse,
    ProjectResponse,
    SourceFileResponse,
)
from app.schemas.stage3 import (
    AnalysisRunResponse,
    ArchitectureEdgeCreateRequest,
    ArchitectureNodeContentUpdateRequest,
    AssistantConversationCreateRequest,
    AssistantConversationResponse,
    AssistantMessageResponse,
    BlueprintLinkCreateRequest,
    BlueprintLinkResponse,
    GapEditRequest,
    PrivacyRequestResponse,
    ProjectCommentCreateRequest,
    ProjectCommentResponse,
    ProjectCommentUpdateRequest,
    RequirementDependencyCreateRequest,
    RequirementDependencyResponse,
    SourceFileExtractionResponse,
    WorkspaceInvitationCreateRequest,
    WorkspaceInvitationResponse,
)


def _u(raw: str) -> uuid.UUID:
    return uuid.UUID(raw)


def _sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _log_act(
    session: AsyncSession,
    *,
    ws_id: uuid.UUID,
    proj_id: uuid.UUID | None,
    uid: uuid.UUID,
    category: str,
    action: str,
    entity_type: str,
    entity_id: uuid.UUID | None,
    summary: str,
) -> None:
    session.add(
        ActivityEvent(
            id=uuid.uuid4(),
            workspace_id=ws_id,
            project_id=proj_id,
            actor_user_id=uid,
            category=category,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            summary=summary[:500],
            metadata_json={},
            request_id=request_id_ctx.get(),
        )
    )


class Stage3Repository:
    """Database-backed repository extending Precision core with Stage 3.3-3.6 workflows."""

    def __init__(self, session_factory: async_sessionmaker[AsyncSession] | None) -> None:
        self._sf = session_factory

    @property
    def is_backed(self) -> bool:
        return self._sf is not None

    def _require_sf(self) -> async_sessionmaker[AsyncSession]:
        if self._sf is None:
            raise RuntimeError("Database session factory is not configured.")
        return self._sf

    async def resolve_actor_name(self, *, user_id: str) -> str:
        uid = _u(user_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(UserProfile.display_name).where(UserProfile.user_id == uid)
                )
            ).scalar_one_or_none()
            return str(row).strip() if row else "Authenticated Member"

    async def resolve_project_access(
        self, *, user_id: str, project_id: str
    ) -> tuple[str, WorkspaceRole] | None:
        uid, pid = _u(user_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(Project.workspace_id, WorkspaceMembership.role)
                    .join(
                        WorkspaceMembership,
                        WorkspaceMembership.workspace_id == Project.workspace_id,
                    )
                    .where(Project.id == pid, WorkspaceMembership.user_id == uid)
                )
            ).first()
            if row is None:
                return None
            return str(row[0]), WorkspaceRole(row[1])

    async def resolve_workspace_role(
        self, *, user_id: str, workspace_id: str
    ) -> WorkspaceRole | None:
        uid, ws_id = _u(user_id), _u(workspace_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            role = (
                await session.execute(
                    select(WorkspaceMembership.role).where(
                        WorkspaceMembership.workspace_id == ws_id,
                        WorkspaceMembership.user_id == uid,
                    )
                )
            ).scalar_one_or_none()
            return WorkspaceRole(role) if role else None

    # --- Architecture Edges ---
    async def list_architecture_edges(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[ArchitectureEdgeResponse]:
        ws_id, pid = _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(ArchitectureEdge)
                        .where(
                            ArchitectureEdge.workspace_id == ws_id,
                            ArchitectureEdge.project_id == pid,
                        )
                        .order_by(ArchitectureEdge.created_at.asc())
                    )
                )
                .scalars()
                .all()
            )
            return [
                ArchitectureEdgeResponse(
                    id=str(e.id),
                    workspace_id=str(e.workspace_id),
                    project_id=str(e.project_id),
                    from_node_id=str(e.from_node_id),
                    to_node_id=str(e.to_node_id),
                    edge_type=e.edge_type,
                    created_at=e.created_at,
                )
                for e in rows
            ]

    async def create_architecture_edge(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ArchitectureEdgeCreateRequest,
    ) -> ArchitectureEdgeResponse:
        uid, ws_id, pid = _u(user_id), _u(workspace_id), _u(project_id)
        from_id, to_id = _u(payload.from_node_id), _u(payload.to_node_id)
        if from_id == to_id:
            raise ValidationAppError("An architecture node cannot link to itself.")
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            found = (
                (
                    await session.execute(
                        select(ArchitectureNode.id).where(
                            ArchitectureNode.workspace_id == ws_id,
                            ArchitectureNode.project_id == pid,
                            ArchitectureNode.id.in_([from_id, to_id]),
                        )
                    )
                )
                .scalars()
                .all()
            )
            if len(set(found)) < 2:
                raise NotFoundError("Both architecture nodes must belong to this project.")
            row = ArchitectureEdge(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=pid,
                from_node_id=from_id,
                to_node_id=to_id,
                edge_type=payload.edge_type,
            )
            session.add(row)
            _log_act(
                session,
                ws_id=ws_id,
                proj_id=pid,
                uid=uid,
                category="ARCHITECTURE",
                action="ARCH_EDGE_CREATED",
                entity_type="ARCHITECTURE_EDGE",
                entity_id=row.id,
                summary=f"Linked architecture nodes ({payload.edge_type}).",
            )
            await session.flush()
            await session.refresh(row)
            return ArchitectureEdgeResponse(
                id=str(row.id),
                workspace_id=str(row.workspace_id),
                project_id=str(row.project_id),
                from_node_id=str(row.from_node_id),
                to_node_id=str(row.to_node_id),
                edge_type=row.edge_type,
                created_at=row.created_at,
            )

    async def delete_architecture_edge(
        self, *, user_id: str, workspace_id: str, project_id: str, edge_id: str
    ) -> None:
        ws_id, pid, eid = _u(workspace_id), _u(project_id), _u(edge_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(ArchitectureEdge).where(
                        ArchitectureEdge.id == eid,
                        ArchitectureEdge.workspace_id == ws_id,
                        ArchitectureEdge.project_id == pid,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Architecture edge not found.")
            await session.delete(row)

    async def update_architecture_node_content(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        node_id: str,
        payload: ArchitectureNodeContentUpdateRequest,
    ) -> ArchitectureNodeResponse:
        from app.repositories.precision_sqlalchemy import _to_arch_dto

        uid, ws_id, pid, nid = _u(user_id), _u(workspace_id), _u(project_id), _u(node_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(ArchitectureNode).where(
                        ArchitectureNode.id == nid,
                        ArchitectureNode.workspace_id == ws_id,
                        ArchitectureNode.project_id == pid,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Architecture node not found.")
            if payload.name is not None:
                row.name = payload.name.strip()
            if payload.summary is not None:
                row.summary = payload.summary
            if payload.technical_rationale is not None:
                row.technical_rationale = payload.technical_rationale
            if payload.proposal_status is not None:
                row.proposal_status = payload.proposal_status.value
            if payload.related_requirement_ids is not None:
                row.related_requirement_ids = list(payload.related_requirement_ids)
            row.proposal_version += 1
            row.updated_at = datetime.now(tz=UTC)
            _log_act(
                session,
                ws_id=ws_id,
                proj_id=pid,
                uid=uid,
                category="ARCHITECTURE",
                action="ARCH_NODE_UPDATED",
                entity_type="ARCHITECTURE_NODE",
                entity_id=row.id,
                summary=f"Updated architecture node '{row.name}' ({row.proposal_status}).",
            )
            await session.flush()
            await session.refresh(row)
            return _to_arch_dto(row)

    async def edit_gap(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        gap_id: str,
        payload: GapEditRequest,
    ) -> GapResponse:
        from app.repositories.precision_sqlalchemy import _to_gap_dto

        uid, ws_id, pid, gid = _u(user_id), _u(workspace_id), _u(project_id), _u(gap_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(RequirementGap).where(
                        RequirementGap.id == gid,
                        RequirementGap.workspace_id == ws_id,
                        RequirementGap.project_id == pid,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Requirement gap not found.")
            if payload.title is not None:
                row.title = payload.title.strip()
            if payload.description is not None:
                row.description = payload.description
            if payload.why_it_matters is not None:
                row.why_it_matters = payload.why_it_matters
            if payload.impact is not None:
                row.impact = payload.impact
            if payload.suggested_resolution is not None:
                row.suggested_resolution = payload.suggested_resolution
            if payload.resolved is not None:
                row.resolved = payload.resolved
            row.updated_at = datetime.now(tz=UTC)
            _log_act(
                session,
                ws_id=ws_id,
                proj_id=pid,
                uid=uid,
                category="REQUIREMENT",
                action="GAP_UPDATED",
                entity_type="REQUIREMENT_GAP",
                entity_id=row.id,
                summary=f"Updated gap {row.external_key} (resolved={row.resolved}).",
            )
            await session.flush()
            await session.refresh(row)
            return _to_gap_dto(row)

    # --- Requirement Dependencies ---
    async def list_requirement_dependencies(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[RequirementDependencyResponse]:
        ws_id, pid = _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(RequirementDependency)
                        .where(
                            RequirementDependency.workspace_id == ws_id,
                            RequirementDependency.project_id == pid,
                        )
                        .order_by(RequirementDependency.created_at.asc())
                    )
                )
                .scalars()
                .all()
            )
            return [
                RequirementDependencyResponse(
                    id=str(r.id),
                    workspace_id=str(r.workspace_id),
                    project_id=str(r.project_id),
                    from_requirement_id=str(r.from_requirement_id),
                    to_requirement_id=str(r.to_requirement_id),
                    dependency_type=r.dependency_type,
                    created_at=r.created_at,
                )
                for r in rows
            ]

    async def create_requirement_dependency(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: RequirementDependencyCreateRequest,
    ) -> RequirementDependencyResponse:
        uid, ws_id, pid = _u(user_id), _u(workspace_id), _u(project_id)
        fr, to = _u(payload.from_requirement_id), _u(payload.to_requirement_id)
        if fr == to:
            raise ValidationAppError("A requirement cannot depend on itself.")
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            found = (
                (
                    await session.execute(
                        select(Requirement.id).where(
                            Requirement.workspace_id == ws_id,
                            Requirement.project_id == pid,
                            Requirement.id.in_([fr, to]),
                        )
                    )
                )
                .scalars()
                .all()
            )
            if len(set(found)) < 2:
                raise NotFoundError("Both requirements must belong to this project.")
            row = RequirementDependency(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=pid,
                from_requirement_id=fr,
                to_requirement_id=to,
                dependency_type=payload.dependency_type,
            )
            session.add(row)
            _log_act(
                session,
                ws_id=ws_id,
                proj_id=pid,
                uid=uid,
                category="REQUIREMENT",
                action="REQ_DEP_CREATED",
                entity_type="REQUIREMENT_DEPENDENCY",
                entity_id=row.id,
                summary=f"Linked requirements ({payload.dependency_type}).",
            )
            await session.flush()
            await session.refresh(row)
            return RequirementDependencyResponse(
                id=str(row.id),
                workspace_id=str(row.workspace_id),
                project_id=str(row.project_id),
                from_requirement_id=str(row.from_requirement_id),
                to_requirement_id=str(row.to_requirement_id),
                dependency_type=row.dependency_type,
                created_at=row.created_at,
            )

    async def delete_requirement_dependency(
        self, *, user_id: str, workspace_id: str, project_id: str, dependency_id: str
    ) -> None:
        ws_id, pid, did = _u(workspace_id), _u(project_id), _u(dependency_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(RequirementDependency).where(
                        RequirementDependency.id == did,
                        RequirementDependency.workspace_id == ws_id,
                        RequirementDependency.project_id == pid,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Requirement dependency not found.")
            await session.delete(row)

    # --- Blueprint Links ---
    async def list_blueprint_links(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[BlueprintLinkResponse]:
        ws_id, pid = _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(BlueprintLink).where(
                            BlueprintLink.workspace_id == ws_id,
                            BlueprintLink.project_id == pid,
                        )
                    )
                )
                .scalars()
                .all()
            )
            return [
                BlueprintLinkResponse(
                    id=str(r.id),
                    workspace_id=str(r.workspace_id),
                    project_id=str(r.project_id),
                    blueprint_version_id=str(r.blueprint_version_id),
                    entity_type=r.entity_type,
                    entity_id=str(r.entity_id),
                    relationship=r.relationship,
                    created_at=r.created_at,
                )
                for r in rows
            ]

    async def create_blueprint_link(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: BlueprintLinkCreateRequest,
    ) -> BlueprintLinkResponse:
        ws_id, pid = _u(workspace_id), _u(project_id)
        bp_id, eid = _u(payload.blueprint_version_id), _u(payload.entity_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            bp_ok = (
                await session.execute(
                    select(BlueprintVersion.id).where(
                        BlueprintVersion.id == bp_id,
                        BlueprintVersion.workspace_id == ws_id,
                        BlueprintVersion.project_id == pid,
                    )
                )
            ).scalar_one_or_none()
            if bp_ok is None:
                raise NotFoundError("Blueprint version not found.")
            row = BlueprintLink(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=pid,
                blueprint_version_id=bp_id,
                entity_type=payload.entity_type,
                entity_id=eid,
                relationship=payload.relationship,
            )
            session.add(row)
            await session.flush()
            await session.refresh(row)
            return BlueprintLinkResponse(
                id=str(row.id),
                workspace_id=str(row.workspace_id),
                project_id=str(row.project_id),
                blueprint_version_id=str(row.blueprint_version_id),
                entity_type=row.entity_type,
                entity_id=str(row.entity_id),
                relationship=row.relationship,
                created_at=row.created_at,
            )

    # --- Analysis Runs ---
    async def list_analysis_runs(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[AnalysisRunResponse]:
        ws_id, pid = _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(AnalysisRun)
                        .where(
                            AnalysisRun.workspace_id == ws_id,
                            AnalysisRun.project_id == pid,
                        )
                        .order_by(AnalysisRun.created_at.desc())
                        .limit(100)
                    )
                )
                .scalars()
                .all()
            )
            return [
                AnalysisRunResponse(
                    id=str(r.id),
                    workspace_id=str(r.workspace_id),
                    project_id=str(r.project_id),
                    source_request_id=str(r.source_request_id),
                    provider=r.provider,
                    model_name=r.model_name,
                    prompt_version=r.prompt_version,
                    schema_version=r.schema_version,
                    status=r.status,
                    validation_passed=r.validation_passed,
                    validation_summary_json=dict(r.validation_summary_json),
                    duration_ms=r.duration_ms,
                    started_at=r.started_at,
                    completed_at=r.completed_at,
                    created_by=str(r.created_by),
                    created_at=r.created_at,
                )
                for r in rows
            ]

    async def create_analysis_run(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        source_request_id: str,
        provider: str,
        model_name: str,
        prompt_version: str,
        schema_version: str,
        status: str,
        validation_passed: bool | None,
        validation_summary: dict[str, Any],
        duration_ms: int | None = None,
    ) -> AnalysisRunResponse:
        uid, ws_id, pid, src_id = (
            _u(user_id),
            _u(workspace_id),
            _u(project_id),
            _u(source_request_id),
        )
        now = datetime.now(tz=UTC)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = AnalysisRun(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=pid,
                source_request_id=src_id,
                provider=provider,
                model_name=model_name,
                prompt_version=prompt_version,
                schema_version=schema_version,
                status=status,
                validation_passed=validation_passed,
                validation_summary_json=validation_summary,
                duration_ms=duration_ms,
                started_at=now,
                completed_at=now,
                created_by=uid,
            )
            session.add(row)
            await session.flush()
            await session.refresh(row)
            return AnalysisRunResponse(
                id=str(row.id),
                workspace_id=str(row.workspace_id),
                project_id=str(row.project_id),
                source_request_id=str(row.source_request_id),
                provider=row.provider,
                model_name=row.model_name,
                prompt_version=row.prompt_version,
                schema_version=row.schema_version,
                status=row.status,
                validation_passed=row.validation_passed,
                validation_summary_json=dict(row.validation_summary_json),
                duration_ms=row.duration_ms,
                started_at=row.started_at,
                completed_at=row.completed_at,
                created_by=str(row.created_by),
                created_at=row.created_at,
            )

    # --- Safe Project Duplication ---
    async def duplicate_project(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> ProjectResponse:
        from app.repositories.precision_sqlalchemy import _to_project_dto

        uid, ws_id, pid = _u(user_id), _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            orig = (
                await session.execute(
                    select(Project).where(Project.id == pid, Project.workspace_id == ws_id)
                )
            ).scalar_one_or_none()
            if orig is None:
                raise NotFoundError("Project was not found.")
            actor = (
                await session.execute(
                    select(UserProfile.display_name).where(UserProfile.user_id == uid)
                )
            ).scalar_one_or_none() or "Authenticated Member"

            copy_name = f"{orig.name} (Copy)"[:240]
            new_proj = Project(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                owner_id=uid,
                name=copy_name,
                description=orig.description,
                lifecycle_status="DRAFT",
                job_state="NEEDS_REVIEW",
                settings_json=dict(orig.settings_json),
            )
            session.add(new_proj)
            await session.flush()

            src_rows = (
                (
                    await session.execute(
                        select(SourceRequest)
                        .where(
                            SourceRequest.workspace_id == ws_id,
                            SourceRequest.project_id == pid,
                        )
                        .order_by(SourceRequest.version_number.asc())
                    )
                )
                .scalars()
                .all()
            )
            src_map: dict[uuid.UUID, uuid.UUID] = {}
            for s_row in src_rows:
                ns_id = uuid.uuid4()
                src_map[s_row.id] = ns_id
                session.add(
                    SourceRequest(
                        id=ns_id,
                        workspace_id=ws_id,
                        project_id=new_proj.id,
                        version_number=s_row.version_number,
                        original_text=s_row.original_text,
                        content_sha256=s_row.content_sha256,
                        source_kind=s_row.source_kind,
                        metadata_json={"duplicated_from_project_id": str(pid)},
                        created_by=uid,
                    )
                )
            await session.flush()

            req_rows = (
                (
                    await session.execute(
                        select(Requirement).where(
                            Requirement.workspace_id == ws_id, Requirement.project_id == pid
                        )
                    )
                )
                .scalars()
                .all()
            )
            req_map: dict[uuid.UUID, uuid.UUID] = {}
            for r in req_rows:
                nr_id = uuid.uuid4()
                req_map[r.id] = nr_id
                session.add(
                    Requirement(
                        id=nr_id,
                        workspace_id=ws_id,
                        project_id=new_proj.id,
                        external_key=r.external_key,
                        title=r.title,
                        description=r.description,
                        state=r.state,
                        review_status=r.review_status,
                        manually_edited=r.manually_edited,
                        rationale=r.rationale,
                        why_it_matters=r.why_it_matters,
                        impact=r.impact,
                        clarification_note=r.clarification_note,
                        suggested_question=r.suggested_question,
                        version_number=1,
                        created_by=uid,
                    )
                )
            await session.flush()

            spans = (
                (
                    await session.execute(
                        select(EvidenceSpan).where(
                            EvidenceSpan.workspace_id == ws_id, EvidenceSpan.project_id == pid
                        )
                    )
                )
                .scalars()
                .all()
            )
            for sp in spans:
                new_rid = req_map.get(sp.requirement_id)
                new_sid = src_map.get(sp.source_request_id)
                if new_rid and new_sid:
                    session.add(
                        EvidenceSpan(
                            id=uuid.uuid4(),
                            workspace_id=ws_id,
                            project_id=new_proj.id,
                            requirement_id=new_rid,
                            source_request_id=new_sid,
                            offset_unit=sp.offset_unit,
                            start_offset=sp.start_offset,
                            end_offset=sp.end_offset,
                            quote_text=sp.quote_text,
                            verification_status=sp.verification_status,
                        )
                    )

            orig_brief = (
                await session.execute(
                    select(Brief)
                    .where(Brief.workspace_id == ws_id, Brief.project_id == pid)
                    .order_by(Brief.version_number.desc())
                    .limit(1)
                )
            ).scalar_one_or_none()
            new_brief = Brief(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=new_proj.id,
                title=f"{copy_name} - Brief"[:240],
                version_number=1,
                created_by=uid,
            )
            session.add(new_brief)
            await session.flush()
            orig_secs: dict[str, BriefSection] = {}
            if orig_brief:
                for sec in (
                    (
                        await session.execute(
                            select(BriefSection).where(BriefSection.brief_id == orig_brief.id)
                        )
                    )
                    .scalars()
                    .all()
                ):
                    orig_secs[sec.section_key] = sec
            for order, (sec_key, sec_title) in enumerate(CANONICAL_BRIEF_SECTION_KEYS, start=1):
                src_sec = orig_secs.get(sec_key)
                session.add(
                    BriefSection(
                        id=uuid.uuid4(),
                        workspace_id=ws_id,
                        project_id=new_proj.id,
                        brief_id=new_brief.id,
                        section_key=sec_key,
                        section_title=sec_title,
                        section_order=order,
                        content_markdown=src_sec.content_markdown if src_sec else "",
                        manually_edited=src_sec.manually_edited if src_sec else False,
                        updated_by=uid,
                    )
                )

            bp = BlueprintVersion(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=new_proj.id,
                version_number=1,
                snapshot_json={
                    "project_name": copy_name,
                    "duplicated_from_project_id": str(pid),
                    "requirement_count": len(req_rows),
                },
                change_summary=f"Duplicated from '{orig.name}'.",
                change_reason="Safe project duplication.",
                actor_user_id=uid,
                actor_name=str(actor),
                read_only=True,
            )
            session.add(bp)
            await session.flush()
            new_proj.current_blueprint_version_id = bp.id
            new_proj.updated_at = datetime.now(tz=UTC)
            _log_act(
                session,
                ws_id=ws_id,
                proj_id=new_proj.id,
                uid=uid,
                category="PROJECT",
                action="PROJECT_DUPLICATED",
                entity_type="PROJECT",
                entity_id=new_proj.id,
                summary=f"Duplicated '{orig.name}' into '{copy_name}'.",
            )
            await session.flush()
            await session.refresh(new_proj)
            return _to_project_dto(new_proj)

    # --- Source File Extractions & Exports ---
    async def list_source_file_extractions(
        self, *, user_id: str, workspace_id: str, project_id: str, file_id: str
    ) -> list[SourceFileExtractionResponse]:
        ws_id, pid, fid = _u(workspace_id), _u(project_id), _u(file_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(SourceFileExtraction)
                        .where(
                            SourceFileExtraction.workspace_id == ws_id,
                            SourceFileExtraction.project_id == pid,
                            SourceFileExtraction.source_file_id == fid,
                        )
                        .order_by(SourceFileExtraction.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [
                SourceFileExtractionResponse(
                    id=str(r.id),
                    workspace_id=str(r.workspace_id),
                    project_id=str(r.project_id),
                    source_file_id=str(r.source_file_id),
                    extractor_provider=r.extractor_provider,
                    extraction_status=r.extraction_status,
                    extracted_text=r.extracted_text,
                    page_provenance_json=list(r.page_provenance_json),
                    confidence_note=r.confidence_note,
                    error_message=r.error_message,
                    created_at=r.created_at,
                )
                for r in rows
            ]

    async def get_source_file(
        self, *, user_id: str, workspace_id: str, project_id: str, file_id: str
    ) -> SourceFileResponse | None:
        from app.repositories.precision_sqlalchemy import _to_source_file_dto

        ws_id, pid, fid = _u(workspace_id), _u(project_id), _u(file_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(SourceFile).where(
                        SourceFile.id == fid,
                        SourceFile.workspace_id == ws_id,
                        SourceFile.project_id == pid,
                    )
                )
            ).scalar_one_or_none()
            return _to_source_file_dto(row) if row is not None else None

    async def save_source_file_extraction(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        file_id: str,
        extractor_provider: str,
        extraction_status: str,
        extracted_text: str,
        page_provenance_json: list[dict[str, Any]],
        confidence_note: str,
        error_message: str | None,
    ) -> SourceFileExtractionResponse:
        uid, ws_id, pid, fid = _u(user_id), _u(workspace_id), _u(project_id), _u(file_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = SourceFileExtraction(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=pid,
                source_file_id=fid,
                extractor_provider=extractor_provider,
                extraction_status=extraction_status,
                extracted_text=extracted_text,
                page_provenance_json=page_provenance_json,
                confidence_note=confidence_note[:240],
                error_message=error_message,
                created_by=uid,
            )
            session.add(row)
            await session.flush()
            await session.refresh(row)
            return SourceFileExtractionResponse(
                id=str(row.id),
                workspace_id=str(row.workspace_id),
                project_id=str(row.project_id),
                source_file_id=str(row.source_file_id),
                extractor_provider=row.extractor_provider,
                extraction_status=row.extraction_status,
                extracted_text=row.extracted_text,
                page_provenance_json=list(row.page_provenance_json),
                confidence_note=row.confidence_note,
                error_message=row.error_message,
                created_at=row.created_at,
            )

    async def record_generated_export(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        export_format: str,
        storage_object_key: str | None,
        content_sha256: str,
        byte_size: int,
    ) -> ExportArtifactResponse:
        from app.repositories.precision_sqlalchemy import _to_export_dto

        uid, ws_id, pid = _u(user_id), _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = ExportArtifact(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=pid,
                export_format=export_format,
                storage_object_key=storage_object_key,
                content_sha256=content_sha256,
                byte_size=byte_size,
                status="READY",
                sharing_metadata_json={},
                created_by=uid,
            )
            session.add(row)
            _log_act(
                session,
                ws_id=ws_id,
                proj_id=pid,
                uid=uid,
                category="EXPORT",
                action="EXPORT_GENERATED",
                entity_type="EXPORT_ARTIFACT",
                entity_id=row.id,
                summary=f"Generated {export_format} export ({byte_size} bytes).",
            )
            await session.flush()
            await session.refresh(row)
            return _to_export_dto(row)

    # --- Privacy Export & Account Deletion Requests ---
    async def build_and_record_privacy_export(
        self, *, user_id: str
    ) -> tuple[PrivacyRequestResponse, dict[str, Any]]:
        import json

        uid = _u(user_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            profile = (
                await session.execute(select(UserProfile).where(UserProfile.user_id == uid))
            ).scalar_one_or_none()
            prefs = (
                await session.execute(select(UserPreferences).where(UserPreferences.user_id == uid))
            ).scalar_one_or_none()
            memberships = (
                (
                    await session.execute(
                        select(WorkspaceMembership).where(WorkspaceMembership.user_id == uid)
                    )
                )
                .scalars()
                .all()
            )
            ws_ids = [m.workspace_id for m in memberships]
            projects = (
                (
                    await session.execute(
                        select(Project).where(
                            Project.workspace_id.in_(ws_ids), Project.owner_id == uid
                        )
                    )
                )
                .scalars()
                .all()
                if ws_ids
                else []
            )
            decisions = (
                (
                    await session.execute(
                        select(DecisionRecord).where(DecisionRecord.actor_user_id == uid)
                    )
                )
                .scalars()
                .all()
            )
            export_data: dict[str, Any] = {
                "schema_version": "precision-privacy-export-v1",
                "exported_at": datetime.now(tz=UTC).isoformat(),
                "profile": (
                    {
                        "user_id": str(profile.user_id),
                        "display_name": profile.display_name,
                        "email": profile.email,
                        "created_at": profile.created_at.isoformat(),
                    }
                    if profile
                    else None
                ),
                "preferences": (
                    {
                        "theme": prefs.theme,
                        "locale": prefs.locale,
                        "email_notifications": prefs.email_notifications,
                    }
                    if prefs
                    else None
                ),
                "workspace_memberships": [
                    {"workspace_id": str(m.workspace_id), "role": m.role} for m in memberships
                ],
                "owned_projects": [
                    {
                        "id": str(p.id),
                        "name": p.name,
                        "lifecycle_status": p.lifecycle_status,
                        "created_at": p.created_at.isoformat(),
                    }
                    for p in projects
                ],
                "recorded_decisions": [
                    {
                        "id": str(d.id),
                        "title": d.title,
                        "status": d.status,
                        "decided_at": d.decided_at.isoformat(),
                    }
                    for d in decisions
                ],
            }
            payload_sha = _sha256_text(json.dumps(export_data, sort_keys=True, ensure_ascii=False))
            req = PrivacyRequest(
                id=uuid.uuid4(),
                user_id=uid,
                request_type="EXPORT",
                status="COMPLETED",
                dependency_summary_json={
                    "memberships": len(memberships),
                    "owned_projects": len(projects),
                    "decisions": len(decisions),
                },
                export_payload_sha256=payload_sha,
                notes="Personal data export generated (tenant-safe scope).",
                resolved_at=datetime.now(tz=UTC),
            )
            session.add(req)
            await session.flush()
            await session.refresh(req)
            return self._to_privacy_dto(req), export_data

    async def create_deletion_request(
        self, *, user_id: str, confirmation_phrase: str, notes: str
    ) -> PrivacyRequestResponse:
        if confirmation_phrase.strip() != "DELETE MY ACCOUNT":
            raise ValidationAppError(
                "Type exactly 'DELETE MY ACCOUNT' to confirm your account deletion request."
            )
        uid = _u(user_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            proj_count = (
                await session.execute(select(func.count(Project.id)).where(Project.owner_id == uid))
            ).scalar_one()
            src_count = (
                await session.execute(
                    select(func.count(SourceRequest.id)).where(SourceRequest.created_by == uid)
                )
            ).scalar_one()
            bp_count = (
                await session.execute(
                    select(func.count(BlueprintVersion.id)).where(
                        BlueprintVersion.actor_user_id == uid
                    )
                )
            ).scalar_one()
            ev_count = (
                await session.execute(
                    select(func.count(EntityVersion.id)).where(EntityVersion.actor_user_id == uid)
                )
            ).scalar_one()
            has_immutable = (src_count + bp_count + ev_count) > 0
            req = PrivacyRequest(
                id=uuid.uuid4(),
                user_id=uid,
                request_type="ACCOUNT_DELETION",
                status="BLOCKED_RETENTION" if has_immutable else "PENDING",
                confirmation_phrase="DELETE MY ACCOUNT",
                dependency_summary_json={
                    "owned_projects": int(proj_count),
                    "immutable_source_requests": int(src_count),
                    "immutable_blueprint_versions": int(bp_count),
                    "immutable_entity_versions": int(ev_count),
                    "retention_action_required": (
                        "Anonymize PII / policy-approved purge (immutable triggers preserved)."
                        if has_immutable
                        else "Eligible for owner-reviewed account erasure."
                    ),
                },
                notes=(notes or "Deletion request recorded; no records destructively removed.")[
                    :500
                ],
            )
            session.add(req)
            await session.flush()
            await session.refresh(req)
            return self._to_privacy_dto(req)

    async def list_privacy_requests(self, *, user_id: str) -> list[PrivacyRequestResponse]:
        uid = _u(user_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(PrivacyRequest)
                        .where(PrivacyRequest.user_id == uid)
                        .order_by(PrivacyRequest.requested_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [self._to_privacy_dto(r) for r in rows]

    async def cancel_privacy_request(
        self, *, user_id: str, request_id: str
    ) -> PrivacyRequestResponse:
        uid, rid = _u(user_id), _u(request_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(PrivacyRequest).where(
                        PrivacyRequest.id == rid, PrivacyRequest.user_id == uid
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Privacy request not found.")
            if row.status == "COMPLETED":
                raise ConflictError("Completed export requests cannot be cancelled.")
            row.status = "CANCELLED"
            row.resolved_at = datetime.now(tz=UTC)
            await session.flush()
            await session.refresh(row)
            return self._to_privacy_dto(row)

    @staticmethod
    def _to_privacy_dto(row: PrivacyRequest) -> PrivacyRequestResponse:
        return PrivacyRequestResponse(
            id=str(row.id),
            user_id=str(row.user_id),
            request_type=row.request_type,
            status=row.status,
            dependency_summary_json=dict(row.dependency_summary_json),
            export_payload_sha256=row.export_payload_sha256,
            notes=row.notes,
            requested_at=row.requested_at,
            resolved_at=row.resolved_at,
        )

    # --- Workspace Invitations (token hash only, never raw token persisted) ---
    async def list_invitations(
        self, *, user_id: str, workspace_id: str
    ) -> list[WorkspaceInvitationResponse]:
        ws_id = _u(workspace_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(WorkspaceInvitation)
                        .where(WorkspaceInvitation.workspace_id == ws_id)
                        .order_by(WorkspaceInvitation.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [
                WorkspaceInvitationResponse(
                    id=str(r.id),
                    workspace_id=str(r.workspace_id),
                    email=r.email,
                    role=r.role,
                    status=r.status,
                    expires_at=r.expires_at,
                    created_at=r.created_at,
                )
                for r in rows
            ]

    async def create_invitation(
        self,
        *,
        user_id: str,
        workspace_id: str,
        payload: WorkspaceInvitationCreateRequest,
    ) -> WorkspaceInvitationResponse:
        uid, ws_id = _u(user_id), _u(workspace_id)
        normalized_email = payload.email.strip().lower()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", normalized_email):
            raise ValidationAppError("Please provide a valid email address for the invitation.")
        raw_token = secrets.token_urlsafe(32)
        token_hash = _sha256_text(raw_token)
        now = datetime.now(tz=UTC)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            existing_pending = (
                await session.execute(
                    select(WorkspaceInvitation.id).where(
                        WorkspaceInvitation.workspace_id == ws_id,
                        WorkspaceInvitation.email == normalized_email,
                        WorkspaceInvitation.status == "PENDING",
                        WorkspaceInvitation.expires_at > now,
                    )
                )
            ).scalar_one_or_none()
            if existing_pending is not None:
                raise ConflictError(
                    f"An active pending invitation already exists for {normalized_email}."
                )
            row = WorkspaceInvitation(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                email=normalized_email,
                role=payload.role,
                token_hash=token_hash,
                status="PENDING",
                invited_by=uid,
                expires_at=now + timedelta(days=payload.expires_days),
            )
            session.add(row)
            await session.flush()
            await session.refresh(row)
            return WorkspaceInvitationResponse(
                id=str(row.id),
                workspace_id=str(row.workspace_id),
                email=row.email,
                role=row.role,
                status=row.status,
                expires_at=row.expires_at,
                created_at=row.created_at,
            )

    async def revoke_invitation(
        self, *, user_id: str, workspace_id: str, invitation_id: str
    ) -> None:
        ws_id, iid = _u(workspace_id), _u(invitation_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(WorkspaceInvitation).where(
                        WorkspaceInvitation.id == iid,
                        WorkspaceInvitation.workspace_id == ws_id,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Invitation not found.")
            row.status = "REVOKED"
            await session.flush()

    # --- Collaboration Review Comments ---
    async def list_comments(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[ProjectCommentResponse]:
        ws_id, pid = _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(ProjectComment)
                        .where(
                            ProjectComment.workspace_id == ws_id,
                            ProjectComment.project_id == pid,
                        )
                        .order_by(ProjectComment.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [self._to_comment_dto(r) for r in rows]

    async def create_comment(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ProjectCommentCreateRequest,
    ) -> ProjectCommentResponse:
        uid, ws_id, pid = _u(user_id), _u(workspace_id), _u(project_id)
        eid = _u(payload.entity_id) if payload.entity_id else None
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            # Server-side author attribution (never trusts client-supplied author_name).
            author_name = (
                await session.execute(
                    select(UserProfile.display_name).where(UserProfile.user_id == uid)
                )
            ).scalar_one_or_none() or "Authenticated Member"
            row = ProjectComment(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=pid,
                entity_type=payload.entity_type,
                entity_id=eid,
                author_user_id=uid,
                author_name=str(author_name),
                body=payload.body.strip(),
                status="OPEN",
            )
            session.add(row)
            await session.flush()
            await session.refresh(row)
            return self._to_comment_dto(row)

    async def update_comment(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        comment_id: str,
        payload: ProjectCommentUpdateRequest,
        is_admin: bool,
    ) -> ProjectCommentResponse:
        uid, ws_id, pid, cid = _u(user_id), _u(workspace_id), _u(project_id), _u(comment_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(ProjectComment).where(
                        ProjectComment.id == cid,
                        ProjectComment.workspace_id == ws_id,
                        ProjectComment.project_id == pid,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Comment not found.")
            if row.author_user_id != uid and not is_admin:
                raise AuthorizationError("Only the comment author or workspace admin may edit it.")
            if payload.body is not None:
                row.body = payload.body.strip()
            if payload.status is not None:
                row.status = payload.status
            row.updated_at = datetime.now(tz=UTC)
            await session.flush()
            await session.refresh(row)
            return self._to_comment_dto(row)

    async def delete_comment(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        comment_id: str,
        is_admin: bool,
    ) -> None:
        uid, ws_id, pid, cid = _u(user_id), _u(workspace_id), _u(project_id), _u(comment_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(ProjectComment).where(
                        ProjectComment.id == cid,
                        ProjectComment.workspace_id == ws_id,
                        ProjectComment.project_id == pid,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Comment not found.")
            if row.author_user_id != uid and not is_admin:
                raise AuthorizationError(
                    "Only the comment author or workspace admin may delete it."
                )
            await session.delete(row)

    @staticmethod
    def _to_comment_dto(row: ProjectComment) -> ProjectCommentResponse:
        return ProjectCommentResponse(
            id=str(row.id),
            workspace_id=str(row.workspace_id),
            project_id=str(row.project_id),
            entity_type=row.entity_type,
            entity_id=str(row.entity_id) if row.entity_id else None,
            author_user_id=str(row.author_user_id),
            author_name=row.author_name,
            body=row.body,
            status=row.status,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    # --- Stage 4 Workstream C: Persisted Priya Conversations & Messages ---
    async def list_assistant_conversations(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[AssistantConversationResponse]:
        uid, ws_id, pid = _u(user_id), _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(AssistantConversation)
                        .where(
                            AssistantConversation.workspace_id == ws_id,
                            AssistantConversation.project_id == pid,
                            AssistantConversation.user_id == uid,
                            AssistantConversation.status == "ACTIVE",
                        )
                        .order_by(AssistantConversation.updated_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [self._to_conv_dto(r) for r in rows]

    async def create_assistant_conversation(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: AssistantConversationCreateRequest,
    ) -> AssistantConversationResponse:
        uid, ws_id, pid = _u(user_id), _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = AssistantConversation(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=pid,
                user_id=uid,
                title=payload.title.strip() or "Priya Conversation",
                status="ACTIVE",
            )
            session.add(row)
            await session.flush()
            await session.refresh(row)
            return self._to_conv_dto(row)

    async def list_assistant_messages(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        conversation_id: str,
    ) -> list[AssistantMessageResponse]:
        uid, ws_id, pid, cid = _u(user_id), _u(workspace_id), _u(project_id), _u(conversation_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            conv = (
                await session.execute(
                    select(AssistantConversation).where(
                        AssistantConversation.id == cid,
                        AssistantConversation.workspace_id == ws_id,
                        AssistantConversation.project_id == pid,
                        AssistantConversation.user_id == uid,
                    )
                )
            ).scalar_one_or_none()
            if conv is None:
                raise NotFoundError("Conversation was not found.")
            rows = (
                (
                    await session.execute(
                        select(AssistantMessage)
                        .where(AssistantMessage.conversation_id == cid)
                        .order_by(AssistantMessage.created_at.asc())
                    )
                )
                .scalars()
                .all()
            )
            return [self._to_msg_dto(r) for r in rows]

    async def append_assistant_turn(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        conversation_id: str | None,
        user_message: str,
        assistant_reply: str,
        assistant_mode: str,
        provider: str,
        model: str,
        citations_json: list[dict[str, Any]],
    ) -> tuple[str, str, str]:
        uid, ws_id, pid = _u(user_id), _u(workspace_id), _u(project_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            conv: AssistantConversation | None = None
            if conversation_id:
                cid = _u(conversation_id)
                conv = (
                    await session.execute(
                        select(AssistantConversation).where(
                            AssistantConversation.id == cid,
                            AssistantConversation.workspace_id == ws_id,
                            AssistantConversation.project_id == pid,
                            AssistantConversation.user_id == uid,
                        )
                    )
                ).scalar_one_or_none()
                if conv is None:
                    raise NotFoundError("Conversation was not found.")
            if conv is None:
                title = (user_message.strip()[:80] or "Priya Conversation").replace("\n", " ")
                conv = AssistantConversation(
                    id=uuid.uuid4(),
                    workspace_id=ws_id,
                    project_id=pid,
                    user_id=uid,
                    title=title,
                    status="ACTIVE",
                )
                session.add(conv)
                await session.flush()

            umsg = AssistantMessage(
                id=uuid.uuid4(),
                conversation_id=conv.id,
                workspace_id=ws_id,
                role="USER",
                content=user_message.strip()[:12000],
                mode="user_input",
                provider=None,
                model=None,
                citations_json=[],
            )
            amsg = AssistantMessage(
                id=uuid.uuid4(),
                conversation_id=conv.id,
                workspace_id=ws_id,
                role="ASSISTANT",
                content=assistant_reply.strip()[:12000],
                mode=assistant_mode,
                provider=provider,
                model=model,
                citations_json=citations_json,
            )
            conv.updated_at = datetime.now(tz=UTC)
            session.add(umsg)
            session.add(amsg)
            await session.flush()
            return str(conv.id), str(umsg.id), str(amsg.id)

    async def delete_assistant_conversation(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        conversation_id: str,
    ) -> None:
        uid, ws_id, pid, cid = _u(user_id), _u(workspace_id), _u(project_id), _u(conversation_id)
        async with self._require_sf()() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            conv = (
                await session.execute(
                    select(AssistantConversation).where(
                        AssistantConversation.id == cid,
                        AssistantConversation.workspace_id == ws_id,
                        AssistantConversation.project_id == pid,
                        AssistantConversation.user_id == uid,
                    )
                )
            ).scalar_one_or_none()
            if conv is None:
                raise NotFoundError("Conversation was not found.")
            await session.delete(conv)

    @staticmethod
    def _to_conv_dto(row: AssistantConversation) -> AssistantConversationResponse:
        return AssistantConversationResponse(
            id=str(row.id),
            workspace_id=str(row.workspace_id),
            project_id=str(row.project_id) if row.project_id else None,
            user_id=str(row.user_id),
            title=row.title,
            status=row.status,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    @staticmethod
    def _to_msg_dto(row: AssistantMessage) -> AssistantMessageResponse:
        return AssistantMessageResponse(
            id=str(row.id),
            conversation_id=str(row.conversation_id),
            role=row.role,
            content=row.content,
            mode=row.mode,
            provider=row.provider,
            model=row.model,
            citations_json=list(row.citations_json),
            created_at=row.created_at,
        )
