"""Canonical Precision enumerations (no FastAPI, SQLAlchemy, or SDK imports)."""

from __future__ import annotations

from enum import StrEnum


class RequirementState(StrEnum):
    """Exactly three valid requirement states (product invariant)."""

    CONFIRMED = "CONFIRMED"
    UNCLEAR = "UNCLEAR"
    MISSING = "MISSING"


class ProposalStatus(StrEnum):
    """Proposal lifecycle statuses — strictly separate from RequirementState."""

    PROPOSED = "PROPOSED"
    ACCEPTED = "ACCEPTED"
    EDITED = "EDITED"
    REJECTED = "REJECTED"


class ProcessingJobState(StrEnum):
    """Canonical asynchronous processing job states."""

    QUEUED = "QUEUED"
    PROCESSING = "PROCESSING"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class ProjectLifecycleStatus(StrEnum):
    """Project lifecycle statuses — strictly separate from RequirementState."""

    DRAFT = "DRAFT"
    ANALYSING = "ANALYSING"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    CLARIFICATION_PENDING = "CLARIFICATION_PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    READY = "READY"
    ARCHIVED = "ARCHIVED"


class ReviewStatus(StrEnum):
    UNREVIEWED = "UNREVIEWED"
    APPROVED = "APPROVED"
    EDITED = "EDITED"
    DEFERRED = "DEFERRED"


class QuestionStatus(StrEnum):
    DRAFT = "DRAFT"
    READY_TO_SEND = "READY_TO_SEND"
    SENT = "SENT"
    ANSWERED = "ANSWERED"
    RESOLVED = "RESOLVED"


class QuestionOrigin(StrEnum):
    AI_GENERATED = "AI_GENERATED"
    GENERATED_SAMPLE = "GENERATED_SAMPLE"
    USER_CUSTOM = "USER_CUSTOM"


class Priority(StrEnum):
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"


class GapKind(StrEnum):
    GAP = "GAP"
    CONFLICT = "CONFLICT"


class ArchitectureKind(StrEnum):
    ROLE = "ROLE"
    PORTAL = "PORTAL"
    MODULE = "MODULE"
    PAGE = "PAGE"
    FEATURE = "FEATURE"
    JOURNEY = "JOURNEY"


class DeliverableApprovalState(StrEnum):
    """Official deliverables checklist contains APPROVED items only."""

    APPROVED = "APPROVED"
    PROPOSED = "PROPOSED"


class OffsetUnit(StrEnum):
    """Canonical evidence span offset unit across backend, AI, DB, and frontend."""

    UNICODE_CODEPOINT = "UNICODE_CODEPOINT"


class VisualRootType(StrEnum):
    PAGE = "page"


class VisualNestedType(StrEnum):
    SECTION = "section"
    HEADER = "header"
    FOOTER = "footer"
    NAV = "nav"
    GRID = "grid"
    STACK = "stack"
    CARD = "card"
    HEADING = "heading"
    TEXT = "text"
    BADGE = "badge"
    BUTTON = "button"
    INPUT = "input"
    TEXTAREA = "textarea"
    SELECT = "select"
    CHECKBOX = "checkbox"
    TABLE = "table"
    LIST = "list"
    LIST_ITEM = "list-item"
    TABS = "tabs"
    STAT = "stat"
    DIVIDER = "divider"
    ALERT = "alert"
    AVATAR = "avatar"


ALLOWED_VISUAL_NESTED_TYPES: frozenset[str] = frozenset(item.value for item in VisualNestedType)
ALLOWED_VISUAL_TYPES: frozenset[str] = ALLOWED_VISUAL_NESTED_TYPES | {VisualRootType.PAGE.value}

CANONICAL_BRIEF_SECTION_KEYS: tuple[tuple[str, str], ...] = (
    ("executive_summary", "1. Executive Summary"),
    ("project_goals", "2. Project Goals & Problem Statement"),
    ("target_users", "3. Target Users & Roles"),
    ("confirmed_scope", "4. Confirmed Scope"),
    ("unclear_items", "5. Unclear Items & Open Questions"),
    ("missing_details", "6. Missing Details & Assumptions"),
    ("proposed_architecture", "7. Proposed Architecture & Modules"),
    ("deliverables", "8. Approved Deliverables"),
    ("risks_next_steps", "9. Risks & Recommended Next Steps"),
)
