# Model Evaluation Plan

## Before selection
Evaluate candidate models on a representative, synthetic or permissioned dataset of project requests. Document dataset origin and usage rights.

## Tasks
- Requirement extraction completeness and precision.
- Source span / quote exact-match accuracy.
- Confirmed vs Unclear vs Missing classification.
- Ambiguity and missing-decision detection.
- Prioritized question relevance.
- Potential contradiction retrieval and explanation quality.
- Structured output validity.
- Latency, token usage, cost and failure rate.
- Supported language quality where IndicBERT/Sarvam are considered.

## Metrics
Use precision, recall and F1 for extraction/classification; exact evidence-span match rate; schema-valid response rate; human adjudication for conflict flags; latency and cost per request. Report sample size and confidence limitations.

## Human evaluation
Have reviewers independently label outputs and resolve disagreements. Do not create or publish results until experiments are actually run. Do not invent user interviews or benchmarks.
