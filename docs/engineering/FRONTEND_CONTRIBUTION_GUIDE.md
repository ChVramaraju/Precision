# Frontend Contribution Guide

## Ownership
Frontend work belongs on `sanjeeth/frontend`. Coordinate API contract changes with backend and database owners before implementation.

## Required workflow
Sync branch; create focused commits; run install, lint, typecheck, unit and relevant E2E checks; push only to the assigned branch; open a PR to develop; describe screenshots, behavior, accessibility and tests.

## Implementation standards
Use TypeScript strict mode, typed API contracts, reusable feature components, semantic HTML and accessible controls. Keep business rules on the server. Do not add dependencies without recording rationale and cost/maintenance impact.

## Definition of done
Responsive behavior verified; loading/empty/error states present; keyboard and focus tested; API errors handled; tests added; no secrets; docs updated; actual test output reported.
