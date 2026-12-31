# AI and Requirement-Intelligence Pipeline

## Design
Use an orchestrated, typed pipeline. Do not delegate the entire product to one unconstrained prompt.

## Stages
1. Normalize input while retaining the immutable original.
2. Extract candidate entities and requirement statements.
3. Align each candidate to exact source spans; verify exact quotation/offsets.
4. Assess completeness and ambiguity using explicit rules and model reasoning.
5. Assign Confirmed / Unclear / Missing according to definitions in product requirements.
6. Run optional semantic retrieval, reranking or NLI signals where relevant.
7. Detect potential conflict candidates and show both source statements.
8. Validate output schema, evidence, state invariants and provenance.
9. Persist validated output and allow user correction.
10. Generate brief/checklist/questions from supported facts only.

## Model responsibilities
- Gemini: primary extraction and structured reasoning.
- MiniLM: embeddings for semantic similarity / retrieval.
- BGE reranker: rank candidate source passages after retrieval.
- BART-MNLI: experimental entailment/contradiction signal, not ground truth.
- IndicBERT: optional Indian-language support.
- FLAN-T5: optional transformation/summarization.
- LayoutLM: optional document QA where benchmarked.
- Sarvam: optional speech-to-text and text-to-speech.

## Embeddings and conflict detection
An embedding model converts text into a numerical vector. pgvector stores/indexes vectors and retrieves semantically similar items. Similarity can find related statements; it cannot prove they conflict. Potential contradictions require contextual reasoning and source-backed human review.

## Safety and quality controls
- Model output is untrusted.
- Use typed schema validation and enumerated states.
- Source quotes/offsets must match the original text.
- A confidence score never substitutes for evidence.
- No missing field is auto-filled as a confirmed fact.
- Track prompt/model/schema version and validator outcome.
- Protect user content and follow provider retention controls.
