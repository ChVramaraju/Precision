"""Unit tests for Google OAuth scope limits, redirect guards, account linking, and RBAC."""

from __future__ import annotations

from app.domain.auth_policy import (
    ExistingIdentityRecord,
    Permission,
    WorkspaceRole,
    evaluate_account_link_safety,
    has_permission,
    validate_google_scopes,
    validate_redirect_target,
)


def test_google_oauth_scopes_are_strictly_minimal() -> None:
    assert validate_google_scopes(["openid", "email", "profile"]) == []
    assert validate_google_scopes(["openid", "https://www.googleapis.com/auth/gmail.readonly"])
    assert validate_google_scopes(["https://www.googleapis.com/auth/drive.readonly"])
    assert validate_google_scopes(["https://www.googleapis.com/auth/contacts.readonly"])
    assert validate_google_scopes([""])


def test_redirect_target_blocks_open_redirects_and_injection() -> None:
    allowed = ["http://localhost:3000", "https://app.precision.example"]
    assert validate_redirect_target("/workspace", allowed_origins=allowed) == "/workspace"
    assert (
        validate_redirect_target(
            "https://app.precision.example/workspace/projects", allowed_origins=allowed
        )
        == "https://app.precision.example/workspace/projects"
    )
    assert validate_redirect_target("//evil.example/steal", allowed_origins=allowed) == "/workspace"
    assert (
        validate_redirect_target("https://evil.example/callback", allowed_origins=allowed)
        == "/workspace"
    )
    assert validate_redirect_target("javascript:alert(1)", allowed_origins=allowed) == "/workspace"
    assert validate_redirect_target("/\\evil", allowed_origins=allowed) == "/workspace"
    assert (
        validate_redirect_target("/workspace\r\nSet-Cookie:x=1", allowed_origins=allowed)
        == "/workspace"
    )


def test_account_link_policy_blocks_email_only_auto_linking() -> None:
    existing = ExistingIdentityRecord(
        user_id="user-existing",
        email="alice@precision.example",
        provider="email",
        provider_subject="sub-email-1",
    )

    # Same email arriving from Google without authenticated existing user MUST NOT auto-link.
    conflict = evaluate_account_link_safety(
        existing_identity=existing,
        authenticated_caller_user_id=None,
        incoming_provider="google",
        incoming_provider_subject="sub-google-99",
        incoming_email="alice@precision.example",
    )
    assert conflict.allowed is False
    assert conflict.conflict is True

    # Same verified provider + subject matches safely.
    same = evaluate_account_link_safety(
        existing_identity=existing,
        authenticated_caller_user_id=None,
        incoming_provider="email",
        incoming_provider_subject="sub-email-1",
        incoming_email="alice@precision.example",
    )
    assert same.allowed is True
    assert same.conflict is False

    # Already linked to another Precision user -> conflict.
    hijack = evaluate_account_link_safety(
        existing_identity=existing,
        authenticated_caller_user_id="user-attacker",
        incoming_provider="email",
        incoming_provider_subject="sub-email-1",
        incoming_email="alice@precision.example",
    )
    assert hijack.allowed is False
    assert hijack.conflict is True


def test_workspace_rbac_is_deny_by_default() -> None:
    assert has_permission(WorkspaceRole.VIEWER, Permission.PROJECT_READ) is True
    assert has_permission(WorkspaceRole.VIEWER, Permission.PROJECT_WRITE) is False
    assert has_permission(WorkspaceRole.VIEWER, Permission.MEMBERS_MANAGE) is False
    assert has_permission(WorkspaceRole.EDITOR, Permission.EXPORT_CREATE) is True
    assert has_permission(WorkspaceRole.EDITOR, Permission.PROJECT_DELETE) is False
    assert has_permission(WorkspaceRole.ADMIN, Permission.MEMBERS_MANAGE) is True
    assert has_permission(WorkspaceRole.ADMIN, Permission.WORKSPACE_SETTINGS_WRITE) is False
    assert has_permission(WorkspaceRole.OWNER, Permission.WORKSPACE_SETTINGS_WRITE) is True
