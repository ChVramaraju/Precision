# Test Strategy and Acceptance Criteria

## Core acceptance tests
1. Original request is preserved unchanged.
2. Extracted candidates contain valid source evidence.
3. A candidate without evidence cannot become Confirmed.
4. Unclear and Missing remain distinct.
5. Brief generator does not fill unknown facts with guesses.
6. Checklist items derive only from confirmed deliverables/approved decisions.
7. Clarification questions link to unresolved decisions.
8. AI architecture proposals remain separate until accepted.
9. User can edit/reject recommendations.
10. Unauthorized users cannot access or change project data.
11. Approved changes create a new blueprint version.
12. Wireframe renderer accepts only validated allowlisted component specifications.
13. OCR low-confidence output is shown for review rather than silently trusted.
14. Provider failure/timeouts produce recoverable UI and job states.

## Test layers
- Backend unit and integration: Pytest.
- Frontend component/unit: Vitest and React Testing Library.
- Browser end-to-end: Playwright.
- Accessibility: axe-core.
- Static checks: Ruff, Mypy, ESLint, TypeScript.

## Example fixtures
Use synthetic request examples across website, booking, learning platform, internal tool and service portal domains. Include vague, contradictory, partial, multilingual and malformed inputs. Clearly label synthetic test fixtures.
