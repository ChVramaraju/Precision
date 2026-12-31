# Round 2 Build and Delivery Plan

## Goal
Deliver a judge-accessible functional product where a user can paste one project request and complete the core request-to-editable-brief workflow end to end.

## Priority 0 — Core required workflow
- Request intake and original wording preservation.
- Explicit extraction.
- Evidence-linked Confirmed / Unclear / Missing classification.
- Vague-term and missing-decision detection.
- Prioritized client questions.
- Editable brief and deliverables checklist.
- Copy/export.

## Priority 1 — Differentiating capabilities
- AI Product Architect: portals/pages/modules/features as proposals with rationale.
- JSON-driven editable wireframes.
- Feedback/approval workflow.
- Unified Project Blueprint and decision/version history.

## Priority 2 — Extensions if time/access permit
- PDF/OCR intake (PyMuPDF/RapidOCR/ONNX Runtime).
- Semantic retrieval and related requirement suggestions (MiniLM + pgvector).
- Experimental NLI conflict signals (BART-MNLI) with human review.
- Indian-language processing (IndicBERT) after evaluation.
- Sarvam voice intake/output after access and testing.
- Redis/ARQ workers and n8n automation only where workload justifies them.

## Round 2 deliverables
- Functional MVP.
- Judge-accessible repository.
- Deployed link or reliable demonstration.
- Architecture and technical decisions.
- Accurate API/model/dataset/library/external-service disclosures.
- User testing or structured feedback where available.
- Actual team contributions supported by repository history.

## Three intended later improvements
Select and commit to these only after confirming event scope and feasibility:
1. Advanced requirement conflict/dependency analysis with evidence and human adjudication.
2. Semantic requirement retrieval/reuse using embeddings and pgvector.
3. Blueprint version diff and change-impact visualization.

Do not claim any improvement is delivered until implemented and tested.
