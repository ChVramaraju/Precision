# Security, Privacy and Responsible Design

## Data minimization
Only send content needed for the requested analysis to external providers. Do not include secrets or unrelated personal data.

## Authentication and authorization
- Authenticate users through the selected identity provider.
- Enforce project-level authorization server-side on every read/write.
- Configure and test Supabase RLS for user-owned data.
- Keep service-role keys and database credentials out of browser bundles.

## Transport and storage
- Use HTTPS in deployed environments.
- Store uploads in controlled buckets with scoped access.
- Set upload size/type limits; inspect file signatures.
- Define retention and deletion behavior for source documents, OCR text, audio and exports.

## AI provider governance
- Review provider terms, data retention and training-use settings.
- Avoid promising zero retention unless contract/configuration confirms it.
- Log minimal metadata; avoid raw prompt/content logging by default.
- Record model and prompt versions for reproducibility.

## Human oversight
- Recommendations are visibly labelled as proposed.
- Require authorized approval to change agreed scope.
- Keep rejected/pending states separate from approved facts.
- Provide correction and appeal mechanisms.

## Webhooks and integrations
- Verify HMAC signatures with constant-time compare.
- Include timestamp validation and replay protection.
- Restrict outbound destinations to reduce SSRF risk.
