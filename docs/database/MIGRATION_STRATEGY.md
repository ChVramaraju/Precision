# Migration Strategy

## Status
Implementation guidance. No migration framework or migration has been executed by this document.

## Principles
- Schema changes are version-controlled and reproducible.
- Production changes are forward-only by default; emergency rollback plans must be explicit.
- Never edit an already-applied migration.
- Migrations must be safe for existing data and deployed application versions.
- Destructive changes require a backup, data-impact review and explicit approval.

## Workflow
1. Create a migration in the selected migration framework (Alembic is the current Python-stack candidate).
2. Review generated SQL; do not trust autogeneration without inspection.
3. Add constraints and indexes with production impact considered.
4. Test upgrade from the latest supported schema and a representative prior schema.
5. Test application compatibility during rolling deployment.
6. Back up before destructive or high-risk changes.
7. Apply in staging, validate data and application health, then schedule production.
8. Record migration ID, operator, time, outcome and recovery notes.

## Expand-and-contract
For breaking changes: expand with backward-compatible structures; backfill in bounded batches; deploy code using the new structure; verify counts and behavior; remove old structures only after deployed versions no longer depend on them.

## Data migration safety
Use deterministic, restartable backfills. Track progress and make retries idempotent. Avoid long table locks. Preserve original source text and evidence references. Validate row counts, null rates, uniqueness and foreign-key integrity.

## Rollback and recovery
Prefer restoring application compatibility or applying a corrective forward migration. A database restore is a disaster-recovery action and may lose writes since the backup. Define RPO and RTO and rehearse restoration before production.

## Required review checklist
- [ ] Migration has a clear purpose and owner.
- [ ] Migration and recovery behavior is documented.
- [ ] Data loss and lock risks are assessed.
- [ ] Constraints and indexes are justified.
- [ ] Tests cover fresh install and upgrade.
- [ ] Backup and restore implications are understood.
- [ ] Environment-specific execution is controlled.
