# Authentication and Authorization

## Status
Security design baseline; provider configuration and policies remain to be implemented and tested.

## Authentication
Use the selected identity provider to authenticate users and validate signed tokens on the server. Verify signature, issuer, audience, expiry and relevant claims. Do not trust identity or role fields supplied only by the client.

## Authorization
Workspace membership is the primary access boundary. Define explicit roles and permissions for project read, project edit, member management, export and administrative actions. Apply least privilege and deny by default.

## Enforcement
- Resolve the authenticated user from a verified token.
- Load membership and role from trusted server-side state.
- Verify project belongs to the authorized workspace.
- Apply authorization before returning data or performing side effects.
- Re-check permissions for background jobs and download URLs.
- Record sensitive administrative and decision actions.

## Database defense in depth
If PostgreSQL row-level security is used, set trusted session context from verified server identity and test pooled-connection reset behavior. RLS does not replace application authorization.

## Sessions and secrets
Keep signing keys and provider credentials in managed secrets, never in source control or client bundles. Define key rotation, token lifetime, revocation and incident procedures before production.

## Required tests
Cover anonymous access, cross-workspace access, role escalation, stale membership, forged claims, expired tokens, background job authorization and object-storage URL leakage.
