# Security Testing

## Required coverage
- Authentication bypass and token validation.
- Cross-workspace IDOR and role escalation.
- Upload spoofing, parser abuse and resource exhaustion.
- Prompt injection and unsafe model output.
- Secret exposure in logs, errors and client bundles.
- Export and signed URL authorization.
- Rate-limit bypass and expensive endpoint abuse.
- Dependency and container vulnerability checks.
- Database migration and backup restore safety.

## Test environments
Use synthetic or sanitized data. Never run destructive tests against production. Keep test credentials isolated and revoke them after use.

## Release criteria
Critical and high-severity findings must be resolved or explicitly risk-accepted by an authorized owner before release. Record scope, evidence, severity, remediation and retest outcome.
