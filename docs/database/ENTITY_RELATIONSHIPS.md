# Entity Relationships

## Status
Logical relationship proposal for review; not an implemented schema.

## Aggregate boundaries
A workspace is the authorization boundary. A project is the primary product aggregate. Project-owned records must be queried through a workspace-authorized project context.

## Relationship map
- Workspace has many workspace memberships and projects.
- User has many workspace memberships.
- Project has many source documents, requirements, clarification questions, deliverables, blueprint proposals, decisions, project versions and exports.
- Source document has many source chunks and evidence spans.
- Requirement may cite one or more evidence spans.
- Workspace and project scopes have audit events.

## Referential rules
1. A project cannot reference a workspace that does not own it.
2. Project-owned rows must not be accessible through a different workspace membership.
3. Evidence spans must reference a source document in the same project as the requirement they support.
4. A decision must identify its actor and target proposal or requirement where applicable.
5. A project version is immutable after creation.
6. Deleting a source document must not silently orphan evidence; use an explicit retention/deletion workflow.
7. Cross-project references are disallowed unless a future reviewed feature explicitly introduces them.

## Lifecycle
- Create workspace and membership.
- Create project and persist original request.
- Extract source chunks and evidence.
- Create requirements and questions.
- Create AI proposals separately from confirmed requirements.
- Record human decisions and update current project state.
- Snapshot a version for meaningful milestones and exports.

## Authorization checks
Every read and write must validate workspace membership and role on the server. Never rely solely on client-provided workspace or project IDs. Database row-level security, if enabled, is defense in depth and must be tested with actual application roles.

## See also
- [DATABASE_SCHEMA](./DATABASE_SCHEMA.md)
- [DATA_MODEL](./DATA_MODEL.md)
- [SECURITY_PRIVACY](../security/SECURITY_PRIVACY.md)
