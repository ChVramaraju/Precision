# Deployment and Demo

## Status
Target delivery guidance. No deployment is claimed by this document.

## Environments
Keep local, staging and production configuration separate. Use environment-specific secrets and least-privilege credentials. Do not commit real credentials or production data.

## Deployment readiness
- Validate required environment variables at startup.
- Apply reviewed migrations using a controlled process.
- Verify health/readiness endpoints and dependency connectivity.
- Confirm storage access, CORS, auth callbacks and allowed origins.
- Monitor logs, metrics and error rates after deployment.
- Keep a rollback or recovery procedure available.

## Demo readiness
Use synthetic project requests and documents. Prepare a repeatable scenario that demonstrates source preservation, evidence-backed requirements, unclear and missing details, client questions, editable brief and human-approved proposals.

## Disclosures
Clearly label features that are simulated, experimental, manually curated or unavailable. Do not imply model accuracy, privacy certification or production readiness without evidence.
