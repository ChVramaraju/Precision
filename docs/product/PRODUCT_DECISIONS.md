# Product Decisions and Guardrails

## Confirmed direction
- Product: Precision.
- Positioning: AI-powered project discovery and requirement intelligence.
- Core interaction: one pasted project request becomes an editable, evidence-backed project brief.
- Brand: Royal Plum, Champagne Gold and magenta accents; dark and light modes are intended.

## Product decisions
- Preserve the original request alongside analysis.
- Use only Confirmed, Unclear and Missing.
- Keep AI proposal status separate from requirement status.
- Require human approval to change agreed scope.
- Start with a modular architecture; do not create microservices without a demonstrated need.
- Wireframes are structured JSON rendered by an allowlisted UI renderer; image-generation output is not an editable wireframe.
- Embedding models generate numerical vectors; pgvector stores/indexes them.
- Vector similarity is retrieval evidence, not proof of contradiction.
- OCR, voice, advanced retrieval and automation are feature-gated extensions until selected, tested and justified.

## Open decisions before implementation
- Authentication in MVP or a single-user/judge-demo mode?
- Gemini model ID, provider terms, cost budget and rate limits?
- Supabase hosted PostgreSQL or local PostgreSQL first?
- PDF/DOCX export library and exact output requirements?
- Supported languages for the first release?
- Sarvam voice in MVP or optional extension?
- Are PDF/OCR uploads required by the current event criteria beyond pasted-text core?
- Official build window, demo and submission deadlines?

Update this log when decisions are made: date, decision, rationale, owner and affected modules.
