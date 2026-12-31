# Security Policy

## Reporting a vulnerability
Do not publish secrets, tokens, private project requests or exploitable vulnerability details in a public issue. Report suspected vulnerabilities privately to the repository owner/team lead.

## Security baseline
- Keep secrets in environment variables or a managed secret store.
- Commit only placeholder values in `.env.example`.
- Use HTTPS in deployed environments.
- Validate and normalize untrusted input.
- Apply server-side authorization for every project resource.
- Configure Supabase Row Level Security for user-owned records.
- Keep service-role keys server-side only.
- Validate file type, size and processing limits for uploads.
- Avoid logging raw client requests unless strictly necessary and access-controlled.
- Review third-party AI provider retention and data-processing terms before sending client content.
- Verify webhook signatures with constant-time comparison and replay protections.
- Keep dependencies updated and review transitive packages.

## Scope
This file describes planned safeguards. A control must not be described as implemented until it has been configured and tested.
