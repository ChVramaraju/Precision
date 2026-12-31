# Technology Stack and Rationale

This is a proposed stack. A technology becomes part of the implemented system only after the team selects, installs, configures and tests it.

## Core application stack
### Frontend
- Next.js 16, React 19, TypeScript 5: app shell, routing, typed UI.
- Tailwind CSS v4, shadcn/ui, Radix UI: design system and accessible primitives.
- Zustand: local cross-component UI/workspace state.
- TanStack Query: server state, caching and request lifecycle.
- React Hook Form + Zod: form state and client-side schema validation.
- React Flow / XYFlow: editable architecture graph.
- TipTap: editable rich-text project brief.
- Lucide React: interface iconography.
- Motion: UI transitions. GSAP and Three.js/R3F/Drei only where a meaningful visual feature justifies them.
- Recharts and next-intl only if analytics/internationalization becomes an actual requirement.

### Backend
- Python 3.13, FastAPI, Uvicorn: async API/application server.
- Pydantic v2: request/response schemas and validated AI output contracts.
- HTTPX: provider and service HTTP clients.
- Asyncpg: PostgreSQL access where direct async SQL is selected.
- Decimal for exact monetary/decimal quantities; do not use binary float for financial amounts.

### AI
- Gemini API: primary language model candidate for extraction, structured reasoning and question generation.
- LangGraph: stateful multi-stage orchestration and human-in-the-loop checkpoints if workflow complexity requires it.
- Deterministic validators: evidence-span checks, state invariants and permissioned transitions.

## Candidate Hugging Face models
- paraphrase-multilingual-MiniLM-L12-v2: semantic embeddings and similarity retrieval.
- BAAI/bge-reranker-base: rerank retrieved evidence candidates.
- facebook/bart-large-mnli: experimental NLI signals; evaluate domain performance before trust.
- ai4bharat/IndicBERTv2-MLM-only: language understanding for supported Indian-language requests after evaluation.
- google/flan-t5-base: optional summarization/text transformation.
- impira/layoutlm-document-qa: optional document Q&A for supported document formats.

## Document intelligence
- PyMuPDF: PDF text/layout extraction.
- RapidOCR: OCR for scanned/image PDFs.
- ONNX Runtime: optimized local inference where supported.
- Validate MIME type, file signature, page count, size, malware/scanning strategy and OCR confidence. Require user review of low-quality extraction.

## Voice extension
- Sarvam Saaras v3: STT.
- Sarvam Bulbul v3: TTS.
- Use only after API access, cost, supported language, latency and retention terms have been checked.

## Data and platform
- PostgreSQL 18 / Supabase: relational data and managed platform.
- Supabase Auth/GoTrue: user authentication.
- JWT and Supabase RLS: scoped authorization; service role remains server-side.
- Supabase Storage: uploaded source files and exports.
- pgvector: store/index embeddings and perform semantic retrieval. It converts nothing itself; an embedding model generates numerical vectors.
- SQL migrations, functions and triggers only when behavior is easier and safer to enforce in the database.

## Asynchronous processing
- Redis + ARQ: optional queue/cache and background job workers for OCR, lengthy model calls and exports. Do not add if synchronous MVP workload is sufficient.

## Automation and external services
- n8n: optional notifications and integration workflows; no mandatory external integrations in the core product.
- Resend: optional transactional email.
- HMAC-SHA256: webhook signature verification with timestamp/replay protection and constant-time compare.
- Olostep: only if controlled web extraction is introduced.

## Deployment
- Vercel: web application.
- Railway: API and workers.
- Supabase Cloud: database, Auth and Storage.
- Docker Compose: local reproducible services.
- GitHub Actions: CI and quality gates.

## Testing
- Vitest + React Testing Library: frontend unit/component tests.
- Playwright: browser E2E.
- axe-core: accessibility checks.
- Pytest: backend/AI integration tests.
- Ruff + Mypy: Python lint/type checks.
- ESLint + TypeScript: frontend static checks.

## Stack selection rule
For each selected dependency, record: problem addressed, feature using it, alternative considered, cost/licensing/access, evaluation evidence and operational burden.
