# AI Evaluation Tests

## Evaluation principle
AI quality must be measured against a reviewed dataset and deterministic acceptance criteria. Model confidence is not evidence.

## Dataset dimensions
Include short and long requests, ambiguous language, conflicting statements, missing constraints, multilingual input where supported, noisy OCR, tables, adversarial prompt injection and requests containing sensitive data.

## Core metrics
- Requirement extraction precision and recall.
- Evidence-span exactness and citation coverage.
- CONFIRMED / UNCLEAR / MISSING classification accuracy.
- Missing-detail detection recall.
- Clarification question relevance and coverage.
- Unsupported-claim rate.
- Schema-valid output rate.
- Latency, cost and timeout rate.

## Critical invariants
A false CONFIRMED classification is a high-severity failure. No unsupported statement may be represented as confirmed. Embedding similarity must not independently label contradictions. Prompt injection must not override system policy or cause tool execution.

## Test protocol
Version dataset, prompt, model, preprocessing and scoring rubric. Keep a held-out evaluation set. Review disagreements with human annotators. Report per-language and per-document-type results, not only aggregate scores.

## Release gate
Do not enable a model or feature solely because a demo looks convincing. Define thresholds and regression tolerances before evaluation and require human review for high-impact changes.
