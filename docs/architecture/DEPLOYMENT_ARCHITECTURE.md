# Deployment Architecture

## Proposed topology
- Web: Vercel deployment for Next.js.
- API: Railway service for FastAPI.
- Database/Auth/Storage: Supabase Cloud.
- Optional workers: Railway worker services.
- Optional Redis: managed or containerized Redis when background processing is enabled.
- Optional n8n: managed n8n Cloud only if automation is approved.
- CI: GitHub Actions.

## Environments
Local, preview/staging and production must be isolated. Each has separate credentials, data and provider quotas. Production data must not be copied into development fixtures.

## Containerization
Docker Compose may provide local PostgreSQL/pgvector and Redis. Supabase hosted services may be used for auth/storage; do not run duplicate infrastructure without a documented reason.

## Release pipeline
1. Pull request checks: formatting, lint, type checks, unit tests and secret scanning.
2. Integration checks on develop.
3. Build immutable artifacts.
4. Deploy to preview/staging.
5. Run migration and smoke-test plan.
6. Promote to production with approval and rollback readiness.

## Operational controls
Health/readiness endpoints, structured logs, request correlation IDs, metrics, alerting, bounded retries, database backups, migration rollback strategy and provider budget alerts.

## Secrets
Use platform secret stores. Public frontend variables contain no credentials. Supabase service-role key, database password, Gemini/Sarvam keys and webhook secrets remain server-side.

## Status
This is the target deployment design, not proof that any environment is provisioned or deployed.
