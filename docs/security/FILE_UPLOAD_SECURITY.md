# File Upload Security

## Status
Security requirements for a future upload implementation.

## Intake controls
- Allowlist supported extensions and detected MIME types.
- Enforce per-file and per-project size limits.
- Generate server-side object names; never trust user filenames as paths.
- Reject archives or nested content unless explicitly supported and safely bounded.
- Validate file signatures and parser compatibility.
- Store uploads outside the web root with private access.
- Quarantine files until validation completes.

## Processing controls
Run parsers with resource limits and timeouts. Isolate document processing from API request workers where practical. Defend against decompression bombs, malformed PDFs, embedded scripts, path traversal and parser vulnerabilities. Do not execute macros or embedded content.

## Privacy and access
Authorize upload, processing, preview and download independently. Avoid public object URLs. Use short-lived signed URLs only after authorization.

## Provenance and cleanup
Record size, detected type, checksum, uploader and processing status. Define retention and deletion of original files and extracted derivatives. Log metadata, not document contents.

## Tests
Cover spoofed MIME types, oversized files, malformed documents, path traversal names, unauthorized access, expired URLs, parser timeouts and partial upload cleanup.
