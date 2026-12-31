# API Contracts

## Status
Contract design baseline. This file intentionally does not invent final endpoint paths or claim routes exist.

## Contract requirements
Every endpoint specification must include:
- method and path;
- authentication requirement and workspace/project authorization rule;
- request schema, field constraints and examples;
- response schema and status codes;
- validation and domain errors;
- pagination and sorting behavior where applicable;
- idempotency and retry semantics;
- rate and payload limits;
- audit events and data classification.

## Resource contract families
| Family | Core operations |
|---|---|
| Projects | create, retrieve, update, list, archive |
| Sources | register, upload, inspect, extract, list |
| Requirements | list, retrieve, edit, classify through validated workflow |
| Evidence | retrieve source-linked spans |
| Questions | generate, edit, resolve |
| Deliverables | create, update, list |
| Proposals | generate, retrieve, accept, edit, reject |
| Versions | create snapshot, list, retrieve |
| Exports | request, inspect status, download authorized artifact |

## Contract rules
- Use explicit DTOs; do not serialize ORM models directly.
- Reject unknown or invalid enum values.
- Preserve original source content and offsets.
- Use stable identifiers and UTC timestamps.
- Return only fields the caller is authorized to see.
- Make destructive operations explicit and auditable.

## Example error shape
A response may contain a stable machine-readable code, human-readable message, request ID and optional field-level details. Never include secrets or raw stack traces.

## Change management
Breaking changes require a documented migration and compatibility window. Update API documentation, generated client types and contract tests together.
