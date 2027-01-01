# AI Model Catalog and Adoption Register

All entries below are candidates, not proof of integration. Verify current model cards, licenses, access, API availability, cost and deployment constraints before use.

| Model/provider | Intended task | Status | Guardrail |
|---|---|---|---|
| Google Gemini API | Main extraction and structured reasoning | Primary candidate | Schema validation, provider terms review, budget and timeout |
| sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2 | Embeddings and semantic retrieval | Candidate | Similarity is not evidence or contradiction proof |
| BAAI/bge-reranker-base | Rank candidate evidence passages | Candidate | Evaluate ranking quality on labelled examples |
| facebook/bart-large-mnli | Experimental NLI signals | Experimental | Never sole verifier; human adjudication |
| ai4bharat/IndicBERTv2-MLM-only | Indian-language understanding | Conditional | Benchmark supported languages and task suitability |
| google/flan-t5-base | Optional text transformation | Conditional | Review output against source |
| impira/layoutlm-document-qa | Document QA | Conditional | Validate format, OCR/layout quality and answer evidence |
| Sarvam Saaras v3 | Speech-to-text | Conditional | Verify API access, languages, latency and retention |
| Sarvam Bulbul v3 | Text-to-speech | Conditional | Verify voice quality, language support and terms |

## Provider adapter contract
Each adapter exposes typed input/output, model identifier, version, timeout, retry policy, rate-limit mapping, token/compute usage, cost metadata and sanitized error types.

## Model adoption checklist
1. Define task and baseline.
2. Verify model card, license and allowed use.
3. Build representative permissioned/synthetic evaluation data.
4. Measure quality, latency, cost and failure modes.
5. Review privacy and retention.
6. Document prompt/schema/model version.
7. Obtain owner approval before production adoption.

## No fabricated claims
Do not state that a model is fine-tuned, deployed, evaluated or used unless repository artifacts and actual experiment logs support that statement.
