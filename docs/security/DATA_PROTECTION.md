# Data Protection

## Principles
Collect the minimum data required, restrict access, protect data in transit and at rest, and define retention and deletion before production.

## Controls
- TLS for network traffic.
- Managed encryption at rest for database, object storage and backups.
- Least-privilege service credentials.
- Secret storage outside source control and client bundles.
- Redaction of personal content, tokens and document text from logs.
- Workspace authorization on every access.
- Secure, time-limited export access.
- Dependency and vulnerability monitoring.

## AI provider handling
Before sending user content to an external model provider, document the data sent, purpose, region, retention terms, training-use settings and contractual controls. Do not claim provider privacy guarantees without verifying current terms.

## Data subject workflows
Define access, correction, export and deletion workflows with product/legal review. Ensure deletion covers derived text, vectors, cached content and object storage, subject to approved legal retention.

## Incident response
Maintain a process for detection, containment, credential rotation, impact assessment, notification decisions and post-incident remediation.
