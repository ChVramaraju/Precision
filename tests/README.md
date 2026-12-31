# Cross-Application Tests

- `e2e/`: browser-level user journeys.
- `contract/`: API and shared-schema compatibility tests.
- `fixtures/`: synthetic, sanitized reusable test data.
- `evaluation/`: AI datasets, scoring scripts and regression evaluation.

Application-local unit tests remain near their application. Never commit real customer requests, personal data, API keys or private documents as fixtures.
