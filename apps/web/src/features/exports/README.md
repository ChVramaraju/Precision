# Exports Feature

- **Status:** Directory anchor only — no feature code exists yet.
- **Owner:** Sanjeeth Malve (`sanjeeth/frontend`).
- **Guidance:** [Frontend Architecture](../../../../../docs/architecture/FRONTEND_ARCHITECTURE.md) and [Frontend Screen States](../../../../../docs/product/FRONTEND_SCREEN_STATES.md).

## Purpose
Export panel for generating, copying, and downloading client-review and developer-handoff outputs from a selected blueprint version.

## Boundaries and rules
- Preserve clear separation between confirmed items, unclear/missing items (`To be confirmed`), and pending proposals in exported previews.
- Surface truthful async export job states and safe retry behavior with request-ID error correlation.
