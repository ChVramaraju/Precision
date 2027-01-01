"""Async SQLAlchemy PostgreSQL repository for all Precision core product domains.

Security & invariant guarantees:
- Every transaction executes `apply_rls_user_context(session, user_id)` (`SET LOCAL`).
- Every query explicitly filters by `workspace_id` (and `project_id` where scoped) so
  defense-in-depth holds even before a NOBYPASSRLS runtime role is cut over.
- Original client requests are stored verbatim with SHA-256 hash.
- Restoring Blueprint or Entity versions always appends a new immutable version row.
- Every mutation appends an attributed ActivityEvent row.
"""

from __future__ import annotations

import hashlib
import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.errors import ConflictError, NotFoundError
from app.db.models.auth_identity import UserProfile, Workspace, WorkspaceMembership
from app.db.models.precision_core import (
    ActivityEvent,
    ArchitectureEdge,
    ArchitectureNode,
    BlueprintVersion,
    Brief,
    BriefSection,
    ClarificationQuestion,
    DecisionRecord,
    Deliverable,
    EntityVersion,
    EvidenceSpan,
    ExportArtifact,
    Project,
    Requirement,
    RequirementGap,
    SourceFile,
    SourceRequest,
    VisualPreviewSpec,
)
from app.db.session import apply_rls_user_context
from app.domain.auth_policy import WorkspaceRole
from app.domain.enums import (
    CANONICAL_BRIEF_SECTION_KEYS,
    ArchitectureKind,
    DeliverableApprovalState,
    GapKind,
    OffsetUnit,
    Priority,
    ProcessingJobState,
    ProjectLifecycleStatus,
    ProposalStatus,
    QuestionOrigin,
    QuestionStatus,
    RequirementState,
    ReviewStatus,
)
from app.observability.logging import request_id_ctx
from app.schemas.precision import (
    ActivityCategory,
    ActivityEventResponse,
    ArchitectureEdgeResponse,
    ArchitectureNodeCreateRequest,
    ArchitectureNodeResponse,
    ArchitectureNodeUpdateRequest,
    BlueprintCreateRequest,
    BlueprintVersionResponse,
    BriefCreateRequest,
    BriefResponse,
    BriefSectionResponse,
    BriefSectionUpdateRequest,
    BriefStatus,
    ClarificationCreateRequest,
    ClarificationResponse,
    ClarificationUpdateRequest,
    DecisionCreateRequest,
    DecisionResponse,
    DecisionUpdateRequest,
    DeliverableCreateRequest,
    DeliverableResponse,
    DeliverableStatus,
    DeliverableUpdateRequest,
    EntityVersionResponse,
    EvidenceSpanCreateRequest,
    EvidenceSpanResponse,
    EvidenceVerificationStatus,
    ExportArtifactResponse,
    ExportCreateRequest,
    ExportFormat,
    ExportStatus,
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
    ScanStatus,
    SourceFileCreateRequest,
    SourceFileResponse,
    SourceKind,
    SourceRequestCreateRequest,
    SourceRequestResponse,
    StorageProvider,
    VersionEntityType,
    VersionRestoreRequest,
    VisualPreviewCreateRequest,
    VisualPreviewResponse,
    WorkspaceCreateRequest,
    WorkspaceMemberResponse,
    WorkspaceResponse,
    WorkspaceUpdateRequest,
)


def _uuid(raw: str) -> uuid.UUID:
    return uuid.UUID(raw)


def _opt_uuid(raw: str | None) -> uuid.UUID | None:
    return uuid.UUID(raw) if raw is not None else None


def _sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _log_activity(
    session: AsyncSession,
    *,
    workspace_id: uuid.UUID,
    project_id: uuid.UUID | None,
    actor_user_id: uuid.UUID,
    category: ActivityCategory,
    action: str,
    entity_type: str,
    entity_id: uuid.UUID | None,
    summary: str,
) -> None:
    session.add(
        ActivityEvent(
            id=uuid.uuid4(),
            workspace_id=workspace_id,
            project_id=project_id,
            actor_user_id=actor_user_id,
            category=category,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            summary=summary[:500],
            metadata_json={},
            request_id=request_id_ctx.get(),
        )
    )


def _to_project_dto(row: Project) -> ProjectResponse:
    return ProjectResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        owner_id=str(row.owner_id),
        name=row.name,
        description=row.description,
        lifecycle_status=ProjectLifecycleStatus(row.lifecycle_status),
        job_state=ProcessingJobState(row.job_state),
        settings_json=dict(row.settings_json),
        current_blueprint_version_id=(
            str(row.current_blueprint_version_id) if row.current_blueprint_version_id else None
        ),
        current_version_number=row.current_version_number,
        created_at=row.created_at,
        updated_at=row.updated_at,
        archived_at=row.archived_at,
    )


def _to_source_dto(row: SourceRequest) -> SourceRequestResponse:
    return SourceRequestResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        version_number=row.version_number,
        original_text=row.original_text,
        content_sha256=row.content_sha256,
        source_kind=row.source_kind,
        metadata_json=dict(row.metadata_json),
        created_by=str(row.created_by),
        created_at=row.created_at,
    )


def _to_source_file_dto(row: SourceFile) -> SourceFileResponse:
    return SourceFileResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        source_request_id=str(row.source_request_id) if row.source_request_id else None,
        original_filename=row.original_filename,
        content_type=row.content_type,
        byte_size=row.byte_size,
        sha256_hash=row.sha256_hash,
        storage_provider=row.storage_provider,
        storage_object_key=row.storage_object_key,
        scan_status=row.scan_status,
        uploaded_by=str(row.uploaded_by),
        created_at=row.created_at,
    )


def _to_evidence_dto(row: EvidenceSpan) -> EvidenceSpanResponse:
    return EvidenceSpanResponse(
        id=str(row.id),
        requirement_id=str(row.requirement_id),
        source_request_id=str(row.source_request_id),
        offset_unit=OffsetUnit(row.offset_unit),
        start_offset=row.start_offset,
        end_offset=row.end_offset,
        quote_text=row.quote_text,
        verification_status=row.verification_status,
        created_at=row.created_at,
    )


def _to_req_dto(row: Requirement, evidence: list[EvidenceSpan]) -> RequirementResponse:
    return RequirementResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        external_key=row.external_key,
        title=row.title,
        description=row.description,
        state=RequirementState(row.state),
        review_status=ReviewStatus(row.review_status),
        manually_edited=row.manually_edited,
        rationale=row.rationale,
        why_it_matters=row.why_it_matters,
        impact=row.impact,
        clarification_note=row.clarification_note,
        suggested_question=row.suggested_question,
        approved_by_decision_id=(
            str(row.approved_by_decision_id) if row.approved_by_decision_id else None
        ),
        version_number=row.version_number,
        evidence_spans=[_to_evidence_dto(e) for e in evidence],
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_gap_dto(row: RequirementGap) -> GapResponse:
    return GapResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        external_key=row.external_key,
        kind=GapKind(row.kind),
        title=row.title,
        description=row.description,
        priority=Priority(row.priority),
        why_it_matters=row.why_it_matters,
        impact=row.impact,
        suggested_resolution=row.suggested_resolution,
        related_requirement_ids=list(row.related_requirement_ids),
        resolved=row.resolved,
        provenance=row.provenance,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_clarification_dto(row: ClarificationQuestion) -> ClarificationResponse:
    return ClarificationResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        external_key=row.external_key,
        gap_id=str(row.gap_id) if row.gap_id else None,
        requirement_id=str(row.requirement_id) if row.requirement_id else None,
        question_text=row.question_text,
        reason=row.reason,
        priority=Priority(row.priority),
        suggested_options_json=list(row.suggested_options_json),
        status=QuestionStatus(row.status),
        origin=QuestionOrigin(row.origin),
        client_answer=row.client_answer,
        answer_actor=row.answer_actor,
        answer_role=row.answer_role,
        answered_at=row.answered_at,
        approved_by=str(row.approved_by) if row.approved_by else None,
        approved_at=row.approved_at,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_arch_dto(row: ArchitectureNode) -> ArchitectureNodeResponse:
    return ArchitectureNodeResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        external_key=row.external_key,
        parent_node_id=str(row.parent_node_id) if row.parent_node_id else None,
        kind=ArchitectureKind(row.kind),
        name=row.name,
        summary=row.summary,
        technical_rationale=row.technical_rationale,
        proposal_status=ProposalStatus(row.proposal_status),
        proposal_version=row.proposal_version,
        related_requirement_ids=list(row.related_requirement_ids),
        component_metadata_json=dict(row.component_metadata_json),
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_preview_dto(row: VisualPreviewSpec) -> VisualPreviewResponse:
    return VisualPreviewResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        architecture_node_id=str(row.architecture_node_id) if row.architecture_node_id else None,
        title=row.title,
        route_path=row.route_path,
        schema_version=row.schema_version,
        version_number=row.version_number,
        spec_json=dict(row.spec_json),
        validation_valid=row.validation_valid,
        validation_errors_json=list(row.validation_errors_json),
        node_count=row.node_count,
        byte_length=row.byte_length,
        max_depth_seen=row.max_depth_seen,
        is_manually_edited=row.is_manually_edited,
        metadata_json=dict(row.metadata_json),
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_decision_dto(row: DecisionRecord) -> DecisionResponse:
    return DecisionResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        external_key=row.external_key,
        title=row.title,
        description=row.description,
        status=ProposalStatus(row.status),
        options_json=list(row.options_json),
        rationale=row.rationale,
        scope_impact=row.scope_impact,
        timeline_impact=row.timeline_impact,
        cost_impact=row.cost_impact,
        dependency_impact=row.dependency_impact,
        architecture_impact=row.architecture_impact,
        affected_entities_json=dict(row.affected_entities_json),
        actor_user_id=str(row.actor_user_id) if row.actor_user_id else None,
        actor_name=row.actor_name,
        actor_role=row.actor_role,
        decided_at=row.decided_at,
        created_at=row.created_at,
    )


def _to_bp_dto(row: BlueprintVersion) -> BlueprintVersionResponse:
    return BlueprintVersionResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        version_number=row.version_number,
        parent_version_id=str(row.parent_version_id) if row.parent_version_id else None,
        restored_from_version_id=(
            str(row.restored_from_version_id) if row.restored_from_version_id else None
        ),
        schema_version=row.schema_version,
        snapshot_json=dict(row.snapshot_json),
        change_summary=row.change_summary,
        change_reason=row.change_reason,
        actor_user_id=str(row.actor_user_id) if row.actor_user_id else None,
        actor_name=row.actor_name,
        read_only=row.read_only,
        created_at=row.created_at,
    )


def _to_brief_section_dto(row: BriefSection) -> BriefSectionResponse:
    return BriefSectionResponse(
        id=str(row.id),
        brief_id=str(row.brief_id),
        section_key=row.section_key,
        section_title=row.section_title,
        section_order=row.section_order,
        content_markdown=row.content_markdown,
        approved_content_markdown=row.approved_content_markdown,
        manually_edited=row.manually_edited,
        updated_at=row.updated_at,
    )


def _to_deliverable_dto(row: Deliverable) -> DeliverableResponse:
    return DeliverableResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        external_key=row.external_key,
        title=row.title,
        description=row.description,
        approval_state=DeliverableApprovalState(row.approval_state),
        priority=Priority(row.priority),
        status=row.status,
        completed=row.completed,
        related_requirement_id=(
            str(row.related_requirement_id) if row.related_requirement_id else None
        ),
        approved_by_decision_id=(
            str(row.approved_by_decision_id) if row.approved_by_decision_id else None
        ),
        depends_on_ids=list(row.depends_on_ids),
        notes=row.notes,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_export_dto(row: ExportArtifact) -> ExportArtifactResponse:
    return ExportArtifactResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        blueprint_version_id=str(row.blueprint_version_id) if row.blueprint_version_id else None,
        brief_id=str(row.brief_id) if row.brief_id else None,
        export_format=row.export_format,
        storage_object_key=row.storage_object_key,
        content_sha256=row.content_sha256,
        byte_size=row.byte_size,
        status=row.status,
        sharing_metadata_json=dict(row.sharing_metadata_json),
        created_by=str(row.created_by),
        created_at=row.created_at,
    )


def _to_entity_version_dto(row: EntityVersion) -> EntityVersionResponse:
    return EntityVersionResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id),
        entity_type=row.entity_type,
        entity_id=str(row.entity_id),
        version_number=row.version_number,
        parent_version_id=str(row.parent_version_id) if row.parent_version_id else None,
        restored_from_version_id=(
            str(row.restored_from_version_id) if row.restored_from_version_id else None
        ),
        snapshot_json=dict(row.snapshot_json),
        change_summary=row.change_summary,
        change_reason=row.change_reason,
        actor_user_id=str(row.actor_user_id) if row.actor_user_id else None,
        actor_name=row.actor_name,
        read_only=row.read_only,
        created_at=row.created_at,
    )


def _to_activity_dto(row: ActivityEvent) -> ActivityEventResponse:
    return ActivityEventResponse(
        id=str(row.id),
        workspace_id=str(row.workspace_id),
        project_id=str(row.project_id) if row.project_id else None,
        actor_user_id=str(row.actor_user_id) if row.actor_user_id else None,
        category=row.category,
        action=row.action,
        entity_type=row.entity_type,
        entity_id=str(row.entity_id) if row.entity_id else None,
        summary=row.summary,
        metadata_json=dict(row.metadata_json),
        request_id=row.request_id,
        occurred_at=row.occurred_at,
    )


class SqlAlchemyPrecisionRepository:
    """PostgreSQL-backed repository for all Precision core domains."""

    def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
        self._session_factory = session_factory

    @property
    def is_backed(self) -> bool:
        return True

    # --- Workspaces ---
    async def list_workspaces(self, *, user_id: str) -> list[WorkspaceResponse]:
        uid = _uuid(user_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                await session.execute(
                    select(Workspace, WorkspaceMembership.role)
                    .join(WorkspaceMembership, WorkspaceMembership.workspace_id == Workspace.id)
                    .where(WorkspaceMembership.user_id == uid)
                    .order_by(Workspace.created_at.asc())
                )
            ).all()
            return [
                WorkspaceResponse(
                    id=str(ws.id),
                    name=ws.name,
                    slug=ws.slug,
                    created_by=str(ws.created_by),
                    is_personal=ws.is_personal,
                    role=WorkspaceRole(role),
                    created_at=ws.created_at,
                    updated_at=ws.updated_at,
                )
                for ws, role in rows
            ]

    async def create_workspace(
        self, *, user_id: str, payload: WorkspaceCreateRequest
    ) -> WorkspaceResponse:
        uid = _uuid(user_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            ws = Workspace(
                id=uuid.uuid4(),
                name=payload.name.strip(),
                slug=payload.slug.strip().lower(),
                created_by=uid,
                is_personal=False,
            )
            session.add(ws)
            await session.flush()
            session.add(
                WorkspaceMembership(
                    id=uuid.uuid4(),
                    workspace_id=ws.id,
                    user_id=uid,
                    role=WorkspaceRole.OWNER.value,
                )
            )
            _log_activity(
                session,
                workspace_id=ws.id,
                project_id=None,
                actor_user_id=uid,
                category="WORKSPACE",
                action="WORKSPACE_CREATED",
                entity_type="WORKSPACE",
                entity_id=ws.id,
                summary=f"Created workspace '{ws.name}'.",
            )
            await session.flush()
            return WorkspaceResponse(
                id=str(ws.id),
                name=ws.name,
                slug=ws.slug,
                created_by=str(ws.created_by),
                is_personal=ws.is_personal,
                role=WorkspaceRole.OWNER,
                created_at=ws.created_at,
                updated_at=ws.updated_at,
            )

    async def get_workspace_for_user(
        self, *, user_id: str, workspace_id: str
    ) -> tuple[WorkspaceResponse, WorkspaceRole] | None:
        uid, ws_id = _uuid(user_id), _uuid(workspace_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(Workspace, WorkspaceMembership.role)
                    .join(WorkspaceMembership, WorkspaceMembership.workspace_id == Workspace.id)
                    .where(Workspace.id == ws_id, WorkspaceMembership.user_id == uid)
                )
            ).first()
            if row is None:
                return None
            ws, role_str = row
            role = WorkspaceRole(role_str)
            return (
                WorkspaceResponse(
                    id=str(ws.id),
                    name=ws.name,
                    slug=ws.slug,
                    created_by=str(ws.created_by),
                    is_personal=ws.is_personal,
                    role=role,
                    created_at=ws.created_at,
                    updated_at=ws.updated_at,
                ),
                role,
            )

    async def update_workspace(
        self, *, user_id: str, workspace_id: str, payload: WorkspaceUpdateRequest
    ) -> WorkspaceResponse:
        uid, ws_id = _uuid(user_id), _uuid(workspace_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(Workspace, WorkspaceMembership.role)
                    .join(WorkspaceMembership, WorkspaceMembership.workspace_id == Workspace.id)
                    .where(Workspace.id == ws_id, WorkspaceMembership.user_id == uid)
                )
            ).first()
            if row is None:
                raise NotFoundError("Workspace was not found.")
            ws, role_str = row
            ws.name = payload.name.strip()
            ws.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws.id,
                project_id=None,
                actor_user_id=uid,
                category="WORKSPACE",
                action="WORKSPACE_UPDATED",
                entity_type="WORKSPACE",
                entity_id=ws.id,
                summary=f"Renamed workspace to '{ws.name}'.",
            )
            await session.flush()
            return WorkspaceResponse(
                id=str(ws.id),
                name=ws.name,
                slug=ws.slug,
                created_by=str(ws.created_by),
                is_personal=ws.is_personal,
                role=WorkspaceRole(role_str),
                created_at=ws.created_at,
                updated_at=ws.updated_at,
            )

    async def list_workspace_members(
        self, *, user_id: str, workspace_id: str
    ) -> list[WorkspaceMemberResponse]:
        ws_id = _uuid(workspace_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                await session.execute(
                    select(WorkspaceMembership, UserProfile)
                    .join(UserProfile, UserProfile.user_id == WorkspaceMembership.user_id)
                    .where(WorkspaceMembership.workspace_id == ws_id)
                    .order_by(WorkspaceMembership.created_at.asc())
                )
            ).all()
            return [
                WorkspaceMemberResponse(
                    id=str(m.id),
                    workspace_id=str(m.workspace_id),
                    user_id=str(m.user_id),
                    display_name=p.display_name,
                    email=p.email,
                    role=WorkspaceRole(m.role),
                    created_at=m.created_at,
                )
                for m, p in rows
            ]

    async def list_workspace_activity(
        self, *, user_id: str, workspace_id: str, limit: int = 50
    ) -> list[ActivityEventResponse]:
        ws_id = _uuid(workspace_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(ActivityEvent)
                        .where(ActivityEvent.workspace_id == ws_id)
                        .order_by(ActivityEvent.occurred_at.desc())
                        .limit(limit)
                    )
                )
                .scalars()
                .all()
            )
            return [_to_activity_dto(r) for r in rows]

    # --- Projects ---
    async def resolve_project_access(
        self, *, user_id: str, project_id: str
    ) -> tuple[str, WorkspaceRole] | None:
        uid, proj_id = _uuid(user_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(Project.workspace_id, WorkspaceMembership.role)
                    .join(
                        WorkspaceMembership,
                        WorkspaceMembership.workspace_id == Project.workspace_id,
                    )
                    .where(Project.id == proj_id, WorkspaceMembership.user_id == uid)
                )
            ).first()
            if row is None:
                return None
            return str(row[0]), WorkspaceRole(row[1])

    async def list_projects(self, *, user_id: str, workspace_id: str) -> list[ProjectResponse]:
        ws_id = _uuid(workspace_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(Project)
                        .where(Project.workspace_id == ws_id)
                        .order_by(Project.updated_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_project_dto(r) for r in rows]

    async def create_project(
        self, *, user_id: str, workspace_id: str, payload: ProjectCreateRequest
    ) -> ProjectResponse:
        uid, ws_id = _uuid(user_id), _uuid(workspace_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            project = Project(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                owner_id=uid,
                name=payload.name.strip(),
                description=payload.description,
                settings_json=dict(payload.settings_json),
            )
            session.add(project)
            await session.flush()

            if payload.original_request is not None:
                src = SourceRequest(
                    id=uuid.uuid4(),
                    workspace_id=ws_id,
                    project_id=project.id,
                    version_number=1,
                    original_text=payload.original_request,
                    content_sha256=_sha256_text(payload.original_request),
                    source_kind="PASTED_TEXT",
                    metadata_json={},
                    created_by=uid,
                )
                session.add(src)

            # Seed canonical 9-section Brief v1 (honest empty sections — zero fabricated AI text).
            brief = Brief(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=project.id,
                title=f"{project.name} — Brief",
                version_number=1,
                created_by=uid,
            )
            session.add(brief)
            await session.flush()
            for order, (sec_key, sec_title) in enumerate(CANONICAL_BRIEF_SECTION_KEYS, start=1):
                session.add(
                    BriefSection(
                        id=uuid.uuid4(),
                        workspace_id=ws_id,
                        project_id=project.id,
                        brief_id=brief.id,
                        section_key=sec_key,
                        section_title=sec_title,
                        section_order=order,
                        content_markdown="",
                        updated_by=uid,
                    )
                )

            bp = BlueprintVersion(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=project.id,
                version_number=1,
                snapshot_json={
                    "project_name": project.name,
                    "has_source_request": payload.original_request is not None,
                    "brief_version": 1,
                },
                change_summary="Initial project record created (awaiting discovery review).",
                change_reason="Project creation baseline.",
                actor_user_id=uid,
                actor_name=(
                    await session.execute(
                        select(UserProfile.display_name).where(UserProfile.user_id == uid)
                    )
                ).scalar_one_or_none()
                or "Authenticated Member",
                read_only=True,
            )
            session.add(bp)
            await session.flush()
            project.current_blueprint_version_id = bp.id
            project.updated_at = datetime.now(tz=UTC)

            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=project.id,
                actor_user_id=uid,
                category="PROJECT",
                action="PROJECT_CREATED",
                entity_type="PROJECT",
                entity_id=project.id,
                summary=f"Created project '{project.name}'.",
            )
            await session.flush()
            await session.refresh(project)
            return _to_project_dto(project)

    async def get_project(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> ProjectResponse | None:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(Project).where(Project.id == proj_id, Project.workspace_id == ws_id)
                )
            ).scalar_one_or_none()
            return _to_project_dto(row) if row is not None else None

    async def update_project(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ProjectUpdateRequest,
    ) -> ProjectResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            project = (
                await session.execute(
                    select(Project).where(Project.id == proj_id, Project.workspace_id == ws_id)
                )
            ).scalar_one_or_none()
            if project is None:
                raise NotFoundError("Project was not found.")
            if payload.name is not None:
                project.name = payload.name.strip()
            if payload.description is not None:
                project.description = payload.description
            if payload.lifecycle_status is not None:
                project.lifecycle_status = payload.lifecycle_status.value
                if payload.lifecycle_status == ProjectLifecycleStatus.ARCHIVED:
                    project.archived_at = datetime.now(tz=UTC)
            if payload.settings_json is not None:
                project.settings_json = dict(payload.settings_json)
            project.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="PROJECT",
                action="PROJECT_UPDATED",
                entity_type="PROJECT",
                entity_id=proj_id,
                summary=f"Updated project '{project.name}'.",
            )
            await session.flush()
            return _to_project_dto(project)

    async def delete_project(self, *, user_id: str, workspace_id: str, project_id: str) -> None:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            project = (
                await session.execute(
                    select(Project).where(Project.id == proj_id, Project.workspace_id == ws_id)
                )
            ).scalar_one_or_none()
            if project is None:
                raise NotFoundError("Project was not found.")
            has_immutable_history = (
                (
                    await session.execute(
                        select(SourceRequest.id)
                        .where(
                            SourceRequest.workspace_id == ws_id,
                            SourceRequest.project_id == proj_id,
                        )
                        .limit(1)
                    )
                ).scalar_one_or_none()
                is not None
                or (
                    await session.execute(
                        select(BlueprintVersion.id)
                        .where(
                            BlueprintVersion.workspace_id == ws_id,
                            BlueprintVersion.project_id == proj_id,
                        )
                        .limit(1)
                    )
                ).scalar_one_or_none()
                is not None
                or (
                    await session.execute(
                        select(EntityVersion.id)
                        .where(
                            EntityVersion.workspace_id == ws_id,
                            EntityVersion.project_id == proj_id,
                        )
                        .limit(1)
                    )
                ).scalar_one_or_none()
                is not None
                or (
                    await session.execute(
                        select(ActivityEvent.id)
                        .where(
                            ActivityEvent.workspace_id == ws_id,
                            ActivityEvent.project_id == proj_id,
                        )
                        .limit(1)
                    )
                ).scalar_one_or_none()
                is not None
            )
            if has_immutable_history:
                raise ConflictError(
                    "Projects with immutable source requests, blueprint versions, or activity "
                    "history cannot be hard-deleted. Archive the project instead to preserve "
                    "traceability."
                )
            proj_name = project.name
            await session.delete(project)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=None,
                actor_user_id=uid,
                category="PROJECT",
                action="PROJECT_DELETED",
                entity_type="PROJECT",
                entity_id=proj_id,
                summary=f"Deleted project '{proj_name}'.",
            )

    async def update_gap(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        gap_id: str,
        payload: GapUpdateRequest,
    ) -> GapResponse:
        uid, ws_id, proj_id, g_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(gap_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(RequirementGap).where(
                        RequirementGap.id == g_id,
                        RequirementGap.workspace_id == ws_id,
                        RequirementGap.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Gap or conflict record was not found.")
            row.resolved = payload.resolved
            row.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="REQUIREMENT",
                action="GAP_STATUS_UPDATED",
                entity_type="REQUIREMENT_GAP",
                entity_id=row.id,
                summary=f"Marked {row.external_key} resolved={row.resolved}.",
            )
            await session.flush()
            return _to_gap_dto(row)

    async def delete_clarification(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        question_id: str,
    ) -> None:
        uid, ws_id, proj_id, q_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(question_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(ClarificationQuestion).where(
                        ClarificationQuestion.id == q_id,
                        ClarificationQuestion.workspace_id == ws_id,
                        ClarificationQuestion.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Clarification question was not found.")
            ext_key = row.external_key
            await session.delete(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="CLARIFICATION",
                action="CLARIFICATION_DELETED",
                entity_type="CLARIFICATION",
                entity_id=q_id,
                summary=f"Deleted clarification question {ext_key}.",
            )

    async def update_decision(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        decision_id: str,
        payload: DecisionUpdateRequest,
    ) -> DecisionResponse:
        uid, ws_id, proj_id, d_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(decision_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(DecisionRecord).where(
                        DecisionRecord.id == d_id,
                        DecisionRecord.workspace_id == ws_id,
                        DecisionRecord.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Decision record was not found.")
            row.status = payload.status.value
            if payload.rationale is not None:
                row.rationale = payload.rationale
            if payload.scope_impact is not None:
                row.scope_impact = payload.scope_impact
            if payload.timeline_impact is not None:
                row.timeline_impact = payload.timeline_impact
            if payload.cost_impact is not None:
                row.cost_impact = payload.cost_impact
            if payload.dependency_impact is not None:
                row.dependency_impact = payload.dependency_impact
            if payload.architecture_impact is not None:
                row.architecture_impact = payload.architecture_impact
            # Server-side actor attribution: resolve display name from user_profiles.
            profile_name = (
                await session.execute(
                    select(UserProfile.display_name).where(UserProfile.user_id == uid)
                )
            ).scalar_one_or_none()
            member_role = (
                await session.execute(
                    select(WorkspaceMembership.role).where(
                        WorkspaceMembership.workspace_id == ws_id,
                        WorkspaceMembership.user_id == uid,
                    )
                )
            ).scalar_one_or_none()
            row.actor_name = str(profile_name).strip() if profile_name else row.actor_name
            row.actor_role = str(member_role) if member_role else row.actor_role
            row.actor_user_id = uid
            row.decided_at = datetime.now(tz=UTC)
            row.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="DECISION",
                action="DECISION_UPDATED",
                entity_type="DECISION",
                entity_id=row.id,
                summary=f"Updated decision {row.external_key} ({row.status}).",
            )
            await session.flush()
            return _to_decision_dto(row)

    async def get_project_bundle(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> ProjectBundleResponse | None:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            project = (
                await session.execute(
                    select(Project).where(Project.id == proj_id, Project.workspace_id == ws_id)
                )
            ).scalar_one_or_none()
            if project is None:
                return None

            sources = (
                (
                    await session.execute(
                        select(SourceRequest)
                        .where(
                            SourceRequest.workspace_id == ws_id,
                            SourceRequest.project_id == proj_id,
                        )
                        .order_by(SourceRequest.version_number.asc())
                    )
                )
                .scalars()
                .all()
            )
            files = (
                (
                    await session.execute(
                        select(SourceFile)
                        .where(
                            SourceFile.workspace_id == ws_id,
                            SourceFile.project_id == proj_id,
                        )
                        .order_by(SourceFile.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            reqs = (
                (
                    await session.execute(
                        select(Requirement)
                        .where(
                            Requirement.workspace_id == ws_id,
                            Requirement.project_id == proj_id,
                        )
                        .order_by(Requirement.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            spans = (
                (
                    await session.execute(
                        select(EvidenceSpan).where(
                            EvidenceSpan.workspace_id == ws_id,
                            EvidenceSpan.project_id == proj_id,
                        )
                    )
                )
                .scalars()
                .all()
            )
            spans_by_req: dict[uuid.UUID, list[EvidenceSpan]] = {}
            for sp in spans:
                spans_by_req.setdefault(sp.requirement_id, []).append(sp)

            gaps = (
                (
                    await session.execute(
                        select(RequirementGap)
                        .where(
                            RequirementGap.workspace_id == ws_id,
                            RequirementGap.project_id == proj_id,
                        )
                        .order_by(RequirementGap.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            clars = (
                (
                    await session.execute(
                        select(ClarificationQuestion)
                        .where(
                            ClarificationQuestion.workspace_id == ws_id,
                            ClarificationQuestion.project_id == proj_id,
                        )
                        .order_by(ClarificationQuestion.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            arch = (
                (
                    await session.execute(
                        select(ArchitectureNode)
                        .where(
                            ArchitectureNode.workspace_id == ws_id,
                            ArchitectureNode.project_id == proj_id,
                        )
                        .order_by(ArchitectureNode.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            arch_edges = (
                (
                    await session.execute(
                        select(ArchitectureEdge)
                        .where(
                            ArchitectureEdge.workspace_id == ws_id,
                            ArchitectureEdge.project_id == proj_id,
                        )
                        .order_by(ArchitectureEdge.created_at.asc())
                    )
                )
                .scalars()
                .all()
            )
            previews = (
                (
                    await session.execute(
                        select(VisualPreviewSpec)
                        .where(
                            VisualPreviewSpec.workspace_id == ws_id,
                            VisualPreviewSpec.project_id == proj_id,
                        )
                        .order_by(VisualPreviewSpec.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            decisions = (
                (
                    await session.execute(
                        select(DecisionRecord)
                        .where(
                            DecisionRecord.workspace_id == ws_id,
                            DecisionRecord.project_id == proj_id,
                        )
                        .order_by(DecisionRecord.decided_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            bps = (
                (
                    await session.execute(
                        select(BlueprintVersion)
                        .where(
                            BlueprintVersion.workspace_id == ws_id,
                            BlueprintVersion.project_id == proj_id,
                        )
                        .order_by(BlueprintVersion.version_number.desc())
                    )
                )
                .scalars()
                .all()
            )
            briefs = (
                (
                    await session.execute(
                        select(Brief)
                        .where(Brief.workspace_id == ws_id, Brief.project_id == proj_id)
                        .order_by(Brief.version_number.desc())
                    )
                )
                .scalars()
                .all()
            )
            secs = (
                (
                    await session.execute(
                        select(BriefSection)
                        .where(
                            BriefSection.workspace_id == ws_id,
                            BriefSection.project_id == proj_id,
                        )
                        .order_by(BriefSection.section_order.asc())
                    )
                )
                .scalars()
                .all()
            )
            secs_by_brief: dict[uuid.UUID, list[BriefSection]] = {}
            for sec in secs:
                secs_by_brief.setdefault(sec.brief_id, []).append(sec)

            delivs = (
                (
                    await session.execute(
                        select(Deliverable)
                        .where(
                            Deliverable.workspace_id == ws_id,
                            Deliverable.project_id == proj_id,
                        )
                        .order_by(Deliverable.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            exports = (
                (
                    await session.execute(
                        select(ExportArtifact)
                        .where(
                            ExportArtifact.workspace_id == ws_id,
                            ExportArtifact.project_id == proj_id,
                        )
                        .order_by(ExportArtifact.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            vers = (
                (
                    await session.execute(
                        select(EntityVersion)
                        .where(
                            EntityVersion.workspace_id == ws_id,
                            EntityVersion.project_id == proj_id,
                        )
                        .order_by(EntityVersion.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            acts = (
                (
                    await session.execute(
                        select(ActivityEvent)
                        .where(
                            ActivityEvent.workspace_id == ws_id,
                            ActivityEvent.project_id == proj_id,
                        )
                        .order_by(ActivityEvent.occurred_at.desc())
                        .limit(50)
                    )
                )
                .scalars()
                .all()
            )

            return ProjectBundleResponse(
                project=_to_project_dto(project),
                source_requests=[_to_source_dto(r) for r in sources],
                source_files=[_to_source_file_dto(r) for r in files],
                requirements=[_to_req_dto(r, spans_by_req.get(r.id, [])) for r in reqs],
                gaps=[_to_gap_dto(r) for r in gaps],
                clarifications=[_to_clarification_dto(r) for r in clars],
                architecture_nodes=[_to_arch_dto(r) for r in arch],
                architecture_edges=[
                    ArchitectureEdgeResponse(
                        id=str(e.id),
                        workspace_id=str(e.workspace_id),
                        project_id=str(e.project_id),
                        from_node_id=str(e.from_node_id),
                        to_node_id=str(e.to_node_id),
                        edge_type=e.edge_type,
                        created_at=e.created_at,
                    )
                    for e in arch_edges
                ],
                visual_previews=[_to_preview_dto(r) for r in previews],
                decisions=[_to_decision_dto(r) for r in decisions],
                blueprint_versions=[_to_bp_dto(r) for r in bps],
                briefs=[
                    BriefResponse(
                        id=str(b.id),
                        workspace_id=str(b.workspace_id),
                        project_id=str(b.project_id),
                        blueprint_version_id=(
                            str(b.blueprint_version_id) if b.blueprint_version_id else None
                        ),
                        title=b.title,
                        version_number=b.version_number,
                        status=b.status,
                        read_only=b.read_only,
                        sections=[_to_brief_section_dto(s) for s in secs_by_brief.get(b.id, [])],
                        created_at=b.created_at,
                        updated_at=b.updated_at,
                    )
                    for b in briefs
                ],
                deliverables=[_to_deliverable_dto(r) for r in delivs],
                exports=[_to_export_dto(r) for r in exports],
                versions=[_to_entity_version_dto(r) for r in vers],
                activities=[_to_activity_dto(r) for r in acts],
            )

    async def list_project_activity(
        self, *, user_id: str, workspace_id: str, project_id: str, limit: int = 50
    ) -> list[ActivityEventResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(ActivityEvent)
                        .where(
                            ActivityEvent.workspace_id == ws_id,
                            ActivityEvent.project_id == proj_id,
                        )
                        .order_by(ActivityEvent.occurred_at.desc())
                        .limit(limit)
                    )
                )
                .scalars()
                .all()
            )
            return [_to_activity_dto(r) for r in rows]

    # --- Source intake ---
    async def list_source_requests(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[SourceRequestResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(SourceRequest)
                        .where(
                            SourceRequest.workspace_id == ws_id,
                            SourceRequest.project_id == proj_id,
                        )
                        .order_by(SourceRequest.version_number.asc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_source_dto(r) for r in rows]

    async def create_source_request(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: SourceRequestCreateRequest,
    ) -> SourceRequestResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            max_ver = (
                await session.execute(
                    select(func.coalesce(func.max(SourceRequest.version_number), 0)).where(
                        SourceRequest.workspace_id == ws_id,
                        SourceRequest.project_id == proj_id,
                    )
                )
            ).scalar_one()
            row = SourceRequest(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                version_number=int(max_ver) + 1,
                original_text=payload.original_text,
                content_sha256=_sha256_text(payload.original_text),
                source_kind=payload.source_kind,
                metadata_json=dict(payload.metadata_json),
                created_by=uid,
            )
            session.add(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="SOURCE",
                action="SOURCE_REQUEST_RECORDED",
                entity_type="SOURCE_REQUEST",
                entity_id=row.id,
                summary=f"Recorded verbatim source request v{row.version_number}.",
            )
            await session.flush()
            return _to_source_dto(row)

    async def list_source_files(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[SourceFileResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(SourceFile)
                        .where(
                            SourceFile.workspace_id == ws_id,
                            SourceFile.project_id == proj_id,
                        )
                        .order_by(SourceFile.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_source_file_dto(r) for r in rows]

    async def create_source_file(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: SourceFileCreateRequest,
    ) -> SourceFileResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = SourceFile(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                source_request_id=_opt_uuid(payload.source_request_id),
                original_filename=payload.original_filename.strip(),
                content_type=payload.content_type.strip(),
                byte_size=payload.byte_size,
                sha256_hash=payload.sha256_hash.lower(),
                storage_provider=payload.storage_provider,
                storage_object_key=payload.storage_object_key.strip(),
                scan_status="PENDING",
                uploaded_by=uid,
            )
            session.add(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="SOURCE",
                action="SOURCE_FILE_REGISTERED",
                entity_type="SOURCE_FILE",
                entity_id=row.id,
                summary=f"Registered source file metadata '{row.original_filename}'.",
            )
            await session.flush()
            return _to_source_file_dto(row)

    # --- Requirements & Evidence ---
    async def list_requirements(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[RequirementResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            reqs = (
                (
                    await session.execute(
                        select(Requirement)
                        .where(
                            Requirement.workspace_id == ws_id,
                            Requirement.project_id == proj_id,
                        )
                        .order_by(Requirement.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            spans = (
                (
                    await session.execute(
                        select(EvidenceSpan).where(
                            EvidenceSpan.workspace_id == ws_id,
                            EvidenceSpan.project_id == proj_id,
                        )
                    )
                )
                .scalars()
                .all()
            )
            by_req: dict[uuid.UUID, list[EvidenceSpan]] = {}
            for sp in spans:
                by_req.setdefault(sp.requirement_id, []).append(sp)
            return [_to_req_dto(r, by_req.get(r.id, [])) for r in reqs]

    async def get_source_request_text(
        self, *, user_id: str, workspace_id: str, project_id: str, source_request_id: str
    ) -> str | None:
        ws_id, proj_id, src_id = (
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(source_request_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            return (
                await session.execute(
                    select(SourceRequest.original_text).where(
                        SourceRequest.id == src_id,
                        SourceRequest.workspace_id == ws_id,
                        SourceRequest.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()

    async def create_requirement(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: RequirementCreateRequest,
    ) -> RequirementResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            req = Requirement(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                external_key=payload.external_key.strip(),
                title=payload.title.strip(),
                description=payload.description,
                state=payload.state.value,
                rationale=payload.rationale,
                why_it_matters=payload.why_it_matters,
                impact=payload.impact,
                clarification_note=payload.clarification_note,
                suggested_question=payload.suggested_question,
                approved_by_decision_id=_opt_uuid(payload.approved_by_decision_id),
                created_by=uid,
                updated_by=uid,
            )
            session.add(req)
            await session.flush()
            created_spans: list[EvidenceSpan] = []
            if payload.evidence is not None:
                ev = EvidenceSpan(
                    id=uuid.uuid4(),
                    workspace_id=ws_id,
                    project_id=proj_id,
                    requirement_id=req.id,
                    source_request_id=_uuid(payload.evidence.source_request_id),
                    offset_unit=OffsetUnit.UNICODE_CODEPOINT.value,
                    start_offset=payload.evidence.start_offset,
                    end_offset=payload.evidence.end_offset,
                    quote_text=payload.evidence.quote_text,
                    verification_status="VERIFIED",
                )
                session.add(ev)
                created_spans.append(ev)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="REQUIREMENT",
                action="REQUIREMENT_CREATED",
                entity_type="REQUIREMENT",
                entity_id=req.id,
                summary=f"Created requirement {req.external_key} ({req.state}).",
            )
            await session.flush()
            return _to_req_dto(req, created_spans)

    async def update_requirement(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        requirement_id: str,
        payload: RequirementUpdateRequest,
    ) -> RequirementResponse:
        uid, ws_id, proj_id, req_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(requirement_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            req = (
                await session.execute(
                    select(Requirement).where(
                        Requirement.id == req_id,
                        Requirement.workspace_id == ws_id,
                        Requirement.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()
            if req is None:
                raise NotFoundError("Requirement was not found.")
            if payload.title is not None:
                req.title = payload.title.strip()
            if payload.description is not None:
                req.description = payload.description
            if payload.state is not None:
                req.state = payload.state.value
            if payload.review_status is not None:
                req.review_status = payload.review_status.value
            if payload.rationale is not None:
                req.rationale = payload.rationale
            if payload.why_it_matters is not None:
                req.why_it_matters = payload.why_it_matters
            if payload.impact is not None:
                req.impact = payload.impact
            if payload.clarification_note is not None:
                req.clarification_note = payload.clarification_note
            if payload.suggested_question is not None:
                req.suggested_question = payload.suggested_question
            if payload.approved_by_decision_id is not None:
                req.approved_by_decision_id = _uuid(payload.approved_by_decision_id)
            req.manually_edited = payload.manually_edited
            req.version_number += 1
            req.updated_by = uid
            req.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="REQUIREMENT",
                action="REQUIREMENT_UPDATED",
                entity_type="REQUIREMENT",
                entity_id=req.id,
                summary=f"Updated requirement {req.external_key} (v{req.version_number}).",
            )
            spans = (
                (
                    await session.execute(
                        select(EvidenceSpan).where(EvidenceSpan.requirement_id == req.id)
                    )
                )
                .scalars()
                .all()
            )
            await session.flush()
            return _to_req_dto(req, list(spans))

    async def add_evidence_span(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        requirement_id: str,
        payload: EvidenceSpanCreateRequest,
    ) -> EvidenceSpanResponse:
        uid, ws_id, proj_id, req_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(requirement_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            ev = EvidenceSpan(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                requirement_id=req_id,
                source_request_id=_uuid(payload.source_request_id),
                offset_unit=OffsetUnit.UNICODE_CODEPOINT.value,
                start_offset=payload.start_offset,
                end_offset=payload.end_offset,
                quote_text=payload.quote_text,
                verification_status="VERIFIED",
            )
            session.add(ev)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="REQUIREMENT",
                action="EVIDENCE_ATTACHED",
                entity_type="EVIDENCE_SPAN",
                entity_id=ev.id,
                summary="Attached verified UNICODE_CODEPOINT evidence span.",
            )
            await session.flush()
            return _to_evidence_dto(ev)

    # --- Gaps & Clarifications ---
    async def list_gaps(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[GapResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(RequirementGap)
                        .where(
                            RequirementGap.workspace_id == ws_id,
                            RequirementGap.project_id == proj_id,
                        )
                        .order_by(RequirementGap.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_gap_dto(r) for r in rows]

    async def create_gap(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: GapCreateRequest,
    ) -> GapResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = RequirementGap(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                external_key=payload.external_key.strip(),
                kind=payload.kind.value,
                title=payload.title.strip(),
                description=payload.description,
                priority=payload.priority.value,
                why_it_matters=payload.why_it_matters,
                impact=payload.impact,
                suggested_resolution=payload.suggested_resolution,
                related_requirement_ids=list(payload.related_requirement_ids),
                provenance=payload.provenance,
            )
            session.add(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="REQUIREMENT",
                action="GAP_RECORDED",
                entity_type="REQUIREMENT_GAP",
                entity_id=row.id,
                summary=f"Recorded {row.kind} '{row.external_key}'.",
            )
            await session.flush()
            return _to_gap_dto(row)

    async def list_clarifications(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[ClarificationResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(ClarificationQuestion)
                        .where(
                            ClarificationQuestion.workspace_id == ws_id,
                            ClarificationQuestion.project_id == proj_id,
                        )
                        .order_by(ClarificationQuestion.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_clarification_dto(r) for r in rows]

    async def create_clarification(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ClarificationCreateRequest,
    ) -> ClarificationResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = ClarificationQuestion(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                external_key=payload.external_key.strip(),
                gap_id=_opt_uuid(payload.gap_id),
                requirement_id=_opt_uuid(payload.requirement_id),
                question_text=payload.question_text.strip(),
                reason=payload.reason,
                priority=payload.priority.value,
                suggested_options_json=list(payload.suggested_options_json),
                origin=payload.origin.value,
            )
            session.add(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="CLARIFICATION",
                action="CLARIFICATION_CREATED",
                entity_type="CLARIFICATION",
                entity_id=row.id,
                summary=f"Created clarification question {row.external_key}.",
            )
            await session.flush()
            return _to_clarification_dto(row)

    async def update_clarification(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        question_id: str,
        payload: ClarificationUpdateRequest,
    ) -> ClarificationResponse:
        uid, ws_id, proj_id, q_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(question_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(ClarificationQuestion).where(
                        ClarificationQuestion.id == q_id,
                        ClarificationQuestion.workspace_id == ws_id,
                        ClarificationQuestion.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Clarification question was not found.")
            if payload.question_text is not None:
                row.question_text = payload.question_text.strip()
            if payload.reason is not None:
                row.reason = payload.reason.strip()
            if payload.priority is not None:
                row.priority = payload.priority.value
            if payload.client_answer is not None:
                row.client_answer = payload.client_answer
                row.answered_at = datetime.now(tz=UTC)
            if payload.answer_actor is not None:
                row.answer_actor = payload.answer_actor.strip()
            if payload.answer_role is not None:
                row.answer_role = payload.answer_role.strip()
            if payload.status is not None:
                row.status = payload.status
            if payload.approve:
                row.approved_by = uid
                row.approved_at = datetime.now(tz=UTC)
            row.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="CLARIFICATION",
                action="CLARIFICATION_UPDATED",
                entity_type="CLARIFICATION",
                entity_id=row.id,
                summary=f"Updated clarification {row.external_key} ({row.status}).",
            )
            await session.flush()
            return _to_clarification_dto(row)

    # --- Architecture ---
    async def list_architecture_nodes(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[ArchitectureNodeResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(ArchitectureNode)
                        .where(
                            ArchitectureNode.workspace_id == ws_id,
                            ArchitectureNode.project_id == proj_id,
                        )
                        .order_by(ArchitectureNode.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_arch_dto(r) for r in rows]

    async def create_architecture_node(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ArchitectureNodeCreateRequest,
    ) -> ArchitectureNodeResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = ArchitectureNode(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                external_key=payload.external_key.strip(),
                parent_node_id=_opt_uuid(payload.parent_node_id),
                kind=payload.kind.value,
                name=payload.name.strip(),
                summary=payload.summary,
                technical_rationale=payload.technical_rationale,
                proposal_status=payload.proposal_status.value,
                related_requirement_ids=list(payload.related_requirement_ids),
                component_metadata_json=dict(payload.component_metadata_json),
                created_by=uid,
                updated_by=uid,
            )
            session.add(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="ARCHITECTURE",
                action="ARCHITECTURE_NODE_CREATED",
                entity_type="ARCHITECTURE_NODE",
                entity_id=row.id,
                summary=f"Created architecture node {row.external_key} ({row.proposal_status}).",
            )
            await session.flush()
            return _to_arch_dto(row)

    async def update_architecture_node(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        node_id: str,
        payload: ArchitectureNodeUpdateRequest,
    ) -> ArchitectureNodeResponse:
        uid, ws_id, proj_id, n_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(node_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(ArchitectureNode).where(
                        ArchitectureNode.id == n_id,
                        ArchitectureNode.workspace_id == ws_id,
                        ArchitectureNode.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Architecture node was not found.")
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
            if payload.component_metadata_json is not None:
                row.component_metadata_json = dict(payload.component_metadata_json)
            row.proposal_version += 1
            row.updated_by = uid
            row.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="ARCHITECTURE",
                action="ARCHITECTURE_NODE_UPDATED",
                entity_type="ARCHITECTURE_NODE",
                entity_id=row.id,
                summary=f"Updated architecture node {row.external_key} ({row.proposal_status}).",
            )
            await session.flush()
            return _to_arch_dto(row)

    # --- Visual Preview Studio ---
    async def list_visual_previews(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[VisualPreviewResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(VisualPreviewSpec)
                        .where(
                            VisualPreviewSpec.workspace_id == ws_id,
                            VisualPreviewSpec.project_id == proj_id,
                        )
                        .order_by(VisualPreviewSpec.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_preview_dto(r) for r in rows]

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
    ) -> VisualPreviewResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            max_ver = (
                await session.execute(
                    select(func.coalesce(func.max(VisualPreviewSpec.version_number), 0)).where(
                        VisualPreviewSpec.workspace_id == ws_id,
                        VisualPreviewSpec.project_id == proj_id,
                        VisualPreviewSpec.route_path == payload.route_path.strip(),
                    )
                )
            ).scalar_one()
            row = VisualPreviewSpec(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                architecture_node_id=_opt_uuid(payload.architecture_node_id),
                title=payload.title.strip(),
                route_path=payload.route_path.strip(),
                schema_version="visual-spec-v1",
                version_number=int(max_ver) + 1,
                spec_json=dict(payload.spec_json),
                validation_valid=validation_valid,
                validation_errors_json=list(validation_errors),
                node_count=node_count,
                byte_length=byte_length,
                max_depth_seen=max_depth_seen,
                is_manually_edited=payload.is_manually_edited,
                metadata_json=dict(payload.metadata_json),
                created_by=uid,
            )
            session.add(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="PREVIEW",
                action="PREVIEW_SPEC_SAVED",
                entity_type="VISUAL_SPEC",
                entity_id=row.id,
                summary=f"Saved visual-spec-v1 preview '{row.route_path}' v{row.version_number}.",
            )
            await session.flush()
            return _to_preview_dto(row)

    # --- Decisions ---
    async def list_decisions(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[DecisionResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(DecisionRecord)
                        .where(
                            DecisionRecord.workspace_id == ws_id,
                            DecisionRecord.project_id == proj_id,
                        )
                        .order_by(DecisionRecord.decided_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_decision_dto(r) for r in rows]

    async def create_decision(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: DecisionCreateRequest,
    ) -> DecisionResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = DecisionRecord(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                external_key=payload.external_key.strip(),
                title=payload.title.strip(),
                description=payload.description,
                status=payload.status.value,
                options_json=list(payload.options_json),
                rationale=payload.rationale,
                scope_impact=payload.scope_impact,
                timeline_impact=payload.timeline_impact,
                cost_impact=payload.cost_impact,
                dependency_impact=payload.dependency_impact,
                architecture_impact=payload.architecture_impact,
                affected_entities_json=dict(payload.affected_entities_json),
                actor_user_id=uid,
                actor_name=payload.actor_name.strip(),
                actor_role=payload.actor_role.strip(),
                decided_at=datetime.now(tz=UTC),
            )
            session.add(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="DECISION",
                action="DECISION_RECORDED",
                entity_type="DECISION",
                entity_id=row.id,
                summary=f"Recorded decision {row.external_key} ({row.status}).",
            )
            await session.flush()
            return _to_decision_dto(row)

    # --- Blueprints ---
    async def list_blueprint_versions(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[BlueprintVersionResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(BlueprintVersion)
                        .where(
                            BlueprintVersion.workspace_id == ws_id,
                            BlueprintVersion.project_id == proj_id,
                        )
                        .order_by(BlueprintVersion.version_number.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_bp_dto(r) for r in rows]

    async def create_blueprint_version(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: BlueprintCreateRequest,
    ) -> BlueprintVersionResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            latest = (
                await session.execute(
                    select(BlueprintVersion)
                    .where(
                        BlueprintVersion.workspace_id == ws_id,
                        BlueprintVersion.project_id == proj_id,
                    )
                    .order_by(BlueprintVersion.version_number.desc())
                    .limit(1)
                )
            ).scalar_one_or_none()
            next_num = (latest.version_number + 1) if latest is not None else 1
            bp = BlueprintVersion(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                version_number=next_num,
                parent_version_id=latest.id if latest is not None else None,
                snapshot_json=dict(payload.snapshot_json),
                change_summary=payload.change_summary.strip(),
                change_reason=payload.change_reason,
                actor_user_id=uid,
                actor_name=payload.actor_name.strip(),
                read_only=True,
            )
            session.add(bp)
            await session.flush()
            project = (
                await session.execute(
                    select(Project).where(Project.id == proj_id, Project.workspace_id == ws_id)
                )
            ).scalar_one()
            project.current_blueprint_version_id = bp.id
            project.current_version_number = next_num
            project.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="BLUEPRINT",
                action="BLUEPRINT_VERSION_CREATED",
                entity_type="BLUEPRINT",
                entity_id=bp.id,
                summary=f"Created immutable blueprint version v{bp.version_number}.",
            )
            await session.flush()
            return _to_bp_dto(bp)

    async def restore_blueprint_version(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        version_id: str,
        payload: VersionRestoreRequest,
    ) -> BlueprintVersionResponse:
        uid, ws_id, proj_id, src_ver_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(version_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            target = (
                await session.execute(
                    select(BlueprintVersion).where(
                        BlueprintVersion.id == src_ver_id,
                        BlueprintVersion.workspace_id == ws_id,
                        BlueprintVersion.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()
            if target is None:
                raise NotFoundError("Target blueprint version was not found.")
            latest = (
                await session.execute(
                    select(BlueprintVersion)
                    .where(
                        BlueprintVersion.workspace_id == ws_id,
                        BlueprintVersion.project_id == proj_id,
                    )
                    .order_by(BlueprintVersion.version_number.desc())
                    .limit(1)
                )
            ).scalar_one()
            restored = BlueprintVersion(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                version_number=latest.version_number + 1,
                parent_version_id=latest.id,
                restored_from_version_id=target.id,
                schema_version=target.schema_version,
                snapshot_json=dict(target.snapshot_json),
                change_summary=payload.change_summary.strip(),
                change_reason=payload.change_reason,
                actor_user_id=uid,
                actor_name=payload.actor_name.strip(),
                read_only=True,
            )
            session.add(restored)
            await session.flush()
            project = (
                await session.execute(
                    select(Project).where(Project.id == proj_id, Project.workspace_id == ws_id)
                )
            ).scalar_one()
            project.current_blueprint_version_id = restored.id
            project.current_version_number = restored.version_number
            project.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="VERSION",
                action="BLUEPRINT_VERSION_RESTORED",
                entity_type="BLUEPRINT",
                entity_id=restored.id,
                summary=(
                    f"Restored v{target.version_number} as new immutable "
                    f"blueprint v{restored.version_number}."
                ),
            )
            await session.flush()
            return _to_bp_dto(restored)

    # --- Briefs ---
    async def list_briefs(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[BriefResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            briefs = (
                (
                    await session.execute(
                        select(Brief)
                        .where(Brief.workspace_id == ws_id, Brief.project_id == proj_id)
                        .order_by(Brief.version_number.desc())
                    )
                )
                .scalars()
                .all()
            )
            sections = (
                (
                    await session.execute(
                        select(BriefSection)
                        .where(
                            BriefSection.workspace_id == ws_id,
                            BriefSection.project_id == proj_id,
                        )
                        .order_by(BriefSection.section_order.asc())
                    )
                )
                .scalars()
                .all()
            )
            by_brief: dict[uuid.UUID, list[BriefSection]] = {}
            for sec in sections:
                by_brief.setdefault(sec.brief_id, []).append(sec)
            return [
                BriefResponse(
                    id=str(b.id),
                    workspace_id=str(b.workspace_id),
                    project_id=str(b.project_id),
                    blueprint_version_id=(
                        str(b.blueprint_version_id) if b.blueprint_version_id else None
                    ),
                    title=b.title,
                    version_number=b.version_number,
                    status=b.status,
                    read_only=b.read_only,
                    sections=[_to_brief_section_dto(s) for s in by_brief.get(b.id, [])],
                    created_at=b.created_at,
                    updated_at=b.updated_at,
                )
                for b in briefs
            ]

    async def create_brief(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: BriefCreateRequest,
    ) -> BriefResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            max_ver = (
                await session.execute(
                    select(func.coalesce(func.max(Brief.version_number), 0)).where(
                        Brief.workspace_id == ws_id,
                        Brief.project_id == proj_id,
                    )
                )
            ).scalar_one()
            brief = Brief(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                blueprint_version_id=_opt_uuid(payload.blueprint_version_id),
                title=payload.title.strip(),
                version_number=int(max_ver) + 1,
                created_by=uid,
            )
            session.add(brief)
            await session.flush()

            created_sections: list[BriefSection] = []
            for order, (sec_key, sec_title) in enumerate(CANONICAL_BRIEF_SECTION_KEYS, start=1):
                sec = BriefSection(
                    id=uuid.uuid4(),
                    workspace_id=ws_id,
                    project_id=proj_id,
                    brief_id=brief.id,
                    section_key=sec_key,
                    section_title=sec_title,
                    section_order=order,
                    content_markdown="",
                    updated_by=uid,
                )
                session.add(sec)
                created_sections.append(sec)

            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="BRIEF",
                action="BRIEF_CREATED",
                entity_type="BRIEF",
                entity_id=brief.id,
                summary=f"Created brief '{brief.title}' v{brief.version_number} (9 sections).",
            )
            await session.flush()
            return BriefResponse(
                id=str(brief.id),
                workspace_id=str(brief.workspace_id),
                project_id=str(brief.project_id),
                blueprint_version_id=(
                    str(brief.blueprint_version_id) if brief.blueprint_version_id else None
                ),
                title=brief.title,
                version_number=brief.version_number,
                status=brief.status,
                read_only=brief.read_only,
                sections=[_to_brief_section_dto(s) for s in created_sections],
                created_at=brief.created_at,
                updated_at=brief.updated_at,
            )

    async def upsert_brief_section(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        brief_id: str,
        section_key: str,
        payload: BriefSectionUpdateRequest,
    ) -> BriefSectionResponse:
        uid, ws_id, proj_id, b_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(brief_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            sec = (
                await session.execute(
                    select(BriefSection).where(
                        BriefSection.brief_id == b_id,
                        BriefSection.workspace_id == ws_id,
                        BriefSection.project_id == proj_id,
                        BriefSection.section_key == section_key,
                    )
                )
            ).scalar_one_or_none()
            if sec is None:
                max_order = (
                    await session.execute(
                        select(func.coalesce(func.max(BriefSection.section_order), 0)).where(
                            BriefSection.brief_id == b_id
                        )
                    )
                ).scalar_one()
                sec = BriefSection(
                    id=uuid.uuid4(),
                    workspace_id=ws_id,
                    project_id=proj_id,
                    brief_id=b_id,
                    section_key=section_key,
                    section_title=payload.section_title or section_key,
                    section_order=int(max_order) + 1,
                    content_markdown=payload.content_markdown,
                    approved_content_markdown=payload.approved_content_markdown,
                    manually_edited=payload.manually_edited,
                    updated_by=uid,
                )
                session.add(sec)
            else:
                if payload.section_title is not None:
                    sec.section_title = payload.section_title
                sec.content_markdown = payload.content_markdown
                if payload.approved_content_markdown is not None:
                    sec.approved_content_markdown = payload.approved_content_markdown
                sec.manually_edited = payload.manually_edited
                sec.updated_by = uid
                sec.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="BRIEF",
                action="BRIEF_SECTION_UPDATED",
                entity_type="BRIEF_SECTION",
                entity_id=sec.id,
                summary=f"Updated brief section '{sec.section_key}'.",
            )
            await session.flush()
            return _to_brief_section_dto(sec)

    # --- Deliverables & Exports ---
    async def list_deliverables(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[DeliverableResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(Deliverable)
                        .where(
                            Deliverable.workspace_id == ws_id,
                            Deliverable.project_id == proj_id,
                        )
                        .order_by(Deliverable.external_key.asc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_deliverable_dto(r) for r in rows]

    async def create_deliverable(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: DeliverableCreateRequest,
    ) -> DeliverableResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = Deliverable(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                external_key=payload.external_key.strip(),
                title=payload.title.strip(),
                description=payload.description,
                approval_state=payload.approval_state.value,
                priority=payload.priority.value,
                related_requirement_id=_opt_uuid(payload.related_requirement_id),
                approved_by_decision_id=_opt_uuid(payload.approved_by_decision_id),
                depends_on_ids=list(payload.depends_on_ids),
                notes=payload.notes,
            )
            session.add(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="DELIVERABLE",
                action="DELIVERABLE_CREATED",
                entity_type="DELIVERABLE",
                entity_id=row.id,
                summary=f"Created deliverable {row.external_key} ({row.approval_state}).",
            )
            await session.flush()
            return _to_deliverable_dto(row)

    async def update_deliverable(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        deliverable_id: str,
        payload: DeliverableUpdateRequest,
    ) -> DeliverableResponse:
        uid, ws_id, proj_id, d_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(deliverable_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = (
                await session.execute(
                    select(Deliverable).where(
                        Deliverable.id == d_id,
                        Deliverable.workspace_id == ws_id,
                        Deliverable.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()
            if row is None:
                raise NotFoundError("Deliverable was not found.")
            if payload.title is not None:
                row.title = payload.title.strip()
            if payload.description is not None:
                row.description = payload.description.strip()
            if payload.priority is not None:
                row.priority = payload.priority.value
            if payload.approval_state is not None:
                row.approval_state = payload.approval_state.value
            if payload.status is not None:
                row.status = payload.status
            if payload.completed is not None:
                row.completed = payload.completed
            if payload.approved_by_decision_id is not None:
                row.approved_by_decision_id = _uuid(payload.approved_by_decision_id)
            if payload.notes is not None:
                row.notes = payload.notes
            row.updated_at = datetime.now(tz=UTC)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="DELIVERABLE",
                action="DELIVERABLE_UPDATED",
                entity_type="DELIVERABLE",
                entity_id=row.id,
                summary=f"Updated deliverable {row.external_key} ({row.approval_state}).",
            )
            await session.flush()
            return _to_deliverable_dto(row)

    async def list_exports(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[ExportArtifactResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(ExportArtifact)
                        .where(
                            ExportArtifact.workspace_id == ws_id,
                            ExportArtifact.project_id == proj_id,
                        )
                        .order_by(ExportArtifact.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_export_dto(r) for r in rows]

    async def create_export(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        payload: ExportCreateRequest,
    ) -> ExportArtifactResponse:
        uid, ws_id, proj_id = _uuid(user_id), _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            row = ExportArtifact(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                blueprint_version_id=_opt_uuid(payload.blueprint_version_id),
                brief_id=_opt_uuid(payload.brief_id),
                export_format=payload.export_format,
                storage_object_key=payload.storage_object_key,
                content_sha256=payload.content_sha256,
                byte_size=payload.byte_size,
                status="PENDING",
                sharing_metadata_json=dict(payload.sharing_metadata_json),
                created_by=uid,
            )
            session.add(row)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="EXPORT",
                action="EXPORT_REQUESTED",
                entity_type="EXPORT_ARTIFACT",
                entity_id=row.id,
                summary=f"Recorded export artifact request ({row.export_format}).",
            )
            await session.flush()
            return _to_export_dto(row)

    # --- Generic immutable version history ---
    async def list_entity_versions(
        self, *, user_id: str, workspace_id: str, project_id: str
    ) -> list[EntityVersionResponse]:
        ws_id, proj_id = _uuid(workspace_id), _uuid(project_id)
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            rows = (
                (
                    await session.execute(
                        select(EntityVersion)
                        .where(
                            EntityVersion.workspace_id == ws_id,
                            EntityVersion.project_id == proj_id,
                        )
                        .order_by(EntityVersion.created_at.desc())
                    )
                )
                .scalars()
                .all()
            )
            return [_to_entity_version_dto(r) for r in rows]

    async def restore_entity_version(
        self,
        *,
        user_id: str,
        workspace_id: str,
        project_id: str,
        version_id: str,
        payload: VersionRestoreRequest,
    ) -> EntityVersionResponse:
        uid, ws_id, proj_id, ver_id = (
            _uuid(user_id),
            _uuid(workspace_id),
            _uuid(project_id),
            _uuid(version_id),
        )
        async with self._session_factory() as session, session.begin():
            await apply_rls_user_context(session, user_id)
            target = (
                await session.execute(
                    select(EntityVersion).where(
                        EntityVersion.id == ver_id,
                        EntityVersion.workspace_id == ws_id,
                        EntityVersion.project_id == proj_id,
                    )
                )
            ).scalar_one_or_none()
            if target is None:
                raise NotFoundError("Target entity version was not found.")
            latest = (
                await session.execute(
                    select(EntityVersion)
                    .where(
                        EntityVersion.entity_type == target.entity_type,
                        EntityVersion.entity_id == target.entity_id,
                        EntityVersion.workspace_id == ws_id,
                    )
                    .order_by(EntityVersion.version_number.desc())
                    .limit(1)
                )
            ).scalar_one()
            restored = EntityVersion(
                id=uuid.uuid4(),
                workspace_id=ws_id,
                project_id=proj_id,
                entity_type=target.entity_type,
                entity_id=target.entity_id,
                version_number=latest.version_number + 1,
                parent_version_id=latest.id,
                restored_from_version_id=target.id,
                snapshot_json=dict(target.snapshot_json),
                change_summary=payload.change_summary.strip(),
                change_reason=payload.change_reason,
                actor_user_id=uid,
                actor_name=payload.actor_name.strip(),
                read_only=True,
            )
            session.add(restored)
            _log_activity(
                session,
                workspace_id=ws_id,
                project_id=proj_id,
                actor_user_id=uid,
                category="VERSION",
                action="ENTITY_VERSION_RESTORED",
                entity_type=target.entity_type,
                entity_id=restored.id,
                summary=(
                    f"Restored {target.entity_type} v{target.version_number} "
                    f"as v{restored.version_number}."
                ),
            )
            await session.flush()
            return _to_entity_version_dto(restored)


# Re-export literal aliases for type checking cleanliness
_ = (
    BriefStatus,
    DeliverableStatus,
    EvidenceVerificationStatus,
    ExportFormat,
    ExportStatus,
    ScanStatus,
    SourceKind,
    StorageProvider,
    VersionEntityType,
)
