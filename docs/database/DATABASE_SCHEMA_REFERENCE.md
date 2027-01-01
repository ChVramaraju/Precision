# Precision Database Schema Reference (`0006_priya_conversations`)

All primary keys are UUIDs, timestamps are timezone-aware (`timestamptz`), and every tenant-scoped table carries `workspace_id` for direct RLS evaluation without recursive joins.

## 1. Identity & Workspace Tables

| Table | Key Columns & Constraints | Deletion / Immutability |
|---|---|---|
| `user_profiles` | `user_id` PK (FK `auth.users.id` on Supabase), `display_name` (1..120), `email`, `avatar_url` (`https://%` only) | `CASCADE` from `auth.users`; no client `DELETE`. |
| `user_preferences` | `user_id` PK (FK `user_profiles`), `theme` (`system`/`dark`/`light`), `locale` (2..16), `email_notifications` | `CASCADE` from profile. |
| `workspaces` | `id` PK, `name` (1..160), `slug` UNIQUE, `created_by`, `is_personal` (partial unique `uq_workspaces_personal_owner`) | `RESTRICT` on `auth.users`. |
| `workspace_memberships` | `id` PK, `workspace_id`, `user_id`, `role` (`OWNER`/`ADMIN`/`EDITOR`/`VIEWER`), UNIQUE `(workspace_id, user_id)` | Admin-only mutations. |
| `authentication_audit_events` | `id` PK, `user_id`, `workspace_id`, `event_type`, `provider`, `outcome` (`SUCCESS`/`DENIED`/`ERROR`), `request_id` | Append-only (`INSERT` only for `precision_app`). |
| `workspace_invitations` | `id` PK, `workspace_id`, `email`, `role` (`ADMIN`/`EDITOR`/`VIEWER`), `token_hash` (SHA-256, 64 chars UNIQUE), `status` | Admin-only manage. |

## 2. Project & Discovery Core Tables

| Table | Key Columns & Invariants | Indexes / Uniques |
|---|---|---|
| `projects` | `id`, `workspace_id`, `owner_id`, `name` (1..240), `lifecycle_status`, `job_state`, `settings_json`, `current_blueprint_version_id`, `current_version_number >= 1` | `(workspace_id, updated_at)`, `(owner_id)` |
| `source_requests` | `id`, `workspace_id`, `project_id`, `version_number >= 1`, `original_text` (immutable), `content_sha256` (64), `source_kind` | UNIQUE `(project_id, version_number)` |
| `source_files` | `id`, `workspace_id`, `project_id`, `byte_size > 0`, `sha256_hash` (64), `storage_provider`, `storage_object_key` (no `/`, `..`, `\`, `:`) | UNIQUE `(storage_object_key)` |
| `analysis_runs` | `id`, `workspace_id`, `project_id`, `source_request_id`, `provider`, `model_name`, `prompt_version`, `schema_version`, `status`, `validation_summary_json` | `(workspace_id, project_id)` |
| `requirements` | `id`, `workspace_id`, `project_id`, `external_key`, `state` (`CONFIRMED`/`UNCLEAR`/`MISSING`), `review_status`, `manually_edited`, `approved_by_decision_id` | UNIQUE `(project_id, external_key)` |
| `evidence_spans` | `id`, `requirement_id`, `source_request_id`, `offset_unit = 'UNICODE_CODEPOINT'`, `start_offset >= 0`, `end_offset > start_offset`, `quote_text` | `(workspace_id, requirement_id)` |
| `requirement_gaps` | `id`, `external_key`, `kind` (`GAP`/`CONFLICT`), `priority`, `provenance` (`AI_ADVISORY`/`SAMPLE_ANALYSIS`/`HUMAN_RECORDED`) | UNIQUE `(project_id, external_key)` |
| `requirement_dependencies` | `from_requirement_id <> to_requirement_id`, `dependency_type` | UNIQUE edge |
| `clarification_questions` | `id`, `external_key`, `status`, `origin`, `client_answer`, `answer_actor` (DB CHECK blocks fabricated answers for AI/sample origins!) | UNIQUE `(project_id, external_key)` |
| `architecture_nodes` | `id`, `external_key`, `parent_node_id`, `kind`, `proposal_status` (`PROPOSED`/`ACCEPTED`/`EDITED`/`REJECTED`), `proposal_version >= 1` | UNIQUE `(project_id, external_key)` |
| `architecture_edges` | `from_node_id <> to_node_id`, `edge_type` | UNIQUE edge |
| `visual_preview_specs` | `schema_version = 'visual-spec-v1'`, `spec_json`, `byte_length <= 65536`, `max_depth_seen <= 8`, `validation_valid` | UNIQUE `(project_id, route_path, version_number)` |
| `decisions` | `external_key`, `status`, `options_json`, `scope_impact`, `timeline_impact`, `cost_impact`, `dependency_impact`, `architecture_impact`, `actor_name`, `actor_role` | UNIQUE `(project_id, external_key)` |
| `blueprint_versions` | `version_number >= 1`, `parent_version_id`, `restored_from_version_id`, `snapshot_json`, `read_only = true` (immutable trigger) | UNIQUE `(project_id, version_number)` |
| `blueprint_links` | `blueprint_version_id`, `entity_type`, `entity_id`, `relationship` | UNIQUE link |
| `briefs` | `version_number >= 1`, `status` (`DRAFT`/`REVIEW`/`APPROVED`/`SUPERSEDED`), `blueprint_version_id` | UNIQUE `(project_id, version_number)` |
| `brief_sections` | `brief_id`, `section_key`, `section_title`, `section_order >= 1`, `content_markdown`, `approved_content_markdown`, `manually_edited` | UNIQUE `(brief_id, section_key)` |
| `deliverables` | `external_key`, `approval_state` (`APPROVED`/`PROPOSED`), `priority`, `status`, `approved_by_decision_id` | UNIQUE `(project_id, external_key)` |
| `export_artifacts` | `export_format` (`MARKDOWN`/`JSON`/`PDF`/`DOCX`), `storage_object_key` (safe check), `content_sha256`, `byte_size >= 0`, `status` | `(workspace_id, project_id)` |
| `entity_versions` | `entity_type`, `entity_id`, `version_number >= 1`, `parent_version_id`, `restored_from_version_id`, `read_only = true` (immutable trigger) | UNIQUE `(entity_type, entity_id, version_number)` |
| `activity_events` | `workspace_id`, `project_id`, `actor_user_id`, `category`, `action`, `entity_type`, `entity_id`, `summary`, `request_id` (immutable trigger) | `(workspace_id, occurred_at)`, `(project_id, occurred_at)` |

## 3. Stage 3 & Priya Assistant Tables (`0005`–`0006`)

| Table | Purpose | Migration |
|---|---|---|
| `privacy_requests` | User data export and deletion lifecycle records (no auto-destructive wipe) | `0005_stage3_tables_hardening` |
| `source_file_extractions` | Persisted OCR/PDF/DOCX extraction text & page provenance | `0005_stage3_tables_hardening` |
| `project_comments` | Tenant-scoped collaborative review comments with `OPEN`/`RESOLVED` status | `0005_stage3_tables_hardening` |
| `assistant_conversations` | Persistent Priya assistant conversation threads per user & project | `0006_priya_conversations` |
| `assistant_messages` | Immutable-ordered Priya user & assistant turns with citations metadata | `0006_priya_conversations` |
