"""Stage 3.3-3.6 v1 REST endpoints (CRUD gaps, uploads/OCR, privacy, AI, RAG, exports, collab)."""

from __future__ import annotations

import hashlib
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from fastapi.responses import Response

from app.core.config import Settings
from app.core.dependencies import (
    get_current_user,
    get_precision_service_dep,
    get_settings_dep,
)
from app.core.errors import (
    AuthorizationError,
    IntegrationNotConfiguredError,
    NotFoundError,
    ValidationAppError,
)
from app.core.supabase_jwt import SupabaseIdentity
from app.db.session import DatabaseManager
from app.domain.auth_policy import Permission, has_permission
from app.integrations.ai.provider_capabilities import build_capability_registry
from app.integrations.ai.provider_router import build_primary_llm_provider
from app.integrations.ai.telemetry import global_provider_telemetry
from app.integrations.documents.extractor import extract_document_bytes
from app.integrations.documents.ocr import build_ocr_engine
from app.integrations.documents.sarvam_vision import build_sarvam_vision_adapter
from app.integrations.email.adapters import build_email_sender
from app.integrations.storage.adapters import (
    LocalPrivateObjectStorage,
    SupabaseObjectStorage,
    build_object_storage,
    validate_upload_bytes,
    verify_download_token,
)
from app.integrations.voice.emotion import (
    EMOTION_SPEECH_PROFILES,
    FEMALE_VOICE_CANDIDATES,
    classify_response_emotion,
    strip_spoken_emotion_tags,
)
from app.integrations.voice.sarvam_adapter import SarvamVoiceAdapter, build_voice_provider
from app.repositories.stage3_sqlalchemy import Stage3Repository
from app.schemas.precision import (
    ArchitectureEdgeResponse,
    ArchitectureNodeResponse,
    GapResponse,
    ProjectResponse,
    SourceFileCreateRequest,
    SourceFileResponse,
)
from app.schemas.stage3 import (
    AiAnalyzeRequest,
    AiDecisionImpactRequest,
    AiOperationSummaryResponse,
    AiStatusResponse,
    AnalysisRunResponse,
    ArchitectureEdgeCreateRequest,
    ArchitectureNodeContentUpdateRequest,
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantConversationCreateRequest,
    AssistantConversationResponse,
    AssistantMessageResponse,
    BlueprintLinkCreateRequest,
    BlueprintLinkResponse,
    ExportGenerateRequest,
    GapEditRequest,
    IntegrationProviderStatusItem,
    IntegrationStatusDashboardResponse,
    PrivacyDeletionCreateRequest,
    PrivacyExportPayloadResponse,
    PrivacyRequestResponse,
    ProjectCommentCreateRequest,
    ProjectCommentResponse,
    ProjectCommentUpdateRequest,
    RequirementDependencyCreateRequest,
    RequirementDependencyResponse,
    RetrievalHitResponse,
    SignedDownloadResponse,
    SourceFileExtractionResponse,
    VoiceSynthesizeRequest,
    WorkspaceInvitationCreateRequest,
    WorkspaceInvitationResponse,
)
from app.services.export_service import generate_project_export, sha256_bytes
from app.services.intelligence_service import IntelligenceEngineService
from app.services.precision_service import PrecisionDomainService
from app.services.retrieval_service import retrieve_project_context

router = APIRouter(tags=["stage3"])

UserDep = Annotated[SupabaseIdentity, Depends(get_current_user)]
SettingsDep = Annotated[Settings, Depends(get_settings_dep)]
PrecisionDep = Annotated[PrecisionDomainService, Depends(get_precision_service_dep)]


def _get_stage3_repo(db_manager: DatabaseManager) -> Stage3Repository:
    if not db_manager.is_configured:
        raise IntegrationNotConfiguredError(
            "Precision PostgreSQL persistence",
            message="DATABASE_URL is not configured.",
        )
    db_manager.get_engine()
    return Stage3Repository(db_manager.session_factory)


def _uuid_str(raw: str, label: str = "id") -> str:
    try:
        return str(uuid.UUID(raw))
    except ValueError as exc:
        raise ValidationAppError(f"Invalid UUID for '{label}'.") from exc


async def _require_project_perm(
    repo: Stage3Repository, user: SupabaseIdentity, project_id: str, perm: Permission
) -> tuple[str, str, bool]:
    pid = _uuid_str(project_id, "project_id")
    access = await repo.resolve_project_access(user_id=user.user_id, project_id=pid)
    if access is None:
        raise NotFoundError("Project was not found or access is denied.")
    ws_id, role = access
    if not has_permission(role, perm):
        raise AuthorizationError("Your workspace role lacks permission for this action.")
    return ws_id, pid, role.value in {"OWNER", "ADMIN"}


from app.core.dependencies import get_db_manager_dep  # noqa: E402

DbDep = Annotated[DatabaseManager, Depends(get_db_manager_dep)]


# --- Honest AI / Integration Status ---
@router.get("/ai/status", response_model=AiStatusResponse)
async def get_ai_status(settings: SettingsDep) -> AiStatusResponse:
    llm = build_primary_llm_provider(settings)
    email = build_email_sender(settings)
    voice = build_voice_provider(settings)
    ocr = build_ocr_engine(settings)
    return AiStatusResponse(
        llm_configured=llm.is_configured,
        llm_provider=llm.provider_name,
        llm_model=llm.model_name,
        ocr_engine_configured=ocr.is_configured,
        pdf_docx_text_extraction_available=True,
        voice_configured=voice.is_configured,
        voice_provider=voice.provider_name,
        embeddings_configured=False,
        retrieval_mode="lexical_tenant_safe",
        smtp_configured=email.is_configured,
        object_storage_provider=settings.object_storage_provider,
    )


# --- Architecture Edges & Content Edit ---
@router.get(
    "/projects/{project_id}/architecture/edges",
    response_model=list[ArchitectureEdgeResponse],
)
async def list_arch_edges(
    project_id: str, user: UserDep, db: DbDep
) -> list[ArchitectureEdgeResponse]:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    return await repo.list_architecture_edges(
        user_id=user.user_id, workspace_id=ws_id, project_id=pid
    )


@router.post(
    "/projects/{project_id}/architecture/edges",
    response_model=ArchitectureEdgeResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_arch_edge(
    project_id: str, payload: ArchitectureEdgeCreateRequest, user: UserDep, db: DbDep
) -> ArchitectureEdgeResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    return await repo.create_architecture_edge(
        user_id=user.user_id, workspace_id=ws_id, project_id=pid, payload=payload
    )


@router.delete(
    "/projects/{project_id}/architecture/edges/{edge_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_arch_edge(project_id: str, edge_id: str, user: UserDep, db: DbDep) -> None:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    await repo.delete_architecture_edge(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        edge_id=_uuid_str(edge_id, "edge_id"),
    )


@router.patch(
    "/projects/{project_id}/architecture/{node_id}/content",
    response_model=ArchitectureNodeResponse,
)
async def edit_arch_node_content(
    project_id: str,
    node_id: str,
    payload: ArchitectureNodeContentUpdateRequest,
    user: UserDep,
    db: DbDep,
) -> ArchitectureNodeResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    return await repo.update_architecture_node_content(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        node_id=_uuid_str(node_id, "node_id"),
        payload=payload,
    )


@router.patch("/projects/{project_id}/gaps/{gap_id}/details", response_model=GapResponse)
async def edit_gap_details(
    project_id: str, gap_id: str, payload: GapEditRequest, user: UserDep, db: DbDep
) -> GapResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    return await repo.edit_gap(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        gap_id=_uuid_str(gap_id, "gap_id"),
        payload=payload,
    )


# --- Requirement Dependencies, Blueprint Links, Analysis Runs, Project Duplicate ---
@router.get(
    "/projects/{project_id}/requirements/dependencies",
    response_model=list[RequirementDependencyResponse],
)
async def list_req_deps(
    project_id: str, user: UserDep, db: DbDep
) -> list[RequirementDependencyResponse]:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    return await repo.list_requirement_dependencies(
        user_id=user.user_id, workspace_id=ws_id, project_id=pid
    )


@router.post(
    "/projects/{project_id}/requirements/dependencies",
    response_model=RequirementDependencyResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_req_dep(
    project_id: str, payload: RequirementDependencyCreateRequest, user: UserDep, db: DbDep
) -> RequirementDependencyResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    return await repo.create_requirement_dependency(
        user_id=user.user_id, workspace_id=ws_id, project_id=pid, payload=payload
    )


@router.delete(
    "/projects/{project_id}/requirements/dependencies/{dependency_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_req_dep(project_id: str, dependency_id: str, user: UserDep, db: DbDep) -> None:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    await repo.delete_requirement_dependency(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        dependency_id=_uuid_str(dependency_id, "dependency_id"),
    )


@router.get(
    "/projects/{project_id}/blueprints/links",
    response_model=list[BlueprintLinkResponse],
)
async def list_bp_links(project_id: str, user: UserDep, db: DbDep) -> list[BlueprintLinkResponse]:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    return await repo.list_blueprint_links(user_id=user.user_id, workspace_id=ws_id, project_id=pid)


@router.post(
    "/projects/{project_id}/blueprints/links",
    response_model=BlueprintLinkResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_bp_link(
    project_id: str, payload: BlueprintLinkCreateRequest, user: UserDep, db: DbDep
) -> BlueprintLinkResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    return await repo.create_blueprint_link(
        user_id=user.user_id, workspace_id=ws_id, project_id=pid, payload=payload
    )


@router.get("/projects/{project_id}/analysis-runs", response_model=list[AnalysisRunResponse])
async def list_analysis_runs(
    project_id: str, user: UserDep, db: DbDep
) -> list[AnalysisRunResponse]:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    return await repo.list_analysis_runs(user_id=user.user_id, workspace_id=ws_id, project_id=pid)


@router.post(
    "/projects/{project_id}/duplicate",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
)
async def duplicate_project(project_id: str, user: UserDep, db: DbDep) -> ProjectResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    return await repo.duplicate_project(user_id=user.user_id, workspace_id=ws_id, project_id=pid)


# --- Stage 3.4: Private Object Storage Uploads, Signed Downloads & Document Extraction ---
@router.post(
    "/projects/{project_id}/source-files/upload",
    response_model=SourceFileResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_source_file(
    project_id: str,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    precision_svc: PrecisionDep,
    file: Annotated[UploadFile, File(...)],
) -> SourceFileResponse:
    storage = build_object_storage(settings)
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    content = await file.read()
    mime = validate_upload_bytes(
        filename=file.filename or "upload.bin",
        content_type=file.content_type or "application/octet-stream",
        content=content,
        max_mb=settings.max_upload_mb,
    )
    sha = hashlib.sha256(content).hexdigest()
    safe_name = (file.filename or "document").replace("/", "_").replace("\\", "_")[:180]
    key = f"workspaces/{ws_id}/projects/{pid}/{uuid.uuid4().hex}-{safe_name}"
    provider_label = (
        "SUPABASE_STORAGE" if isinstance(storage, SupabaseObjectStorage) else "LOCAL_PRIVATE"
    )
    if not isinstance(storage, (LocalPrivateObjectStorage, SupabaseObjectStorage)):
        raise IntegrationNotConfiguredError(
            "Object storage",
            message=(
                "OBJECT_STORAGE_PROVIDER is set to 'none'. Configure 'local' (dev/test) or "
                "'supabase' with private bucket credentials before uploading files."
            ),
        )
    stored_key = await storage.put_bytes(key=key, content=content, content_type=mime)
    return await precision_svc.create_source_file(
        user,
        pid,
        SourceFileCreateRequest(
            original_filename=safe_name,
            content_type=mime,
            byte_size=len(content),
            sha256_hash=sha,
            storage_provider=provider_label,
            storage_object_key=stored_key,
        ),
    )


@router.get(
    "/projects/{project_id}/source-files/{file_id}/signed-url",
    response_model=SignedDownloadResponse,
)
async def get_source_file_signed_url(
    project_id: str,
    file_id: str,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
) -> SignedDownloadResponse:
    storage = build_object_storage(settings)
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    meta = await repo.get_source_file(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        file_id=_uuid_str(file_id, "file_id"),
    )
    if meta is None:
        raise NotFoundError("Source file not found.")
    url = await storage.get_signed_download_url(key=meta.storage_object_key, expires_seconds=300)
    return SignedDownloadResponse(
        file_id=meta.id,
        download_url=url,
        expires_in_seconds=300,
        provider=meta.storage_provider,
    )


@router.get("/storage/download")
async def download_signed_local_object(
    key: Annotated[str, Query(min_length=1, max_length=512)],
    exp: Annotated[int, Query()],
    sig: Annotated[str, Query(min_length=32, max_length=128)],
    settings: SettingsDep,
) -> Response:
    storage = build_object_storage(settings)
    if not isinstance(storage, LocalPrivateObjectStorage):
        raise IntegrationNotConfiguredError("Local private object storage")
    verify_download_token(secret=storage.signing_secret, key=key, expires_at=exp, token=sig)
    content = await storage.get_bytes(key=key)
    return Response(content=content, media_type="application/octet-stream")


@router.post(
    "/projects/{project_id}/source-files/{file_id}/extract",
    response_model=SourceFileExtractionResponse,
)
async def extract_source_file(
    project_id: str,
    file_id: str,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
) -> SourceFileExtractionResponse:
    storage = build_object_storage(settings)
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    meta = await repo.get_source_file(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        file_id=_uuid_str(file_id, "file_id"),
    )
    if meta is None:
        raise NotFoundError("Source file not found.")
    if not isinstance(storage, (LocalPrivateObjectStorage, SupabaseObjectStorage)):
        raise IntegrationNotConfiguredError("Object storage")
    raw_bytes = await storage.get_bytes(key=meta.storage_object_key)
    res = extract_document_bytes(
        content=raw_bytes,
        content_type=meta.content_type,
        ocr_engine=build_ocr_engine(settings),
    )
    return await repo.save_source_file_extraction(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        file_id=meta.id,
        extractor_provider=res.extractor_provider,
        extraction_status=res.status,
        extracted_text=res.extracted_text,
        page_provenance_json=res.pages,
        confidence_note=res.confidence_note,
        error_message=res.error_message,
    )


@router.get(
    "/projects/{project_id}/source-files/{file_id}/extractions",
    response_model=list[SourceFileExtractionResponse],
)
async def list_source_file_extractions(
    project_id: str, file_id: str, user: UserDep, db: DbDep
) -> list[SourceFileExtractionResponse]:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    return await repo.list_source_file_extractions(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        file_id=_uuid_str(file_id, "file_id"),
    )


# --- Stage 3.4: Privacy Export & Account Deletion Requests ---
@router.get("/auth/privacy/requests", response_model=list[PrivacyRequestResponse])
async def list_privacy_requests(user: UserDep, db: DbDep) -> list[PrivacyRequestResponse]:
    return await _get_stage3_repo(db).list_privacy_requests(user_id=user.user_id)


@router.post(
    "/auth/privacy/exports",
    response_model=PrivacyExportPayloadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def request_privacy_export(user: UserDep, db: DbDep) -> PrivacyExportPayloadResponse:
    req, data = await _get_stage3_repo(db).build_and_record_privacy_export(user_id=user.user_id)
    return PrivacyExportPayloadResponse(request=req, export_data=data)


@router.post(
    "/auth/privacy/deletion-requests",
    response_model=PrivacyRequestResponse,
    status_code=status.HTTP_201_CREATED,
)
async def request_account_deletion(
    payload: PrivacyDeletionCreateRequest, user: UserDep, db: DbDep
) -> PrivacyRequestResponse:
    return await _get_stage3_repo(db).create_deletion_request(
        user_id=user.user_id,
        confirmation_phrase=payload.confirmation_phrase,
        notes=payload.notes,
    )


@router.post(
    "/auth/privacy/deletion-requests/{request_id}/cancel",
    response_model=PrivacyRequestResponse,
)
async def cancel_account_deletion(
    request_id: str, user: UserDep, db: DbDep
) -> PrivacyRequestResponse:
    return await _get_stage3_repo(db).cancel_privacy_request(
        user_id=user.user_id, request_id=_uuid_str(request_id, "request_id")
    )


# --- Stage 3.6: Workspace Invitations & Project Comments ---
@router.get(
    "/workspaces/{workspace_id}/invitations",
    response_model=list[WorkspaceInvitationResponse],
)
async def list_workspace_invitations(
    workspace_id: str, user: UserDep, db: DbDep
) -> list[WorkspaceInvitationResponse]:
    repo = _get_stage3_repo(db)
    ws_id = _uuid_str(workspace_id, "workspace_id")
    role = await repo.resolve_workspace_role(user_id=user.user_id, workspace_id=ws_id)
    if role is None or not has_permission(role, Permission.MEMBERS_READ):
        raise AuthorizationError("Workspace membership required.")
    return await repo.list_invitations(user_id=user.user_id, workspace_id=ws_id)


@router.post(
    "/workspaces/{workspace_id}/invitations",
    response_model=WorkspaceInvitationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_workspace_invitation(
    workspace_id: str, payload: WorkspaceInvitationCreateRequest, user: UserDep, db: DbDep
) -> WorkspaceInvitationResponse:
    repo = _get_stage3_repo(db)
    ws_id = _uuid_str(workspace_id, "workspace_id")
    role = await repo.resolve_workspace_role(user_id=user.user_id, workspace_id=ws_id)
    if role is None or not has_permission(role, Permission.WORKSPACE_SETTINGS_WRITE):
        raise AuthorizationError("Workspace admin/owner permission required.")
    return await repo.create_invitation(user_id=user.user_id, workspace_id=ws_id, payload=payload)


@router.delete(
    "/workspaces/{workspace_id}/invitations/{invitation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def revoke_workspace_invitation(
    workspace_id: str, invitation_id: str, user: UserDep, db: DbDep
) -> None:
    repo = _get_stage3_repo(db)
    ws_id = _uuid_str(workspace_id, "workspace_id")
    role = await repo.resolve_workspace_role(user_id=user.user_id, workspace_id=ws_id)
    if role is None or not has_permission(role, Permission.WORKSPACE_SETTINGS_WRITE):
        raise AuthorizationError("Workspace admin/owner permission required.")
    await repo.revoke_invitation(
        user_id=user.user_id,
        workspace_id=ws_id,
        invitation_id=_uuid_str(invitation_id, "invitation_id"),
    )


@router.get("/projects/{project_id}/comments", response_model=list[ProjectCommentResponse])
async def list_comments(project_id: str, user: UserDep, db: DbDep) -> list[ProjectCommentResponse]:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    return await repo.list_comments(user_id=user.user_id, workspace_id=ws_id, project_id=pid)


@router.post(
    "/projects/{project_id}/comments",
    response_model=ProjectCommentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_comment(
    project_id: str, payload: ProjectCommentCreateRequest, user: UserDep, db: DbDep
) -> ProjectCommentResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    return await repo.create_comment(
        user_id=user.user_id, workspace_id=ws_id, project_id=pid, payload=payload
    )


@router.patch(
    "/projects/{project_id}/comments/{comment_id}",
    response_model=ProjectCommentResponse,
)
async def update_comment(
    project_id: str,
    comment_id: str,
    payload: ProjectCommentUpdateRequest,
    user: UserDep,
    db: DbDep,
) -> ProjectCommentResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, is_admin = await _require_project_perm(
        repo, user, project_id, Permission.PROJECT_WRITE
    )
    return await repo.update_comment(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        comment_id=_uuid_str(comment_id, "comment_id"),
        payload=payload,
        is_admin=is_admin,
    )


@router.delete(
    "/projects/{project_id}/comments/{comment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_comment(project_id: str, comment_id: str, user: UserDep, db: DbDep) -> None:
    repo = _get_stage3_repo(db)
    ws_id, pid, is_admin = await _require_project_perm(
        repo, user, project_id, Permission.PROJECT_WRITE
    )
    await repo.delete_comment(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        comment_id=_uuid_str(comment_id, "comment_id"),
        is_admin=is_admin,
    )


# --- Stage 3.5 & 3.6: AI Intelligence, Tenant-Safe RAG, Priya Assistant ---
@router.post(
    "/projects/{project_id}/ai/analyze-requirements",
    response_model=AiOperationSummaryResponse,
)
async def ai_analyze_requirements(
    project_id: str,
    payload: AiAnalyzeRequest,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    precision_svc: PrecisionDep,
) -> AiOperationSummaryResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    bundle = await precision_svc.get_project_bundle(user, pid)
    if not bundle.source_requests:
        raise ValidationAppError("Project has no verbatim source request to analyse.")
    src = (
        next((s for s in bundle.source_requests if s.id == payload.source_request_id), None)
        if payload.source_request_id
        else bundle.source_requests[-1]
    )
    if src is None:
        raise NotFoundError("Source request not found.")
    engine = IntelligenceEngineService(build_primary_llm_provider(settings))
    manual_keys = {r.external_key for r in bundle.requirements if r.manually_edited}
    reqs, summary = await engine.extract_requirements(
        source_request_id=src.id, source_text=src.original_text, existing_manual_keys=manual_keys
    )
    persisted = 0
    for r_payload in reqs:
        try:
            await precision_svc.create_requirement(user, pid, r_payload)
            persisted += 1
        except Exception:
            summary.notes.append(f"Skipped duplicate or invalid key '{r_payload.external_key}'.")
    run = await repo.create_analysis_run(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        source_request_id=src.id,
        provider=summary.provider,
        model_name=summary.model,
        prompt_version=summary.prompt_version,
        schema_version=summary.schema_version,
        status=summary.status,
        validation_passed=summary.rejected_count == 0,
        validation_summary={"persisted": persisted, "notes": summary.notes[:20]},
    )
    return summary.model_copy(update={"analysis_run_id": run.id, "persisted_count": persisted})


@router.post(
    "/projects/{project_id}/ai/detect-conflicts", response_model=AiOperationSummaryResponse
)
async def ai_detect_conflicts(
    project_id: str,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    precision_svc: PrecisionDep,
) -> AiOperationSummaryResponse:
    repo = _get_stage3_repo(db)
    await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    bundle = await precision_svc.get_project_bundle(user, project_id)
    engine = IntelligenceEngineService(build_primary_llm_provider(settings))
    gaps, summary = await engine.detect_conflicts(bundle=bundle)
    persisted = 0
    for g in gaps:
        try:
            await precision_svc.create_gap(user, project_id, g)
            persisted += 1
        except Exception:
            summary.notes.append(f"Skipped gap '{g.external_key}'.")
    return summary.model_copy(update={"persisted_count": persisted})


@router.post(
    "/projects/{project_id}/ai/generate-clarifications",
    response_model=AiOperationSummaryResponse,
)
async def ai_generate_clarifications(
    project_id: str,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    precision_svc: PrecisionDep,
) -> AiOperationSummaryResponse:
    repo = _get_stage3_repo(db)
    await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    bundle = await precision_svc.get_project_bundle(user, project_id)
    engine = IntelligenceEngineService(build_primary_llm_provider(settings))
    qs, summary = await engine.generate_clarifications(bundle=bundle)
    persisted = 0
    for q in qs:
        try:
            await precision_svc.create_clarification(user, project_id, q)
            persisted += 1
        except Exception:
            summary.notes.append(f"Skipped question '{q.external_key}'.")
    return summary.model_copy(update={"persisted_count": persisted})


@router.post(
    "/projects/{project_id}/ai/propose-architecture",
    response_model=AiOperationSummaryResponse,
)
async def ai_propose_architecture(
    project_id: str,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    precision_svc: PrecisionDep,
) -> AiOperationSummaryResponse:
    repo = _get_stage3_repo(db)
    await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    bundle = await precision_svc.get_project_bundle(user, project_id)
    engine = IntelligenceEngineService(build_primary_llm_provider(settings))
    nodes, summary = await engine.propose_architecture(bundle=bundle)
    persisted = 0
    for n in nodes:
        try:
            await precision_svc.create_architecture_node(user, project_id, n)
            persisted += 1
        except Exception:
            summary.notes.append(f"Skipped node '{n.external_key}'.")
    return summary.model_copy(update={"persisted_count": persisted})


@router.post(
    "/projects/{project_id}/ai/analyze-decision-impact",
    response_model=AiOperationSummaryResponse,
)
async def ai_analyze_decision_impact(
    project_id: str,
    payload: AiDecisionImpactRequest,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    precision_svc: PrecisionDep,
) -> AiOperationSummaryResponse:
    repo = _get_stage3_repo(db)
    await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    bundle = await precision_svc.get_project_bundle(user, project_id)
    engine = IntelligenceEngineService(build_primary_llm_provider(settings))
    upd, summary = await engine.analyze_decision_impact(
        bundle=bundle, decision_id=_uuid_str(payload.decision_id, "decision_id")
    )
    await precision_svc.update_decision(user, project_id, payload.decision_id, upd)
    return summary


@router.post("/projects/{project_id}/ai/generate-brief", response_model=AiOperationSummaryResponse)
async def ai_generate_brief(
    project_id: str,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    precision_svc: PrecisionDep,
) -> AiOperationSummaryResponse:
    repo = _get_stage3_repo(db)
    await _require_project_perm(repo, user, project_id, Permission.PROJECT_WRITE)
    bundle = await precision_svc.get_project_bundle(user, project_id)
    if not bundle.briefs:
        raise ValidationAppError("Project has no active brief yet.")
    engine = IntelligenceEngineService(build_primary_llm_provider(settings))
    updates, summary = await engine.generate_brief_sections(bundle=bundle)
    brief_id = bundle.briefs[0].id
    for sec_key, sec_upd in updates:
        await precision_svc.upsert_brief_section(user, project_id, brief_id, sec_key, sec_upd)
    return summary


@router.get("/projects/{project_id}/retrieve", response_model=list[RetrievalHitResponse])
async def retrieve_context(
    project_id: str,
    user: UserDep,
    db: DbDep,
    precision_svc: PrecisionDep,
    q: Annotated[str, Query(min_length=1, max_length=300)],
) -> list[RetrievalHitResponse]:
    repo = _get_stage3_repo(db)
    await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    bundle = await precision_svc.get_project_bundle(user, project_id)
    return retrieve_project_context(bundle=bundle, query=q, top_k=6)


@router.get(
    "/projects/{project_id}/assistant/conversations",
    response_model=list[AssistantConversationResponse],
)
async def list_priya_conversations(
    project_id: str,
    user: UserDep,
    db: DbDep,
) -> list[AssistantConversationResponse]:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    return await repo.list_assistant_conversations(
        user_id=user.user_id, workspace_id=ws_id, project_id=pid
    )


@router.post(
    "/projects/{project_id}/assistant/conversations",
    response_model=AssistantConversationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_priya_conversation(
    project_id: str,
    payload: AssistantConversationCreateRequest,
    user: UserDep,
    db: DbDep,
) -> AssistantConversationResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    return await repo.create_assistant_conversation(
        user_id=user.user_id, workspace_id=ws_id, project_id=pid, payload=payload
    )


@router.get(
    "/projects/{project_id}/assistant/conversations/{conversation_id}/messages",
    response_model=list[AssistantMessageResponse],
)
async def list_priya_messages(
    project_id: str,
    conversation_id: str,
    user: UserDep,
    db: DbDep,
) -> list[AssistantMessageResponse]:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    return await repo.list_assistant_messages(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        conversation_id=_uuid_str(conversation_id, "conversation_id"),
    )


@router.delete(
    "/projects/{project_id}/assistant/conversations/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_priya_conversation(
    project_id: str,
    conversation_id: str,
    user: UserDep,
    db: DbDep,
) -> Response:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    await repo.delete_assistant_conversation(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        conversation_id=_uuid_str(conversation_id, "conversation_id"),
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/projects/{project_id}/assistant/chat", response_model=AssistantChatResponse)
async def priya_assistant_chat(
    project_id: str,
    payload: AssistantChatRequest,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    precision_svc: PrecisionDep,
) -> AssistantChatResponse:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    bundle = await precision_svc.get_project_bundle(user, pid)
    conv_uuid = (
        _uuid_str(payload.conversation_id, "conversation_id") if payload.conversation_id else None
    )
    history: list[dict[str, str]] = []
    if conv_uuid:
        prior_msgs = await repo.list_assistant_messages(
            user_id=user.user_id,
            workspace_id=ws_id,
            project_id=pid,
            conversation_id=conv_uuid,
        )
        history = [{"role": m.role, "content": m.content} for m in prior_msgs[-8:]]
    engine = IntelligenceEngineService(build_primary_llm_provider(settings))
    res = await engine.priya_chat(
        bundle=bundle,
        message=payload.message,
        conversation_history=history,
        active_route=payload.active_route,
    )
    conv_id, umsg_id, amsg_id = await repo.append_assistant_turn(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        conversation_id=conv_uuid,
        user_message=payload.message,
        assistant_reply=res.reply,
        assistant_mode=res.mode,
        provider=res.provider,
        model=res.model,
        citations_json=[c.model_dump(mode="json") for c in res.citations],
    )
    return res.model_copy(
        update={
            "conversation_id": conv_id,
            "user_message_id": umsg_id,
            "assistant_message_id": amsg_id,
        }
    )


@router.post("/projects/{project_id}/assistant/voice/transcribe")
async def priya_voice_transcribe(
    project_id: str,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    file: Annotated[UploadFile, File(...)],
    consent_confirmed: Annotated[bool, Query()] = False,
    language_code: Annotated[str, Query(max_length=24)] = "unknown",
    mode: Annotated[str, Query(max_length=24)] = "codemix",
) -> dict[str, str]:
    if not consent_confirmed:
        raise ValidationAppError("Explicit audio consent is required before transcribing audio.")
    repo = _get_stage3_repo(db)
    await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    voice = build_voice_provider(settings)
    max_bytes = 10 * 1024 * 1024
    audio_bytes = await file.read(max_bytes + 1)
    if len(audio_bytes) > max_bytes:
        raise ValidationAppError("Audio payload exceeds 10 MB safety limit.")
    from app.integrations.voice.sarvam_adapter import (
        SUPPORTED_STT_MODES,
        normalize_stt_language,
    )

    safe_lang = normalize_stt_language(language_code)
    safe_mode = mode if mode in SUPPORTED_STT_MODES else "codemix"
    if isinstance(voice, SarvamVoiceAdapter):
        transcript = await voice.transcribe(
            audio_bytes=audio_bytes,
            mime_type=file.content_type or "audio/webm",
            language_code=safe_lang,
            mode=safe_mode,
        )
    else:
        transcript = await voice.transcribe(
            audio_bytes=audio_bytes,
            mime_type=file.content_type or "audio/webm",
        )
    return {
        "transcript": transcript,
        "provider": voice.provider_name,
        "mode": safe_mode,
        "language_code": safe_lang,
    }


@router.post("/projects/{project_id}/assistant/voice/synthesize")
async def priya_voice_synthesize(
    project_id: str,
    payload: VoiceSynthesizeRequest,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
) -> Response:
    if not payload.consent_confirmed:
        raise ValidationAppError("Explicit audio consent is required before synthesizing voice.")
    repo = _get_stage3_repo(db)
    await _require_project_perm(repo, user, project_id, Permission.PROJECT_READ)
    voice = build_voice_provider(settings)
    emotion = classify_response_emotion(
        user_message=payload.user_message,
        assistant_reply=payload.text,
    )
    clean_text = strip_spoken_emotion_tags(payload.text)
    if isinstance(voice, SarvamVoiceAdapter):
        wav = await voice.synthesize(
            text=clean_text,
            voice_id=payload.voice_id,
            language_code=payload.language_code,
            emotion=emotion,
        )
        speaker_used = payload.voice_id or voice.default_speaker
    else:
        wav = await voice.synthesize(text=clean_text, voice_id=payload.voice_id)
        speaker_used = "unconfigured"
    return Response(
        content=wav,
        media_type="audio/wav",
        headers={
            "X-Priya-Emotion": emotion,
            "X-Priya-Speaker": speaker_used,
        },
    )


@router.get("/assistant/voice/config")
async def get_priya_voice_config(_user: UserDep, settings: SettingsDep) -> dict[str, object]:
    """Non-secret Priya female voice persona catalog, emotion profiles, and WS endpoints."""
    voice = build_voice_provider(settings)
    streaming = voice.streaming_metadata() if isinstance(voice, SarvamVoiceAdapter) else None
    return {
        "voice_configured": voice.is_configured,
        "provider": voice.provider_name,
        "selected_stt_model": settings.sarvam_stt_model,
        "selected_tts_model": settings.sarvam_tts_model,
        "selected_speaker": settings.sarvam_tts_speaker,
        "fallback_speaker": settings.sarvam_tts_fallback_speaker,
        "female_voice_candidates": [
            {
                "id": c.id,
                "model": c.model,
                "gender": c.gender,
                "display_name": c.display_name,
                "notes": c.notes,
            }
            for c in FEMALE_VOICE_CANDIDATES
        ],
        "emotion_profiles": {
            label: {
                "pace": prof.pace,
                "pitch": prof.pitch,
                "temperature": prof.temperature,
                "loudness": prof.loudness,
                "delivery_note": prof.delivery_note,
            }
            for label, prof in EMOTION_SPEECH_PROFILES.items()
        },
        "streaming": streaming,
    }


@router.get("/integrations/usage")
async def get_integrations_usage(_user: UserDep, settings: SettingsDep) -> dict[str, object]:
    """Owner-facing provider usage, latency, fallback, circuit breaker, and capability registry."""
    registry = build_capability_registry(
        sarvam_chat_model=settings.sarvam_chat_model,
        sarvam_conversation_model=settings.sarvam_conversation_model,
        sarvam_stt_model=settings.sarvam_stt_model,
        sarvam_tts_model=settings.sarvam_tts_model,
        gemini_model=settings.gemini_model,
    )
    return {
        **global_provider_telemetry.summary(),
        "capabilities": [
            {
                "capability": spec.capability.value,
                "preferred_provider": spec.preferred_provider,
                "preferred_model": spec.preferred_model,
                "fallback_provider": spec.fallback_provider,
                "fallback_model": spec.fallback_model,
                "allow_cloud_fallback": spec.allow_cloud_fallback,
                "verification_status": spec.verification_status,
            }
            for spec in registry.values()
        ],
    }


@router.get("/integrations/status", response_model=IntegrationStatusDashboardResponse)
async def get_integrations_status(
    _user: UserDep,
    db: DbDep,
    settings: SettingsDep,
) -> IntegrationStatusDashboardResponse:
    """Honest owner-facing integration status (never green solely because a key exists)."""
    email = build_email_sender(settings)
    voice = build_voice_provider(settings)
    db_ok = False
    db_detail = "DATABASE_URL is not configured."
    if db.is_configured:
        try:
            ping = await db.ping()
            db_ok = ping.status == "ready"
            db_detail = ping.detail
        except Exception as exc:
            db_detail = f"Database readiness error: {type(exc).__name__}"

    storage_status: Literal["LIVE-VERIFIED", "CONFIGURED", "NOT_CONFIGURED", "BLOCKED", "ERROR"] = (
        "NOT_CONFIGURED"
    )
    storage_detail = "OBJECT_STORAGE_PROVIDER=none; uploads fail closed (HTTP 501)."
    if settings.object_storage_provider == "local":
        storage_status = "CONFIGURED"
        storage_detail = "Local private storage active (outside public/, HMAC-signed downloads)."
    elif settings.object_storage_provider == "supabase":
        if settings.supabase_url and settings.supabase_service_role_key:
            storage_status = "CONFIGURED"
            storage_detail = (
                f"Supabase Storage bucket '{settings.supabase_storage_bucket}' configured."
            )
        else:
            storage_status = "BLOCKED"
            storage_detail = "Supabase Storage selected but service-role key is missing."

    return IntegrationStatusDashboardResponse(
        providers=[
            IntegrationProviderStatusItem(
                key="database",
                label="PostgreSQL Database",
                status="LIVE-VERIFIED" if db_ok else "ERROR",
                detail=db_detail,
                required_env_vars=["DATABASE_URL", "MIGRATION_DATABASE_URL"],
            ),
            IntegrationProviderStatusItem(
                key="supabase_auth",
                label="Supabase Auth & Google OAuth",
                status="CONFIGURED"
                if (settings.auth_live_enabled and settings.supabase_url)
                else "NOT_CONFIGURED",
                detail=(
                    f"Algorithms: {', '.join(settings.supabase_jwt_algorithms)}; "
                    f"Google OAuth flag: {settings.google_oauth_enabled}."
                ),
                required_env_vars=["SUPABASE_URL", "AUTH_LIVE_ENABLED", "GOOGLE_OAUTH_ENABLED"],
            ),
            IntegrationProviderStatusItem(
                key="sarvam_primary_llm",
                label="Sarvam AI (Primary LLM & Chat V2)",
                status="CONFIGURED"
                if (settings.sarvam_enabled and settings.sarvam_api_key)
                else "BLOCKED",
                detail=(
                    f"Models: {settings.sarvam_chat_model} (reasoning), "
                    f"{settings.sarvam_conversation_model} (Priya). "
                    "Verify with live API key."
                    if (settings.sarvam_enabled and settings.sarvam_api_key)
                    else (
                        "Primary AI platform unconfigured; set SARVAM_ENABLED=true and "
                        "SARVAM_API_KEY in apps/api/.env."
                    )
                ),
                required_env_vars=[
                    "SARVAM_ENABLED",
                    "SARVAM_API_KEY",
                    "SARVAM_CHAT_MODEL",
                    "SARVAM_CONVERSATION_MODEL",
                ],
            ),
            IntegrationProviderStatusItem(
                key="gemini_llm",
                label="Gemini AI (Selective Fallback)",
                status="CONFIGURED"
                if (settings.gemini_enabled and settings.gemini_api_key and settings.gemini_model)
                else "BLOCKED",
                detail=(
                    f"Fallback model {settings.gemini_model} configured; activates only when "
                    "Sarvam is unavailable and fallback is allowed."
                    if (
                        settings.gemini_enabled
                        and settings.gemini_api_key
                        and settings.gemini_model
                    )
                    else "Optional fallback unconfigured; Sarvam AI remains priority 1."
                ),
                required_env_vars=["GEMINI_ENABLED", "GEMINI_API_KEY", "GEMINI_MODEL"],
            ),
            IntegrationProviderStatusItem(
                key="sarvam_vision",
                label="Sarvam Document AI (Cloud Vision)",
                status="CONFIGURED" if build_sarvam_vision_adapter(settings) else "NOT_CONFIGURED",
                detail=(
                    "Sarvam Document AI v1 configured (opt-in cloud OCR for complex layouts)."
                    if build_sarvam_vision_adapter(settings)
                    else (
                        "Optional cloud Vision OCR off by default; local Tesseract 5.4.0 handles "
                        "private on-device OCR."
                    )
                ),
                required_env_vars=["SARVAM_VISION_ENABLED", "SARVAM_API_KEY"],
            ),
            IntegrationProviderStatusItem(
                key="object_storage",
                label="Private Object Storage",
                status=storage_status,
                detail=storage_detail,
                required_env_vars=[
                    "OBJECT_STORAGE_PROVIDER",
                    "SUPABASE_STORAGE_BUCKET",
                    "SUPABASE_SERVICE_ROLE_KEY",
                ],
            ),
            IntegrationProviderStatusItem(
                key="smtp_email",
                label="Custom SMTP Email",
                status="CONFIGURED" if email.is_configured else "BLOCKED",
                detail=(
                    "SMTP credentials configured; verify actual inbox delivery."
                    if email.is_configured
                    else "Unconfigured; Supabase default email limits apply (2/hr)."
                ),
                required_env_vars=[
                    "SMTP_HOST",
                    "SMTP_PORT",
                    "SMTP_USER",
                    "SMTP_PASSWORD",
                    "SMTP_FROM_EMAIL",
                ],
            ),
            IntegrationProviderStatusItem(
                key="ocr",
                label="OCR (Scanned PDF / Images)",
                status="CONFIGURED" if build_ocr_engine(settings).is_configured else "BLOCKED",
                detail=(
                    "Local Tesseract OCR enabled alongside native PDF/DOCX/TXT/MD extraction."
                    if build_ocr_engine(settings).is_configured
                    else (
                        "Native PDF/DOCX/TXT/MD text extraction works via pypdf & python-docx. "
                        "Scanned PDF/image OCR is unconfigured and flags NEEDS_REVIEW."
                    )
                ),
                required_env_vars=["OCR_ENABLED", "OCR_TESSERACT_CMD"],
            ),
            IntegrationProviderStatusItem(
                key="sarvam_voice",
                label="Sarvam AI Voice (STT/TTS)",
                status="CONFIGURED" if voice.is_configured else "BLOCKED",
                detail=(
                    "Sarvam API key configured; verify audio consent & live STT/TTS call."
                    if voice.is_configured
                    else "Unconfigured; Priya voice routes return HTTP 501."
                ),
                required_env_vars=["SARVAM_ENABLED", "SARVAM_API_KEY"],
            ),
        ]
    )


# --- Stage 3.6: Real Server-Side Export Generation (PDF / DOCX / MD / JSON) ---
@router.post("/projects/{project_id}/exports/generate")
async def generate_and_download_export(
    project_id: str,
    payload: ExportGenerateRequest,
    user: UserDep,
    db: DbDep,
    settings: SettingsDep,
    precision_svc: PrecisionDep,
) -> Response:
    repo = _get_stage3_repo(db)
    ws_id, pid, _ = await _require_project_perm(repo, user, project_id, Permission.EXPORT_CREATE)
    bundle = await precision_svc.get_project_bundle(user, pid)
    content, media_type, filename = generate_project_export(bundle, payload.export_format)
    digest = sha256_bytes(content)

    stored_key: str | None = None
    storage = build_object_storage(settings)
    if isinstance(storage, (LocalPrivateObjectStorage, SupabaseObjectStorage)):
        safe_key = f"workspaces/{ws_id}/projects/{pid}/exports/{uuid.uuid4().hex}-{filename}"
        stored_key = await storage.put_bytes(key=safe_key, content=content, content_type=media_type)

    artifact = await repo.record_generated_export(
        user_id=user.user_id,
        workspace_id=ws_id,
        project_id=pid,
        export_format=payload.export_format,
        storage_object_key=stored_key,
        content_sha256=digest,
        byte_size=len(content),
    )
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Precision-Export-Id": artifact.id,
            "X-Precision-SHA256": digest,
        },
    )
