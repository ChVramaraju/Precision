# API Versioning

## Principles
Avoid premature public versioning while contracts are internal and rapidly evolving. Once external clients depend on an API, use an explicit compatibility policy.

## Compatibility
Additive optional fields are generally compatible. Renaming/removing fields, changing types or semantics, tightening validation, and changing authorization behavior may be breaking.

## Change process
1. Document the change and affected clients.
2. Update schemas and contract tests.
3. Provide a migration path for breaking changes.
4. Support a defined overlap period where practical.
5. Communicate deprecation and removal dates.
6. Remove old behavior only after usage and compatibility review.

## Versioning mechanisms
Choose one public versioning mechanism consistently when needed. The exact URL/header convention remains an architecture decision and must not be assumed in client code ahead of approval.

## Schema evolution
Persisted project snapshots and exported artefacts should carry a schema version so historical data can be interpreted after application changes.
