"""Pure authentication/authorization and Google OAuth safety policies.

No FastAPI, SQLAlchemy, or SDK imports allowed in app/domain/.
Supabase Auth is the single identity authority; these rules govern backend RBAC,
minimal OAuth scopes, redirect validation, and safe identity linking.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum
from urllib.parse import urlsplit


class WorkspaceRole(StrEnum):
    """Canonical workspace membership roles (least-privilege hierarchy)."""

    OWNER = "OWNER"
    ADMIN = "ADMIN"
    EDITOR = "EDITOR"
    VIEWER = "VIEWER"


class Permission(StrEnum):
    """Explicit backend authorization permissions (deny by default)."""

    PROJECT_READ = "project:read"
    PROJECT_WRITE = "project:write"
    PROJECT_DELETE = "project:delete"
    EXPORT_CREATE = "export:create"
    MEMBERS_READ = "members:read"
    MEMBERS_MANAGE = "members:manage"
    WORKSPACE_SETTINGS_WRITE = "workspace:settings:write"
    AUDIT_READ = "audit:read"


ROLE_PERMISSIONS: dict[WorkspaceRole, frozenset[Permission]] = {
    WorkspaceRole.VIEWER: frozenset({Permission.PROJECT_READ, Permission.MEMBERS_READ}),
    WorkspaceRole.EDITOR: frozenset(
        {
            Permission.PROJECT_READ,
            Permission.PROJECT_WRITE,
            Permission.EXPORT_CREATE,
            Permission.MEMBERS_READ,
        }
    ),
    WorkspaceRole.ADMIN: frozenset(
        {
            Permission.PROJECT_READ,
            Permission.PROJECT_WRITE,
            Permission.PROJECT_DELETE,
            Permission.EXPORT_CREATE,
            Permission.MEMBERS_READ,
            Permission.MEMBERS_MANAGE,
            Permission.AUDIT_READ,
        }
    ),
    WorkspaceRole.OWNER: frozenset(Permission),
}

# Minimum required Google OIDC scopes for Precision sign-in via Supabase Auth.
ALLOWED_GOOGLE_SCOPES: frozenset[str] = frozenset({"openid", "email", "profile"})


def permissions_for_role(role: WorkspaceRole) -> frozenset[Permission]:
    """Return exact permissions granted to a workspace role."""
    return ROLE_PERMISSIONS.get(role, frozenset())


def has_permission(role: WorkspaceRole, permission: Permission) -> bool:
    """Deny-by-default RBAC permission check."""
    return permission in permissions_for_role(role)


def validate_google_scopes(requested_scopes: tuple[str, ...] | list[str]) -> list[str]:
    """Ensure Google OAuth requests only minimal identity scopes (never Gmail/Drive/Contacts)."""
    errors: list[str] = []
    for raw_scope in requested_scopes:
        scope = raw_scope.strip().lower()
        if not scope:
            errors.append("Empty OAuth scope is not allowed.")
            continue
        if scope not in ALLOWED_GOOGLE_SCOPES:
            errors.append(
                f"Disallowed Google OAuth scope '{raw_scope}'. "
                f"Allowed scopes: {', '.join(sorted(ALLOWED_GOOGLE_SCOPES))}."
            )
    return errors


def validate_redirect_target(
    raw_target: str | None,
    *,
    allowed_origins: tuple[str, ...] | list[str],
    default_path: str = "/workspace",
) -> str:
    """Validate post-auth redirect URLs against open-redirect and header-injection attacks.

    Accepts either:
    - A safe relative path starting with a single '/' (no '//', '\\', or scheme prefix).
    - An absolute http/https URL whose exact origin (scheme://netloc) is allowlisted.
    """
    if not raw_target:
        return default_path
    trimmed = raw_target.strip()
    if not trimmed or any(ch in trimmed for ch in ("\r", "\n", "\x00")):
        return default_path
    if trimmed.startswith("/"):
        if trimmed.startswith("//") or "\\" in trimmed:
            return default_path
        parsed_rel = urlsplit(trimmed)
        if parsed_rel.scheme or parsed_rel.netloc:
            return default_path
        return trimmed

    parts = urlsplit(trimmed)
    if parts.scheme not in {"http", "https"} or not parts.netloc or "\\" in trimmed:
        return default_path
    origin = f"{parts.scheme}://{parts.netloc}"
    normalized_allowed = {o.rstrip("/") for o in allowed_origins}
    if origin in normalized_allowed:
        return trimmed
    return default_path


@dataclass(frozen=True, slots=True)
class ExistingIdentityRecord:
    """Stable Supabase identity record for account-linking safety evaluation."""

    user_id: str
    email: str | None
    provider: str
    provider_subject: str


@dataclass(frozen=True, slots=True)
class AccountLinkDecision:
    allowed: bool
    reason: str
    conflict: bool = False


def evaluate_account_link_safety(
    *,
    existing_identity: ExistingIdentityRecord | None,
    authenticated_caller_user_id: str | None,
    incoming_provider: str,
    incoming_provider_subject: str,
    incoming_email: str | None,
) -> AccountLinkDecision:
    """Enforce safe identity linking: never auto-link solely because emails match."""
    if not incoming_provider.strip() or not incoming_provider_subject.strip():
        return AccountLinkDecision(
            allowed=False,
            reason="Stable provider identifier and provider subject are required.",
            conflict=True,
        )

    if existing_identity is None:
        return AccountLinkDecision(
            allowed=True,
            reason="No existing identity conflict; safe to register or link under verified user.",
        )

    same_provider_subject = (
        existing_identity.provider == incoming_provider
        and existing_identity.provider_subject == incoming_provider_subject
    )
    if same_provider_subject:
        if (
            authenticated_caller_user_id is not None
            and authenticated_caller_user_id != existing_identity.user_id
        ):
            return AccountLinkDecision(
                allowed=False,
                reason="Provider identity is already linked to a different Precision user.",
                conflict=True,
            )
        return AccountLinkDecision(
            allowed=True,
            reason="Verified stable provider identity matches existing account.",
        )

    # Different provider identity with matching email MUST NOT auto-link silently.
    same_email = (
        bool(existing_identity.email)
        and bool(incoming_email)
        and (existing_identity.email or "").strip().lower()
        == (incoming_email or "").strip().lower()
    )
    if same_email and authenticated_caller_user_id != existing_identity.user_id:
        return AccountLinkDecision(
            allowed=False,
            reason=(
                "Automatic linking by matching email alone is forbidden. "
                "The user must sign in to the existing account and link explicitly."
            ),
            conflict=True,
        )

    return AccountLinkDecision(
        allowed=False,
        reason="Conflicting identity record requires explicit authenticated linking.",
        conflict=True,
    )
