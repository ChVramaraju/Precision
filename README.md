<p align="center">
  <img src="apps/web/src/app/icon.svg" alt="Precision logo" width="64" height="64" />
</p>

<h1 align="center">Precision</h1>

<p align="center">
  <strong>From ambiguous ideas to structured project clarity.</strong>
</p>

<p align="center">
  An AI-powered project discovery and requirement-intelligence platform that transforms vague project requests into evidence-backed requirements, prioritized clarification questions, proposed architecture, validated visual previews, traceable decisions, and development-ready project briefs.
</p>

<p align="center">
  <a href="https://precision-five-lilac.vercel.app"><img src="https://img.shields.io/badge/Live_App-Vercel-431C4A?style=for-the-badge&logo=vercel&logoColor=DEC082" alt="Live App on Vercel" /></a>
  <a href="https://precision-api-production.up.railway.app/health/ready"><img src="https://img.shields.io/badge/API-Railway_FastAPI-1A141E?style=for-the-badge&logo=fastapi&logoColor=DEC082" alt="API on Railway" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-120E14?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-120E14?style=flat-square&logo=react&logoColor=DEC082" alt="React 19" />
  <img src="https://img.shields.io/badge/Python-3.13-431C4A?style=flat-square&logo=python&logoColor=white" alt="Python 3.13" />
  <img src="https://img.shields.io/badge/PostgreSQL-17_RLS-2A7A57?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 17 RLS" />
  <img src="https://img.shields.io/badge/AI-Sarvam--First_%2B_Gemini-7D4287?style=flat-square" alt="Sarvam-First + Gemini Fallback" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-C9A86A?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://precision-five-lilac.vercel.app"><strong>Launch Live App</strong></a> ·
  <a href="#table-of-contents">Table of Contents</a> ·
  <a href="docs/reference/API_REFERENCE.md">API Reference (85 Paths)</a> ·
  <a href="docs/reference/ENVIRONMENT_VARIABLES.md">Env Vars</a> ·
  <a href="#14-local-development-setup">Local Setup</a> ·
  <a href="#19-known-limitations-and-roadmap">Limitations & Roadmap</a>
</p>

<p align="center">
  <img src="docs/assets/landing-dark.jpg" alt="Precision live landing page (dark theme)" width="880" />
</p>

> **Core integrity rule:** *No evidence, no confirmed requirement.* Precision never silently converts an AI suggestion, common convention, or unstated assumption into a client-confirmed commitment.

---

## Table of Contents

1. [Project Overview & Positioning](#1-project-overview--positioning)
2. [The Problem](#2-the-problem)
3. [What Is Precision?](#3-what-is-precision)
4. [Complete Customer Journey](#4-complete-customer-journey)
5. [Complete Feature Documentation](#5-complete-feature-documentation)
6. [Priya: Conversational AI Voice Assistant](#6-priya-conversational-ai-voice-assistant)
7. [Technical Architecture](#7-technical-architecture)
8. [AI Intelligence and Model Orchestration](#8-ai-intelligence-and-model-orchestration)
9. [Backend Architecture](#9-backend-architecture)
10. [Database Architecture](#10-database-architecture)
11. [Security Architecture](#11-security-architecture)
12. [API Documentation](#12-api-documentation)
13. [Repository Structure](#13-repository-structure)
14. [Local Development Setup](#14-local-development-setup)
15. [Environment Variables](#15-environment-variables)
16. [Deployment Guide](#16-deployment-guide)
17. [Testing and Quality Assurance](#17-testing-and-quality-assurance)
18. [Troubleshooting](#18-troubleshooting)
19. [Known Limitations and Roadmap](#19-known-limitations-and-roadmap)
20. [Contribution Guidelines](#20-contribution-guidelines)
21. [Project Status and Future Direction](#21-project-status-and-future-direction)
22. [Acknowledgements, Links, and License](#22-acknowledgements-links-and-license)

---

## 1. Project Overview & Positioning

| Item | Verified Value |
| :--- | :--- |
| **Product** | **Precision** (*From Complexity to Clarity.*) |
| **Category** | AI-powered Project Discovery & Requirement Intelligence Platform |
| **Live Frontend** | [https://precision-five-lilac.vercel.app](https://precision-five-lilac.vercel.app) (Vercel) |
| **Live API** | [https://precision-api-production.up.railway.app](https://precision-api-production.up.railway.app) (Railway, `/health/ready` → `200`) |
| **GitHub Repository** | [https://github.com/ChVramaraju/Precision](https://github.com/ChVramaraju/Precision) |
| **Database & Auth** | Supabase PostgreSQL 17.12 (`Precision-dev`, ref `naqkcmraefhpnbkubual`, `ap-south-1` — see [Section 16](#16-deployment-guide)) |
| **Architecture** | Modular monorepo (`apps/web` Next.js 16 + `apps/api` FastAPI) governed by [ADR-008](docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md) |
| **License** | [MIT License](LICENSE) |

### Key Documentation Hubs

| Audience | Start Here |
| :--- | :--- |
| **Evaluators & Stakeholders** | [Complete Customer Journey](#4-complete-customer-journey) · [Feature Catalogue](#5-complete-feature-documentation) · [Known Limitations](#19-known-limitations-and-roadmap) |
| **Backend & API Engineers** | [API Reference (85 paths / 111 ops)](docs/reference/API_REFERENCE.md) · [Backend Architecture](#9-backend-architecture) · [Error Handling](docs/api/ERROR_HANDLING.md) |
| **Database & Security Reviewers** | [Database Architecture](#10-database-architecture) · [Security Architecture](#11-security-architecture) · [Final Security Audit](docs/production/SECURITY_FINAL_AUDIT.md) |
| **Contributors & Operators** | [Local Setup](#14-local-development-setup) · [Environment Variables](docs/reference/ENVIRONMENT_VARIABLES.md) · [Deployment Guide](docs/production/DEPLOYMENT_GUIDE.md) · [DR Runbook](docs/production/DATABASE_BACKUP_AND_RECOVERY.md) |

---

## 2. The Problem

Software projects rarely fail because teams cannot write code. They fail early because **initial client requests hide critical decisions**:

- Clients describe business goals in short, informal messages, overlooking edge cases and operational details.
- Important functional and non-functional requirements (roles, deadlines, integrations, policies, acceptance criteria) are omitted.
- Developers and agencies silently fill gaps with assumptions that clash with client expectations mid-build.
- Generic AI chat tools make this worse by inventing plausible requirements and presenting guesses as settled facts.
- Clarifications, meeting notes, wireframes, and approvals end up scattered across chat threads, documents, and tickets.
- Teams cannot trace *why* a feature is in scope, *who* approved it, or *which* original sentence justified it.

### Before & After Precision *(Illustrative Example)*

| Unstructured Client Request | Structured Precision Output |
| :--- | :--- |
| *"I want a booking portal for my home repair service. Customers should be able to schedule technician visits and receive appointment updates."* | **Original Request:** Preserved verbatim with SHA-256 checksum<br>**`CONFIRMED`:** Booking portal (`quote + UNICODE_CODEPOINT span`), technician visit scheduling, appointment updates<br>**`UNCLEAR`:** Available time slots, update channels/triggers (SMS vs email vs WhatsApp), advance booking window<br>**`MISSING`:** Service area coverage, technician dispatch logic, cancellation/rescheduling policy, payment flow<br>**`PROPOSED` (held separate):** Customer portal, technician portal, admin portal, recommended pages & `visual-spec-v1` wireframes<br>**Outputs:** Prioritized clarification questions, editable 9-section brief, approved-only deliverables checklist, PDF/DOCX/MD/JSON exports |

---

## 3. What Is Precision?

Precision is a **connected discovery-to-brief workspace** — not a generic chat box or project-management board. Every module shares one relational project bundle so changes stay traceable from raw client wording to final handoff:

1. **Multi-modal Intake (Verbatim Source Lock):** Paste raw text or upload PDF, DOCX, TXT, or Markdown documents. Original request text is locked in PostgreSQL (`source_requests`) with SHA-256 integrity and immutability triggers.
2. **Requirement Intelligence:** Extracts requirements via strict schema validation, maps exact source quotations using `UNICODE_CODEPOINT` offsets, and classifies every item strictly as **`CONFIRMED`**, **`UNCLEAR`**, or **`MISSING`**. Unsupported claims are downgraded deterministically.
3. **Advisory Gap & Conflict Detection:** Flags missing specifications and potentially contradictory statements for human review. Similarity alone never declares entailment or contradiction.
4. **Clarification Management:** Generates prioritized questions tied to gaps or requirements, tracks manual send status, and records verbatim client answers with actor/role attribution (no fabricated answers).
5. **AI Product Architect:** Proposes roles, portals, modules, pages, features, and journeys as directed graph nodes/edges (`CONTAINS`, `DEPENDS_ON`, `NAVIGATES_TO`, `USES_FEATURE`, `OWNED_BY_ROLE`) inside an interactive React Flow canvas with declarative Mermaid export.
6. **Visual Preview Studio:** Renders strict **`visual-spec-v1`** JSON wireframes across **24 allowlisted component types** (1 root `page` + 23 nested) with depth/node/byte limits and two-pass `target_node_id` validation — zero arbitrary HTML, JS, or JSX execution.
7. **Decision Intelligence:** Captures human decisions (`actor_name`, `actor_role`, `status`, `rationale`, timestamp, `affected_entities_json`) plus optional AI-advisory multi-axis impact analysis (scope, timeline, cost, dependency, architecture).
8. **Unified Project Blueprint & Version History:** Connects requirements, architecture, previews, decisions, comments, and immutable `blueprint_versions` snapshots (restoration always appends a new version).
9. **Brief Builder & Deliverables:** Editable 9-section canonical brief baseline (TipTap editor; AI regeneration preserves human-edited sections) paired with a deliverables checklist that keeps `APPROVED` items (requiring `approved_by_decision_id`) separate from `PROPOSED` items.
10. **Server-Side Exports:** Generates styled **PDF** (`ReportLab`), **DOCX** (`python-docx`), **Markdown**, and **JSON** artifacts stored privately with SHA-256 hashes and short-lived download URLs.
11. **Priya AI Voice Assistant:** Context-aware conversational assistant grounded in the active project bundle, persisted in PostgreSQL, with Sarvam AI speech-to-text (`saaras:v4`), emotion-aware text-to-speech (`bulbul:v4-flash`), and a strict per-session audio consent gate.

### Live Visual Snapshots (Authentic Production Captures)

<p align="center">
  <img src="docs/assets/landing-light.jpg" alt="Precision landing page in light theme" width="49%" />
  <img src="docs/assets/login-dark.jpg" alt="Precision Google OAuth and email login page" width="49%" />
</p>
<p align="center">
  <img src="docs/assets/interactive-demo.jpg" alt="Precision client-side interactive sample request analyzer" height="330" />
  <img src="docs/assets/mobile-dark.jpg" alt="Precision responsive mobile view" height="330" />
</p>
<p align="center">
  <sub>Authentic captures from <code>https://precision-five-lilac.vercel.app</code> showing light/dark themes, live login (Supabase Auth), interactive sample analyzer, and responsive 390px mobile layout.</sub>
</p>

> **Recommended future screenshots:** Authenticated workspace captures (Overview, Requirements evidence viewer, React Flow Architecture, Visual Preview Studio, Priya live chat/voice, Integrations Status) are intentionally omitted from `docs/assets/` until captured cleanly without personal workspace data.

---

## 4. Complete Customer Journey

```mermaid
flowchart LR
  A["1. Public Entry<br/>/ (Intro & Landing)"] --> B["2. Auth<br/>/login · /signup<br/>Google PKCE / Email"]
  B --> C["3. Workspace & Project<br/>/workspace/projects/new"]
  C --> D["4. Immutable Intake<br/>Text / PDF / DOCX / TXT / MD"]
  D --> E["5. Requirement Intel<br/>CONFIRMED · UNCLEAR · MISSING"]
  E --> F["6. Clarifications & Decisions<br/>Questions · Answers · Impact"]
  F --> G["7. Architect & Previews<br/>React Flow · visual-spec-v1"]
  G --> H["8. Blueprint & Brief<br/>vN Snapshots · 9 Sections"]
  H --> I["9. Deliverables & Exports<br/>Approved-Only · PDF/DOCX/MD/JSON"]
  E -.-> P["Priya AI Voice Assistant<br/>Grounded Chat · STT / TTS"]
  G -.-> P
  H -.-> P
```

| Stage | Route(s) & UI Entry | User Action | Frontend Behavior | Backend & Storage Flow | Persisted Output |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Access & Auth** | `/`, `/get-started`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback` | Skip/replay intro, try client-side sample analyzer, sign in via Google OAuth PKCE or email/password, reset password | Supabase SSR cookie client (`apps/web/src/lib/supabase/`), route guard redirects `/workspace` → `/login?returnTo=%2Fworkspace` | `/auth/callback` exchanges PKCE code; FastAPI validates Bearer JWT (`ES256`/`RS256` JWKS) and provisions user/workspace on `/api/v1/auth/me` | `user_profiles`, `user_preferences`, `workspaces`, `workspace_memberships`, `authentication_audit_events` |
| **B. Workspace & Project Init** | `/workspace`, `/workspace/projects`, `/workspace/projects/new` | Review workspace dashboard, switch active project, create a new project | TanStack Query syncs active workspace & project bundles (`precision-query.ts`, `precision-mapper.ts`) | `GET /api/v1/workspaces`, `POST /api/v1/workspaces/{id}/projects` under RLS `precision_app` | `projects` (`lifecycle_status`, `job_state`) |
| **C. Request Intake & Files** | `/workspace/projects/new`, `source-files-panel.tsx` | Paste client request text and/or upload PDF, DOCX, TXT, MD, PNG, JPEG, or WEBP (≤ 15 MB) | Validates client limits; triggers multipart upload and text extraction action | `POST /source-requests` locks verbatim text + SHA-256; `POST /source-files/upload` validates MIME + magic bytes, uploads to private `precision-sources` bucket; `POST /extract` runs `pypdf`/`python-docx` (optional local Tesseract) | `source_requests` (immutable), `source_files`, `source_file_extractions`, Storage object |
| **D. Requirement Intelligence** | `/workspace/projects/[projectId]/requirements` | Click **Run AI Analysis** or **Detect Gaps (AI)**; filter states; inspect verbatim quote; manually edit/approve/defer | Renders exact `UNICODE_CODEPOINT` highlights converted safely to JS UTF-16 indexes; guards against double-submit | `POST /ai/analyze-requirements` routes to `sarvam-105b` (Gemini fallback), validates JSON + exact substring match, downgrades unsupported claims; `POST /ai/detect-conflicts` flags advisory gaps | `analysis_runs`, `requirements`, `evidence_spans`, `requirement_gaps`, `requirement_dependencies` |
| **E. Clarifications & Decisions** | `.../clarifications`, `.../decisions` | Generate questions (AI), edit priority/text, mark sent manually, record verbatim client answer + actor; run **Analyze Impact (AI)** | Enforces actor/role inputs before marking answered/approved; separates manual send status from unconfigured SMTP | `POST /ai/generate-clarifications`, `PATCH /clarifications/{id}`, `POST /decisions`, `POST /ai/analyze-decision-impact` | `clarification_questions` (`no_fabricated_client_answer` CHECK), `decisions` |
| **F. Product Architect** | `.../architecture` | Click **Propose Architecture (AI)**; edit/add nodes & typed edges; Accept / Edit / Reject proposals; copy/export Mermaid `.mmd` | Interactive `@xyflow/react` canvas + safe declarative `flowchart LR` serializer | `POST /ai/propose-architecture`, CRUD on `/architecture` and `/architecture/edges` | `architecture_nodes`, `architecture_edges` |
| **G. Visual Preview Studio** | `.../preview` | Inspect wireframe preview, edit `visual-spec-v1` JSON, switch viewport preview, save validated spec | Runs strict client-side validator (`visual-spec-validator.ts`) and renders only 24 allowlisted React components | `POST /api/v1/visual-specs/validate` and `POST /previews` enforce Draft 2020-12 schema, 64 KiB UTF-8 cap, depth ≤ 8, nodes ≤ 120, two-pass `target_node_id` | `visual_preview_specs` (JSON only; no HTML/JS/JSX) |
| **H. Brief Builder** | `.../brief` | Edit 9 canonical sections in TipTap; click **AI Regenerate (keep edits)** | Preserves manually edited sections visually and prevents AI overwrite | `POST /ai/generate-brief` updates untouched sections only; `PUT /briefs/{id}/sections/{key}` marks `manually_edited` | `briefs`, `brief_sections` |
| **I. Blueprint & History** | `.../blueprint`, `.../history` | Inspect connected traceability links, post project comments, create immutable snapshot, compare or restore historical version | Displays version diff and clearly marks historical snapshots read-only | `POST /blueprints`, `POST /blueprints/{id}/restore` (appends new row), `GET /versions/compare`, `/comments` | `blueprint_versions`, `blueprint_links`, `entity_versions`, `project_comments`, `activity_events` |
| **J. Deliverables & Exports** | `.../deliverables`, `.../exports` | Propose deliverables; promote to `APPROVED` by selecting a decision ID; generate PDF, DOCX, Markdown, or JSON | Modal enforces `approved_by_decision_id` on approval; triggers authenticated blob download | `PATCH /deliverables/{id}`, `POST /exports/generate` (ReportLab / python-docx / UTF-8 MD / JSON + SHA-256) | `deliverables`, `export_artifacts`, private Storage object |
| **K. Priya AI Assistant** | Right sidebar drawer (all `/workspace/*` routes) & mobile drawer | Create/switch/delete threads, ask project-aware questions, optionally enable consent checkbox for voice STT/TTS | Sends messages to active project context; `priya-voice-engine.ts` manages mic consent, MediaRecorder/WAV upload, playback & `URL.revokeObjectURL` | `POST /assistant/chat` (`sarvam-105b-conversations`), `POST /assistant/voice/transcribe` (`saaras:v4`), `POST /assistant/voice/synthesize` (`bulbul:v4-flash`) | `assistant_conversations`, `assistant_messages` (zero audio blobs stored) |
| **L. Settings & Integrations** | `/workspace/settings`, `/workspace/help` | Edit profile, view Google/email auth status, inspect workspace invitations & privacy requests, check live integration health | `integrations-status-panel.tsx` polls live `/ai/status`, `/integrations/status`, `/integrations/usage` | `GET/PATCH /auth/profile`, `/auth/privacy/*`, `/workspaces/{id}/invitations`, `/integrations/*` | `user_profiles`, `privacy_requests`, `workspace_invitations` |

---

## 5. Complete Feature Documentation

| Feature | Frontend Entry | Backend Module(s) | DB Tables | AI / External Deps | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Cinematic Particle Intro & Landing** | `features/intro/*`, `features/landing/*` | Client-side only (no auth required) | None | Three.js, Motion, client-side sample analyzer | **Implemented & Live** |
| **Auth, OAuth PKCE & Profile** | `features/auth/*`, `app/auth/callback/route.ts` | `endpoints/auth.py`, `auth_service.py`, `supabase_jwt.py` | `user_profiles`, `user_preferences`, `workspaces`, `workspace_memberships`, `authentication_audit_events` | Supabase Auth (Google OAuth + Email/Password) | **Implemented & Live** |
| **Workspace & Project Management** | `overview-dashboard.tsx`, `projects-view.tsx`, `new-project-view.tsx` | `endpoints/precision.py`, `precision_service.py` | `workspaces`, `projects`, `activity_events` | PostgreSQL 17 RLS | **Implemented & Live** |
| **Immutable Source Intake & Files** | `new-project-view.tsx`, `source-files-panel.tsx` | `endpoints/stage3.py`, `storage/adapters.py`, `documents/extractor.py` | `source_requests`, `source_files`, `source_file_extractions` | Supabase private bucket `precision-sources`, `pypdf`, `python-docx` | **Implemented & Live** *(native text; scanned OCR off in prod container)* |
| **Requirement Intelligence & Evidence** | `requirements-view.tsx` | `intelligence_service.py`, `domain/invariants.py` | `analysis_runs`, `requirements`, `evidence_spans`, `requirement_gaps`, `requirement_dependencies` | `sarvam-105b` (Gemini fallback) | **Implemented & Live** |
| **Clarifications & Client Answers** | `clarifications-view.tsx` | `endpoints/precision.py`, `intelligence_service.py` | `clarification_questions` | `sarvam-105b` (Gemini fallback); manual send tracking | **Implemented & Live** *(auto email blocked — no SMTP)* |
| **AI Product Architect** | `architecture-view.tsx` | `endpoints/precision.py`, `endpoints/stage3.py` | `architecture_nodes`, `architecture_edges` | `sarvam-105b`, React Flow, Mermaid `flowchart LR` | **Implemented & Live** |
| **Visual Preview Studio** | `preview-studio-view.tsx`, `visual-spec-validator.ts` | `endpoints/contracts.py`, `visual_spec_service.py` | `visual_preview_specs` | Shared Draft 2020-12 JSON Schema (`visual-spec-v1`) | **Implemented & Live** |
| **Decision Intelligence** | `decisions-view.tsx` | `endpoints/precision.py`, `intelligence_service.py` | `decisions` | `sarvam-105b` (advisory impact analysis) | **Implemented & Live** |
| **Unified Blueprint & Versioning** | `blueprint-view.tsx`, `history-view.tsx` | `precision_service.py`, `endpoints/stage3.py` | `blueprint_versions`, `blueprint_links`, `entity_versions` | PG immutability triggers | **Implemented & Live** |
| **9-Section Brief Builder** | `brief-builder-view.tsx` | `endpoints/precision.py`, `intelligence_service.py` | `briefs`, `brief_sections` | TipTap 3, `sarvam-105b` (preserves edited sections) | **Implemented & Live** |
| **Approved-Only Deliverables** | `deliverables-view.tsx` | `endpoints/precision.py`, `domain/invariants.py` | `deliverables` | Explicit `approved_by_decision_id` FK | **Implemented & Live** |
| **Server-Side Exports (PDF/DOCX/MD/JSON)** | `exports-view.tsx` | `export_service.py`, `endpoints/stage3.py` | `export_artifacts` | ReportLab, python-docx, Supabase Storage | **Implemented & Live** |
| **Comments, Duplication & Invitations** | `project-comments-panel.tsx`, `workspace-invitations-panel.tsx` | `endpoints/stage3.py` | `project_comments`, `workspace_invitations` | SHA-256 token hash (email dispatch awaits SMTP) | **Implemented** *(invite email manual)* |
| **Lexical Tenant-Safe Retrieval** | Backend API (`/retrieve`) | `retrieval_service.py` | Project bundle tables | Pure PostgreSQL/in-app lexical search | **Implemented & Live** *(`pgvector` roadmap)* |
| **Priya Chat & Multilingual Voice** | `priya-panel.tsx`, `priya-voice-engine.ts` | `endpoints/stage3.py`, `voice/sarvam_adapter.py`, `voice/emotion.py` | `assistant_conversations`, `assistant_messages` | `sarvam-105b-conversations`, `saaras:v4`, `bulbul:v4-flash` | **Implemented & Live** *(REST STT; physical barge-in pending HW test)* |
| **Privacy Requests & Live Diagnostics** | `settings-help-views.tsx`, `integrations-status-panel.tsx` | `endpoints/stage3.py`, `health_service.py` | `privacy_requests` | Live provider/DB telemetry | **Implemented & Live** |

### Non-Negotiable Product Invariants

These rules are enforced simultaneously by **Pydantic validation**, **domain logic (`apps/api/app/domain/invariants.py`)**, and **PostgreSQL CHECK constraints / triggers**:

- Requirement states are strictly bounded to **`CONFIRMED`**, **`UNCLEAR`**, and **`MISSING`**.
- Evidence offsets use **`UNICODE_CODEPOINT`** (`end_offset > start_offset`, `quote_text` non-empty) with explicit JS UTF-16 conversion in the browser.
- `source_requests.original_text` is immutable and protected from `UPDATE`/`DELETE` by database triggers.
- `clarification_questions` cannot be marked `ANSWERED`/`RESOLVED` from AI/sample origin without a non-empty `answer_actor`.
- `deliverables` require an explicit `approved_by_decision_id` to enter official `APPROVED` scope.
- `visual_preview_specs` enforce `schema_version = 'visual-spec-v1'`, `byte_length <= 65536` (64 KiB UTF-8), `max_depth_seen <= 8`, `max_nodes <= 120`, and **24 allowlisted component types** (`page` root-only + `alert`, `avatar`, `badge`, `button`, `card`, `checkbox`, `divider`, `footer`, `grid`, `header`, `heading`, `input`, `list`, `list-item`, `nav`, `section`, `select`, `stack`, `stat`, `table`, `tabs`, `text`, `textarea`).
- Historical `blueprint_versions`, `entity_versions`, and `activity_events` are immutable read-only records; restoring a version always appends a new record.

---

## 6. Priya: Conversational AI Voice Assistant

<p align="center">
  <img src="apps/web/public/images/priya-portrait.jpg" alt="Priya — Precision AI Assistant" width="220" />
</p>

**Priya** is Precision's context-aware project architect embedded in the collapsible right panel across every authenticated workspace route (`apps/web/src/features/workspace/priya-panel.tsx` and `priya-voice-engine.ts`).

### Priya Interaction & Voice Flow

```mermaid
sequenceDiagram
  actor U as User
  participant UI as Priya Panel (Next.js)
  participant API as FastAPI (/api/v1)
  participant DB as PostgreSQL 17 (RLS)
  participant S as Sarvam AI (Primary)
  participant G as Gemini (Fallback)

  U->>UI: Types message OR enables audio consent & speaks
  opt Voice Input (Consent Required)
    UI->>API: POST /assistant/voice/transcribe (audio <= 10 MB)
    API->>API: Verify consent flag (HTTP 422 if missing) & magic bytes
    API->>S: POST /speech-to-text (model: saaras:v4, mode: codemix)
    S-->>API: Transcript text
    API-->>UI: Populates message input (zero audio stored)
  end
  UI->>API: POST /assistant/chat (conversation_id, message)
  API->>DB: Load active project bundle under precision_app RLS
  API->>S: POST /v2/chat/completions (sarvam-105b-conversations)
  alt Sarvam unavailable / schema failure / circuit OPEN
    API->>G: Selective fallback (gemini-3.1-flash-lite)
  end
  API->>DB: Persist user + assistant turns (assistant_messages)
  API-->>UI: Grounded reply + citations + suggested emotion label
  opt Voice Output (Consent Required)
    UI->>API: POST /assistant/voice/synthesize (consent=true)
    API->>API: Strip [EMOTION:*] tags + map tone profile (loudness <= 0.96)
    API->>S: POST /text-to-speech (bulbul:v4-flash, simran_en_customer)
    S-->>API: WAV audio bytes
    API-->>UI: audio/wav + X-Priya-Emotion + X-Priya-Speaker
    UI->>U: Plays WAV and releases Blob via URL.revokeObjectURL
  end
```

### Verified Voice & Model Configuration

| Component | Model / Identifier | Source File | Notes |
| :--- | :--- | :--- | :--- |
| **Conversational LLM** | `sarvam-105b-conversations` | `apps/api/app/integrations/ai/sarvam_provider.py` | Grounded in active project bundle; `gemini-3.1-flash-lite` fallback |
| **Speech-to-Text (STT)** | `saaras:v4` (REST, `mode=codemix`) | `apps/api/app/integrations/voice/sarvam_adapter.py` | Supports `unknown` (`auto`), `en-IN`, `te-IN`, `hi-IN`, `ta-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `bn-IN`, `gu-IN`, `pa-IN`; audio limit 10 MB; no cloud fallback for audio |
| **Text-to-Speech (TTS)** | `bulbul:v4-flash` | `apps/api/app/integrations/voice/sarvam_adapter.py` | Primary speaker: `simran_en_customer`; classic `bulbul:v3` fallback candidates: `priya`, `ishita`, `neha` |
| **Emotion-Aware Speech Profiles** | `10` deterministic profiles (`NEUTRAL`, `WARM`, `HAPPY`, `EXCITED`, `EMPATHETIC`, `CALM`, `SERIOUS`, `REASSURING`, `CURIOUS`, `CONFIDENT`) | `apps/api/app/integrations/voice/emotion.py` | Maps conversational intent to Sarvam `pace`, `pitch`, `temperature`, and `loudness` (capped `<= 0.96` to avoid 0 dBFS clipping). Does **not** claim native Sarvam emotion labels, strips `[EMOTION:*]` tags before speaking, and never infers sensitive personal attributes. |
| **Consent & Privacy** | Per-session checkbox defaulting to `OFF` | `priya-panel.tsx`, `endpoints/stage3.py` | Backend enforces `HTTP 422` without explicit consent; revoking consent stops capture immediately; zero audio blobs saved to PostgreSQL or `localStorage`. |

---

## 7. Technical Architecture

### Verified Stack

| Layer | Technologies & Versions (verified from manifests) |
| :--- | :--- |
| **Frontend (`apps/web`)** | Next.js `^16.5.3` (App Router, `output: "standalone"`), React `^19.3.1`, TypeScript `^5.9.3`, Tailwind CSS `^4.3.5`, `shadcn/ui` (`radix-ui`), `lucide-react`, `motion`, `three` `0.188.0`, Zustand `^5.1.1`, TanStack Query `^5.109.0`, React Hook Form `^7.94.0`, Zod `^4.6.7`, `@xyflow/react` `^13.1.0`, TipTap `^3.35.3`, `@supabase/ssr` `^0.12.7`, `pnpm@12.31.0` |
| **Backend (`apps/api`)** | Python `3.13`, FastAPI `>=0.115,<1`, Uvicorn `>=0.34,<1`, Pydantic `>=2.10,<3`, `pydantic-settings`, SQLAlchemy `>=2.0.36,<3` (async), Alembic `>=1.14,<2`, `asyncpg` `>=0.30,<1`, `httpx`, `pyjwt[crypto]`, `pypdf`, `python-docx`, `python-multipart`, `reportlab`, `uv` |
| **Database & Storage** | Supabase PostgreSQL `17.12` (`ap-south-1` Mumbai), Supabase Auth (Google OAuth PKCE + Email/Password, `ES256`/`RS256` JWKS), PostgreSQL RLS (`precision_app` `NOBYPASSRLS`), private Supabase Storage bucket `precision-sources` |
| **AI & Voice** | Sarvam AI (`sarvam-105b`, `sarvam-105b-conversations`, `saaras:v4`, `bulbul:v4-flash`), Google Gemini fallback (`gemini-3.1-flash-lite`), optional local Tesseract `5.4.0` OCR (disabled in prod container) |
| **Hosting & Tooling** | Vercel (frontend), Railway (API container), Docker Compose (`infra/docker/docker-compose.prod.yml`), GitHub Actions (5-job pipeline), Gitleaks `v8.30.1`, Trivy `v0.77.0` |

### System Architecture Diagram

```mermaid
flowchart TB
  User["User / Browser<br/>(Desktop · Tablet · Mobile)"]
  Web["Next.js 16 Frontend<br/>apps/web · Vercel Edge<br/>Tailwind v4 · TanStack Query · React Flow · TipTap"]
  SupaAuth["Supabase Auth<br/>Google OAuth PKCE · Email/Password<br/>ES256 / RS256 JWKS"]
  API["FastAPI Modular Monolith<br/>apps/api · Railway Container<br/>85 Paths · 111 Ops · Security & CORS Middleware"]
  AuthGuard["JWT Verifier & AuthService<br/>supabase_jwt.py · Tenant Membership"]
  Services["Domain & Application Services<br/>precision · intelligence · visual_spec · export · retrieval"]
  Router["SarvamFirstProviderRouter<br/>12 Capabilities · Circuit Breaker · TTL Cache · Telemetry"]
  DB[("Supabase PostgreSQL 17.12<br/>32 App Tables + alembic_version<br/>112 RLS Policies · precision_app NOBYPASSRLS")]
  Storage[("Supabase Private Storage<br/>Bucket: precision-sources<br/>15 MB Cap · 7 MIME Types · Signed URLs")]
  Sarvam["Sarvam AI (Primary)<br/>sarvam-105b · conversations<br/>saaras:v4 STT · bulbul:v4-flash TTS"]
  Gemini["Google Gemini (Fallback)<br/>gemini-3.1-flash-lite<br/>Selective Text/JSON Fallback Only"]

  User -->|HTTPS| Web
  Web <-->|PKCE / Session Cookies| SupaAuth
  Web -->|Bearer JWT · HTTPS CORS| API
  API --> AuthGuard
  AuthGuard -.->|JWKS Fetch & Cache| SupaAuth
  AuthGuard --> Services
  Services -->|asyncpg · SET LOCAL user_id| DB
  Services -->|Service-Role Server Only| Storage
  Services --> Router
  Router -->|Priority 1| Sarvam
  Router -->|"Priority 2 (on failure / policy)"| Gemini
```

### Synchronous vs. Asynchronous Boundaries

- **Synchronous HTTP (Async I/O):** All REST routes run on FastAPI's asyncio event loop with `asyncpg` and `httpx.AsyncClient`. Document extraction (`pypdf`, `python-docx`) and export rendering (`reportlab`, `python-docx`) currently execute in-process inside the API modular monolith.
- **Background Workers:** `ARQ_ENABLED=false` by default; `apps/api/app/workers/` is deferred until measured workload requires Redis/ARQ isolation.

---

## 8. AI Intelligence and Model Orchestration

Precision uses a **capability-based, Sarvam-first provider router** (`apps/api/app/integrations/ai/provider_router.py` and `provider_capabilities.py`). It **never** calls both providers simultaneously for routine traffic, and it does **not** claim fine-tuning, custom model training, or local LLM inference.

| Capability (`AiCapability`) | Primary Provider & Model | Fallback Policy | Timeout | Retries | Max Token Budget |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `requirement_extraction` | `sarvam` / `sarvam-105b` | `gemini` (allowed) | 45s | 2 | 4,096 |
| `conflict_detection` | `sarvam` / `sarvam-105b` | `gemini` (allowed) | 45s | 2 | 3,072 |
| `clarification_gen` | `sarvam` / `sarvam-105b` | `gemini` (allowed) | 35s | 2 | 2,048 |
| `architect_proposal` | `sarvam` / `sarvam-105b` | `gemini` (allowed) | 45s | 2 | 4,096 |
| `decision_impact` | `sarvam` / `sarvam-105b` | `gemini` (allowed) | 35s | 2 | 2,048 |
| `brief_draft` | `sarvam` / `sarvam-105b` | `gemini` (allowed) | 50s | 2 | 6,144 |
| `priya_conversation` | `sarvam` / `sarvam-105b-conversations` | `gemini` (allowed) | 20s | 1 | 1,536 |
| `project_summary` | `sarvam` / `sarvam-105b-conversations` | `gemini` (allowed) | 25s | 1 | 1,536 |
| `stt_rest` | `sarvam` / `saaras:v4` | **None** (`allow_cloud_fallback=False`) | 30s | 1 | — |
| `stt_streaming` | `sarvam` / `saaras:v4` | **None** (roadmap WS) | 60s | 0 | — |
| `tts_emotion_aware` | `sarvam` / `bulbul:v4-flash` | **None** (`allow_cloud_fallback=False`) | 20s | 1 | — |
| `doc_vision_ocr` | `local_tesseract` / `tesseract-5.4.0` | `sarvam` `doc-ai-v1` (off by default; `allow_cloud_fallback=False`) | 60s | 1 | — |

### Resilience & Privacy Controls in the Router

- **Schema Quality Gate:** `_check_schema_quality()` rejects malformed JSON, missing required keys, invalid enums, or placeholder echoes (`"..."`, `"n/a"`, `"none"`), triggering fallback when permitted.
- **Circuit Breaker (`ProviderCircuitBreaker`):** Per-provider `CLOSED → OPEN → HALF_OPEN` state machine (defaults: `AI_CIRCUIT_FAILURE_THRESHOLD=3`, `AI_CIRCUIT_RESET_SECONDS=60`).
- **Bounded TTL Cache:** In-memory SHA-256 prompt-keyed cache (`AI_CACHE_TTL_SECONDS=300`) storing zero raw secrets or audio payloads.
- **Telemetry (`ProviderTelemetryStore`):** Bounded deque (`maxlen=500`) recording provider, model, operation, `request_id`, latency, token counts, and fallback reason — **never** prompts, PII, audio, or credentials. Surfaced via `GET /api/v1/integrations/usage`.
- **Confidential Document Guard:** `DOC_VISION_OCR` keeps `allow_cloud_fallback=False` so uploaded customer documents remain local unless cloud OCR (`SARVAM_VISION_ENABLED=true`) is explicitly enabled.

---

## 9. Backend Architecture

The FastAPI modular monolith (`apps/api/app/`) separates transport, domain invariants, business services, persistence, and external adapters:

```text
apps/api/app/
├── main.py                # App factory create_app(), lifespan, LIFO middleware, error handlers
├── api/
│   ├── router.py          # Mounts infra health + /api/v1 routers
│   └── v1/endpoints/      # auth, contracts, health, precision, stage3
├── core/                  # config, dependencies, errors, middleware, security, supabase_jwt
├── domain/                # enums (3 states, 9 brief sections, 24 visual types), auth_policy, invariants
├── schemas/               # Authoritative Pydantic v2 DTOs (auth, common, domain, precision, stage3)
├── services/              # auth, export, health, intelligence, precision, retrieval, visual_spec
├── repositories/          # Ports + SQLAlchemy async implementations (auth, precision, stage3)
├── db/
│   ├── base.py, session.py
│   ├── models/            # auth_identity.py (5 tables), precision_core.py (27 tables)
│   └── migrations/        # Alembic 0001 → 0006_priya_conversations
├── integrations/          # ai/, documents/, email/, storage/, voice/, ports.py
└── observability/         # Structured redacting JSON logger + request_id contextvar
```

### HTTP Request Lifecycle

```mermaid
flowchart LR
  Req["Incoming HTTPS Request"] --> CORS["CORSMiddleware<br/>(Outermost · strict HTTPS origins)"]
  CORS --> Ctx["RequestContextMiddleware<br/>X-Request-ID · Body Cap (413) · Timing Log"]
  Ctx --> Sec["SecurityHeadersMiddleware<br/>HSTS · DENY · nosniff · no-store"]
  Sec --> Route["FastAPI Router<br/>Pydantic v2 Validation"]
  Route --> Auth["get_current_user<br/>ES256/RS256 JWKS Verify"]
  Auth --> Svc["Service Layer<br/>Domain Invariants & Orchestration"]
  Svc --> Repo["SQLAlchemy Repo<br/>Async Session + RLS Context"]
  Repo --> PG[("PostgreSQL 17.12<br/>precision_app NOBYPASSRLS")]
  Route -.-> Err["Exception Handlers<br/>ErrorEnvelope JSON"]
```

---

## 10. Database Architecture

Precision runs on **PostgreSQL 17.12** managed via **Alembic** (`apps/api/app/db/migrations/versions/`).

### Verified Schema Snapshot (`Precision-dev` / `0006_priya_conversations`)

| Metric | Verified Value |
| :--- | :--- |
| **Application ORM tables** | **`32`** (`5` identity/auth + `27` core product tables) |
| **Total `public` tables** | **`33`** (`32` application tables + `alembic_version`) |
| **Tables with RLS enabled** | **`33 / 33`** |
| **Tables with `FORCE ROW LEVEL SECURITY`** | **`32 / 32`** (all application tables) |
| **RLS policies** | **`112`** |
| **Indexes / Foreign keys** | **`86` indexes / `109` foreign keys** |
| **Immutability triggers** | **`5` triggers** (`0002`: `source_requests` text + no-delete, `blueprint_versions`, `entity_versions`, `activity_events`) |
| **Runtime role** | `precision_app` (`rolcanlogin=true`, `rolsuper=false`, `rolbypassrls=false`, `rolcreatedb=false`, `rolcreaterole=false`; `alembic_version` access **denied**) |
| **Unauthenticated RLS check** | `0` rows returned from `workspaces`, `projects`, `requirements`, `briefs` without JWT context |

### Migration Chain

1. `0001_auth_identity_and_rls.py` — `user_profiles`, `user_preferences`, `workspaces`, `workspace_memberships`, `authentication_audit_events` + RLS.
2. `0002_precision_core_schema_and_rls.py` — Core discovery, requirements, evidence, architecture, visuals, decisions, blueprints, briefs, deliverables, exports, versions, activity + 5 immutability triggers + RLS.
3. `0003_precision_app_role_and_hardened_grants.py` — Least-privilege `precision_app` role and table-scoped grants.
4. `0004_rls_fn_sec_definer.py` — `SECURITY DEFINER` helper functions with pinned `search_path = public, auth` to eliminate RLS policy recursion.
5. `0005_stage3_tables_hardening.py` — `privacy_requests`, `source_file_extractions`, `project_comments` + RLS.
6. `0006_priya_conversations.py` — `assistant_conversations`, `assistant_messages` + RLS.

### Entity-Relationship Overview (Core Foreign-Key Relationships)

Split into two compact diagrams for reliable rendering on GitHub:

**1. Identity, Workspace & Project Root**

```mermaid
erDiagram
  USER_PROFILES ||--o| USER_PREFERENCES : configures
  USER_PROFILES ||--o{ WORKSPACE_MEMBERSHIPS : joins
  USER_PROFILES ||--o{ PRIVACY_REQUESTS : submits
  WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : has
  WORKSPACES ||--o{ WORKSPACE_INVITATIONS : invites
  WORKSPACES ||--o{ AUTHENTICATION_AUDIT_EVENTS : logs
  WORKSPACES ||--o{ PROJECTS : owns
  PROJECTS ||--o{ ASSISTANT_CONVERSATIONS : hosts
  ASSISTANT_CONVERSATIONS ||--o{ ASSISTANT_MESSAGES : stores
  PROJECTS ||--o{ PROJECT_COMMENTS : discusses
  PROJECTS ||--o{ ACTIVITY_EVENTS : records
```

**2. Discovery, Architecture, Blueprint & Delivery**

```mermaid
erDiagram
  PROJECTS ||--o{ SOURCE_REQUESTS : preserves
  PROJECTS ||--o{ SOURCE_FILES : attaches
  SOURCE_FILES ||--o{ SOURCE_FILE_EXTRACTIONS : extracts
  SOURCE_REQUESTS ||--o{ ANALYSIS_RUNS : runs
  PROJECTS ||--o{ REQUIREMENTS : tracks
  REQUIREMENTS ||--o{ EVIDENCE_SPANS : cites
  SOURCE_REQUESTS ||--o{ EVIDENCE_SPANS : grounds
  PROJECTS ||--o{ REQUIREMENT_GAPS : flags
  PROJECTS ||--o{ CLARIFICATION_QUESTIONS : asks
  PROJECTS ||--o{ ARCHITECTURE_NODES : defines
  ARCHITECTURE_NODES ||--o{ VISUAL_PREVIEW_SPECS : previews
  PROJECTS ||--o{ DECISIONS : records
  DECISIONS ||--o{ DELIVERABLES : approves
  PROJECTS ||--o{ BLUEPRINT_VERSIONS : snapshots
  PROJECTS ||--o{ BRIEFS : drafts
  BRIEFS ||--o{ BRIEF_SECTIONS : contains
  BRIEFS ||--o{ EXPORT_ARTIFACTS : exports
```

Additional linking and audit tables (`requirement_dependencies`, `architecture_edges`, `blueprint_links`, `entity_versions`) join these entities by foreign key under the same `workspace_id` RLS policies.

For full column definitions, CHECK constraints, and indexing notes, see [`docs/database/DATABASE_SCHEMA_REFERENCE.md`](docs/database/DATABASE_SCHEMA_REFERENCE.md) and [`docs/database/DATABASE_SECURITY.md`](docs/database/DATABASE_SECURITY.md).

---

## 11. Security Architecture

| Control | Implementation | Verification |
| :--- | :--- | :--- |
| **Single Identity Authority** | Supabase Auth (Google OAuth PKCE + Email/Password). Backend never issues competing auth tokens. | Live Google OAuth verified on prod |
| **JWT Hardening** | `supabase_jwt.py` verifies `RS256`/`ES256` against cached JWKS (`iss`, `aud=authenticated`, `exp`). `alg=none` and forged `HS256` rejected. | Live prod returned HTTP `401` on none/`alg=none`/forged `HS256` |
| **Database Tenant Isolation** | `33/33` RLS enabled, `32/32` `FORCE RLS`, `112` policies, `precision_app` (`NOBYPASSRLS`) runtime role, `alembic_version` denied. | Verified live + isolated PG17 CI (`Bob: 0 rows` vs `Alice: own rows`) |
| **Private Object Storage** | Supabase bucket `precision-sources` (private, `15 MB` cap, 7 MIME allowlist + magic-byte checks, path-traversal sanitized keys, short-lived signed URLs). | Anon list `[]` (`0` objects exposed); anon public GET `400`; signed URL roundtrip verified |
| **Server-Only Secrets** | `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `SARVAM_API_KEY`, `GEMINI_API_KEY`, and OAuth secret live strictly server-side or in Supabase Dashboard. | Zero tracked `.env` files; Gitleaks `v8.30.1` blocking CI; bundle scan clean |
| **Transport & Prod Config** | `config.py` rejects non-HTTPS `SITE_URL`/`CORS_ORIGINS`, wildcard `*` with credentials, and `DB_ECHO=true` in production. | Unit tests + container startup rejection (`exit 1`) |
| **HTTP Security Headers** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security`, `Cache-Control: no-store` on `/api/v1/*`. | Verified live on Railway & Vercel |
| **API Surface & Body Caps** | `/docs`, `/redoc`, and `/api/v1/openapi.json` return `404` in production; `MAX_REQUEST_BODY_BYTES=1 MiB` returns `413`. | Verified live on Railway |
| **Supply Chain & Containers** | Non-root Docker images (`uid 10001`), `Trivy v0.77.0` scan, `pnpm audit`, `pip-audit`, weekly Dependabot. | `0` known dep vulns; `0` Web CVEs / `0` API CRITICAL |
| **Voice & AI Privacy** | Per-session audio consent checkbox (`OFF` by default; `HTTP 422` without consent), zero browser audio persistence, redacted JSON logging, `privacy_requests` export/deletion workflow. | Verified live on `CampusConnect` |

> Never commit secrets, personal data, private connection strings, or raw client requests. Report security issues following [`SECURITY.md`](SECURITY.md).

---

## 12. API Documentation

Precision exposes **`85` OpenAPI paths (`111` HTTP operations)** defined authoritatively by FastAPI + Pydantic v2 and mirrored at [`packages/contracts/openapi/precision-api-v1.openapi.json`](packages/contracts/openapi/precision-api-v1.openapi.json).

**Full endpoint-by-endpoint catalogue:** [`docs/reference/API_REFERENCE.md`](docs/reference/API_REFERENCE.md)

### Grouped Endpoint Overview

| Domain | Ops | Key Endpoints | Auth |
| :--- | :---: | :--- | :--- |
| **Health & System Status** | 6 | `/health`, `/health/live`, `/health/ready`, `/api/v1/system/status` | Public |
| **Authentication & Profile** | 7 | `/api/v1/auth/{status,me,session,profile,permissions,logout}` | `status` public; 6 Bearer JWT |
| **Privacy & Data Rights** | 4 | `/api/v1/auth/privacy/{requests,exports,deletion-requests}` | Bearer JWT |
| **Workspaces & Invitations** | 10 | `/api/v1/workspaces`, `/{id}/{members,projects,invitations}` | Bearer JWT |
| **Projects** | 5 | `/api/v1/projects/{id}` (`GET`/`PATCH`/`DELETE`), `/bundle`, `/duplicate` | Bearer JWT |
| **Source Intake & Storage** | 9 | `/source-requests`, `/source-files/{upload,extract,extractions,signed-url}`, `/storage/download` | 8 Bearer JWT; `download` HMAC local only |
| **Requirements, Evidence & Gaps** | 11 | `/requirements`, `/{id}/evidence`, `/requirements/dependencies`, `/gaps` | Bearer JWT |
| **Clarifications & Decisions** | 7 | `/clarifications`, `/decisions` | Bearer JWT |
| **Architecture & Previews** | 10 | `/architecture`, `/architecture/edges`, `/previews`, `/api/v1/visual-specs/validate` | 9 Bearer JWT; `validate` Public |
| **Blueprints, Briefs & History** | 11 | `/blueprints`, `/{id}/restore`, `/briefs`, `/sections/{key}`, `/versions/compare` | Bearer JWT |
| **Deliverables, Exports & Comments** | 12 | `/deliverables`, `/exports`, `/exports/generate`, `/comments`, `/activity` | Bearer JWT |
| **AI Intelligence & Retrieval** | 8 | `/ai/{analyze-requirements,detect-conflicts,generate-clarifications,propose-architecture,analyze-decision-impact,generate-brief}`, `/analysis-runs`, `/retrieve` | Bearer JWT |
| **Priya Assistant & Voice** | 8 | `/assistant/conversations`, `/assistant/chat`, `/assistant/voice/{transcribe,synthesize}`, `/assistant/voice/config` | Bearer JWT |
| **Integrations & AI Telemetry** | 3 | `/api/v1/ai/status` (public non-secret), `/api/v1/integrations/{status,usage}` | 1 Public; 2 Bearer JWT |
| **Total** | **111** | **`85` unique OpenAPI paths** | **`101` JWT · `1` HMAC · `9` Public** |

### Quick Verification Examples

```bash
# Public health & readiness probes (no credentials required)
curl -s https://precision-api-production.up.railway.app/health/ready | jq

# Authenticated identity check (replace <SUPABASE_ACCESS_TOKEN> with a valid user JWT)
curl -s https://precision-api-production.up.railway.app/api/v1/auth/me \
  -H "Authorization: Bearer <SUPABASE_ACCESS_TOKEN>" | jq
```

All errors return the canonical [`error-envelope-v1`](packages/contracts/schemas/error-envelope-v1.schema.json) shape with `code`, `message`, `request_id`, and optional `details`.

---

## 13. Repository Structure

```text
Precision/
├── .github/                   # CI workflow (quality-gates.yml), Dependabot, PR template
├── .vscode/                   # Recommended editor extensions
├── apps/
│   ├── web/                   # Next.js 16 frontend (Sanjeeth)
│   │   ├── public/images/     # Static assets (incl. priya-portrait.jpg)
│   │   ├── src/
│   │   │   ├── app/           # App Router routes: /, (auth)/*, /auth/callback, /workspace/*, icon.svg
│   │   │   ├── components/    # Brand mark, layout shell, shared controls, shadcn/ui primitives
│   │   │   ├── features/      # auth/, intro/, landing/, workspace/ (29 files incl. Priya & Preview Studio)
│   │   │   ├── lib/           # API client/mapper/query, env schema, Supabase SSR helpers
│   │   │   └── styles/        # globals.css (Royal Plum & Antique Champagne semantic tokens)
│   │   ├── tests/             # Vitest unit/component tests & Playwright E2E + Axe specs
│   │   └── Dockerfile         # Multi-stage standalone runner (uid 10001, ~300 MB)
│   └── api/                   # FastAPI modular monolith (Ramaraju)
│       ├── app/               # api/, core/, domain/, schemas/, services/, repositories/, db/, integrations/, observability/
│       ├── scripts/           # run_ai_eval.py deterministic evaluation harness
│       ├── tests/             # Unit, contract, eval golden dataset, & PG17 RLS integration tests
│       ├── alembic.ini        # Alembic configuration
│       └── Dockerfile         # Production Uvicorn runner (uid 10001, ~420 MB)
├── packages/
│   └── contracts/             # Language-neutral OpenAPI spec, JSON Schemas (visual-spec-v1, error-envelope-v1), examples
├── infra/
│   ├── deployment/            # vercel.json, render.yaml, nginx/precision-gateway.conf
│   ├── docker/                # docker-compose.prod.yml
│   └── monitoring/            # alert-rules.yml (Prometheus templates)
├── scripts/                   # backup_postgres.ps1 (paired auth.users+public), check_markdown_links.py
├── tests/                     # Cross-app contract/e2e/evaluation/fixtures anchors
├── docs/                      # Architecture, API, DB, AI, product, security, delivery, production & reference docs
│   ├── assets/                # Optimized authentic live production captures for README
│   └── reference/             # API_REFERENCE.md, ENVIRONMENT_VARIABLES.md
├── AGENTS.md                  # Engineering invariants & AI assistant rules
├── CONTRIBUTING.md            # Branch ownership & PR workflow
├── LICENSE                    # MIT License
└── SECURITY.md                # Vulnerability reporting policy
```

---

## 14. Local Development Setup

### Prerequisites

- **Node.js** `>= 20.9.0` (CI uses Node `22`) with **Corepack** (`pnpm@12.31.0`)
- **Python** `3.13` (`>=3.13,<3.14`) with **[`uv`](https://docs.astral.sh/uv/)**
- **PostgreSQL 17** (local Docker container or a Supabase development project)
- **Git**

### Step 1 — Clone & Install Dependencies

```bash
git clone https://github.com/ChVramaraju/Precision.git
cd Precision

# Backend (frozen lockfile)
cd apps/api
uv sync --frozen

# Frontend (frozen lockfile)
cd ../web
corepack enable
corepack prepare pnpm@12.31.0 --activate
pnpm install --frozen-lockfile
```

### Step 2 — Configure Environment Files (Never Commit `.env*`)

```bash
# From repository root:
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Minimum values for full local stack:
- **`apps/api/.env`:** `DATABASE_URL` (`postgresql+asyncpg://...`), `MIGRATION_DATABASE_URL`, `AUTH_LIVE_ENABLED=true`, `SUPABASE_URL`, `GOOGLE_OAUTH_ENABLED=true` (if configured in Supabase), `OBJECT_STORAGE_PROVIDER=local` (or `supabase` + `SUPABASE_SERVICE_ROLE_KEY`), and optionally `SARVAM_ENABLED=true` + `SARVAM_API_KEY` and `GEMINI_ENABLED=true` + `GEMINI_API_KEY` + `GEMINI_MODEL`.
- **`apps/web/.env.local`:** `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

*(Tip: Leaving `DATABASE_URL` blank lets FastAPI start in liveness-only mode at `/health/live`, while `/health/ready` returns HTTP `503`.)*

### Step 3 — Run Database Migrations (Fresh Local PostgreSQL)

```bash
cd apps/api
uv run alembic upgrade head
```

For Supabase, configure Google OAuth in `Authentication → Providers → Google` and add `http://localhost:3000/auth/callback` to **Redirect URLs**.

### Step 4 — Start Backend & Frontend

```bash
# Terminal 1 — FastAPI backend (http://127.0.0.1:8000, dev Swagger at /docs)
cd apps/api
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Next.js frontend (http://localhost:3000)
cd apps/web
pnpm run dev
```

### Step 5 — Verify Local Health

- Frontend: `http://localhost:3000` (landing), `http://localhost:3000/login` (auth), `http://localhost:3000/workspace` (redirects to login when signed out)
- Backend liveness: `http://127.0.0.1:8000/health/live` → HTTP `200`
- Backend readiness: `http://127.0.0.1:8000/health/ready` → HTTP `200` when PostgreSQL is reachable
- OpenAPI docs (dev only): `http://127.0.0.1:8000/docs`

> **Development vs. Production:** Always keep `APP_ENV=development` and `EXPOSE_DOCS=true` locally. Never copy production `service_role` or database passwords into browser files or developer scripts.

---

## 15. Environment Variables

Only `NEXT_PUBLIC_*` variables are shipped to the browser; all database, JWT, Storage `service_role`, Sarvam, and Gemini credentials are **strictly server-side**.

**Complete reference (all 50+ verified variables):** [`docs/reference/ENVIRONMENT_VARIABLES.md`](docs/reference/ENVIRONMENT_VARIABLES.md)

| Scope | Template File | Critical Variables |
| :--- | :--- | :--- |
| **Frontend (Public)** | [`apps/web/.env.example`](apps/web/.env.example) | `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| **Backend (Server-only)** | [`apps/api/.env.example`](apps/api/.env.example) | `APP_ENV`, `SITE_URL`, `CORS_ORIGINS`, `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `AUTH_LIVE_ENABLED`, `GOOGLE_OAUTH_ENABLED`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OBJECT_STORAGE_PROVIDER`, `SUPABASE_STORAGE_BUCKET`, `SARVAM_ENABLED`, `SARVAM_API_KEY`, `GEMINI_ENABLED`, `GEMINI_API_KEY`, `GEMINI_MODEL` |
| **Shared Template** | [`.env.example`](.env.example) | Reference overview across local tooling |

---

## 16. Deployment Guide

### Current Live Production Topology

| Component | Platform | URL / Identifier | Notes |
| :--- | :--- | :--- | :--- |
| **Frontend** | Vercel | `https://precision-five-lilac.vercel.app` | Next.js 16 build; `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` configured as **`Config`** (not write-only `Secret`) |
| **Backend API** | Railway | `https://precision-api-production.up.railway.app` | Docker container (`apps/api/Dockerfile`); Healthcheck Path set to **`/health/ready`**; `EXPOSE_DOCS=false` |
| **Database, Auth & Storage** | Supabase (`ap-south-1` Mumbai) | **`Precision-dev` (`naqkcmraefhpnbkubual`)** | PG `17.12`, `33` tables, `112` RLS policies, runtime role `precision_app` (`NOBYPASSRLS`) via **Session pooler port `5432`** (`ssl=require`), private bucket `precision-sources` |

> **Important infrastructure disclosure:** **`Precision-dev` (`naqkcmraefhpnbkubual`) is currently reused as the active database** backing both development and the deployed application (all schema migrations, data, Storage objects, and Google OAuth reside there). **Dedicated production database isolation (`precision-prod` with Supabase Pro PITR and a separate OAuth client) is a planned future milestone before onboarding paying customers.** Do not point deployments to the uninitialized empty `precision-prod` project.

### Post-Deployment Validation Checklist

1. `GET /health/live` → `200`, `GET /health/ready` → `200` (`PostgreSQL SELECT 1 succeeded`, `postgresql+asyncpg`).
2. `GET /api/v1/auth/status` → `persistence_mode: "database_backed"`, `supabase_configured: true`.
3. `GET /api/v1/system/status` → `database`, `authentication`, `ai_analysis`, `voice_assistant`, `object_storage` all `active`.
4. `/docs`, `/redoc`, `/openapi.json` → `404`; unauthenticated `/api/v1/auth/me` & `/api/v1/workspaces` → `401`.
5. Supabase Auth URL Configuration includes `https://precision-five-lilac.vercel.app/auth/callback` (while preserving `http://localhost:3000/auth/callback` for local development).
6. CORS `Access-Control-Allow-Origin` reflects only `https://precision-five-lilac.vercel.app` (evil origins rejected on preflight with HTTP `400`).

See [`docs/production/DEPLOYMENT_GUIDE.md`](docs/production/DEPLOYMENT_GUIDE.md), [`docs/production/DATABASE_BACKUP_AND_RECOVERY.md`](docs/production/DATABASE_BACKUP_AND_RECOVERY.md), and [`docs/production/ROLLBACK_AND_RECOVERY.md`](docs/production/ROLLBACK_AND_RECOVERY.md).

---

## 17. Testing and Quality Assurance

All automated checks are codified in [`.github/workflows/quality-gates.yml`](.github/workflows/quality-gates.yml) (**5 jobs**: `repository-hygiene` → `backend` + `frontend` → `docker` → `final-quality-gate`).

### Verified Commands

```bash
# Repository hygiene (links + secret checks)
python3 scripts/check_markdown_links.py

# Backend (from apps/api/)
uv run ruff format --check .
uv run ruff check .
uv run mypy app
uv run pytest -q                                  # Unit, contract, & PG17 RLS tests (needs TEST_DATABASE_URL)
uv run python scripts/run_ai_eval.py              # Deterministic AI evaluation harness

# Frontend (from apps/web/)
pnpm run format:check
pnpm run lint
pnpm run typecheck
pnpm run test                                     # Vitest unit & component suite
pnpm run build                                    # Production build (27 routes)
pnpm exec playwright test tests/e2e/foundation.spec.ts tests/e2e/auth.spec.ts   # Desktop + mobile + Axe WCAG 2.1 AA

# Containers (from repository root)
docker compose -f infra/docker/docker-compose.prod.yml config --quiet
docker build -t precision-api:local -f apps/api/Dockerfile apps/api
docker build -t precision-web:local -f apps/web/Dockerfile apps/web
```

### Latest Verified Release Baseline (`main @ 5f3df31` / CI Run)

| Suite | Result |
| :--- | :--- |
| **GitHub Actions CI** | `5 / 5` jobs passing (incl. Gitleaks `v8.30.1` & Trivy `v0.77.0`) |
| **Backend Pytest (incl. PG17 `NOBYPASSRLS` RLS)** | `76 passed, 0 skipped` |
| **Ruff + MyPy Strict** | Clean (`114` files formatted; `79` source files strict-clean) |
| **Deterministic AI Evaluation** | `state_accuracy: 1.0`, `evidence_exact_match_rate: 1.0`, `missing_zero_fabrication_rate: 1.0`, `hallucinations_downgraded: 1` |
| **Frontend Vitest** | `7/7` test files, `38/38` tests passed |
| **Playwright E2E + Axe WCAG 2.1 AA** | `6/6` passed (desktop + mobile, light & dark themes, reduced motion) |
| **Dependency Audits** | `pip-audit`: `0` known vulns · `pnpm audit --prod`: `0` known vulns |
| **Paired DR Restore Drill** | `auth.users` + `public` restored cleanly on blank PG17 (`6,441.6 ms`, zero `--disable-triggers`) |

*(See [`docs/production/FINAL_RELEASE_VERIFICATION.md`](docs/production/FINAL_RELEASE_VERIFICATION.md) for full logs and commands.)*

---

## 18. Troubleshooting

| Symptom | Likely Cause | Diagnostic & Safe Fix |
| :--- | :--- | :--- |
| `/workspace` redirects to `/login?error=auth_not_configured` | `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` empty at build time (e.g., stored as Vercel `Secret` instead of `Config`) | Recreate both as `Config` in Vercel (or populate `apps/web/.env.local`) and rebuild. |
| `/health/ready` returns HTTP `503` | `DATABASE_URL` missing, wrong host/port, or DB unreachable | Confirm `postgresql+asyncpg://...` uses Supabase Session pooler **port `5432`** (not `6543`, as prepared statements are active) with `?ssl=require`. |
| `permission denied for table alembic_version` | Expected for `precision_app` runtime role | Run `alembic upgrade head` using `MIGRATION_DATABASE_URL` (schema owner), never `DATABASE_URL`. |
| `0` rows returned from DB queries | Missing RLS transaction-local user context or caller lacks workspace membership | Always route requests through authenticated FastAPI services so `app.current_user_id` is set per transaction. |
| Google OAuth redirects to `localhost` or `redirect_uri_mismatch` | Missing callback URL in Supabase or GCP OAuth client | Verify `<SUPABASE_URL>/auth/v1/callback` in GCP and `<APP_ORIGIN>/auth/callback` in Supabase URL Configuration. |
| `HTTP 401` on protected endpoints | Missing, expired, or non-`RS256`/`ES256` Bearer token | Refresh Supabase session; confirm `SUPABASE_URL` matches the frontend project ref. |
| CORS error from browser | Frontend origin missing from `CORS_ORIGINS` (or HTTP used in production) | Add exact HTTPS origin (no trailing slash/path) to Railway `CORS_ORIGINS`. |
| `HTTP 422` on Priya voice endpoints | Explicit audio consent flag not passed (`false`) | Check the per-session consent checkbox in the Priya panel before calling STT/TTS. |
| `HTTP 501` / `503` on AI routes | Missing `SARVAM_API_KEY` or `GEMINI_ENABLED=true` without `GEMINI_MODEL` | Set `SARVAM_ENABLED=true` + key (or enable Gemini with both key and explicit model ID); inspect `GET /api/v1/integrations/status`. |
| Scanned PDF returns empty extraction (`NEEDS_REVIEW`) | Production container omits Tesseract OCR | Native PDF/DOCX/TXT/MD works automatically; use local Tesseract (`OCR_ENABLED=true`) or provide text-selectable documents. |
| `HTTP 400` on `GET /api/v1/storage/download` | Local HMAC endpoint called while `OBJECT_STORAGE_PROVIDER=supabase` | Use `GET /api/v1/projects/{project_id}/source-files/{file_id}/signed-url` when running Supabase Storage. |
| `alembic` fails with HTTPS validation error in prod | `SITE_URL` or `CORS_ORIGINS` uses `http://` when `APP_ENV=production` | Switch both to `https://` origins. |

---

## 19. Known Limitations and Roadmap

Transparency matters as much as functionality. Current status across non-core and operational areas:

| Area | Status | Actual State |
| :--- | :---: | :--- |
| **Core discovery, auth, PG17 RLS, Storage, Priya LLM/TTS, PDF/DOCX/MD/JSON exports** | **Implemented & Live** | Verified end-to-end on `https://precision-five-lilac.vercel.app` |
| **Scanned PDF / Image OCR** | **Partially Implemented** | Native text extraction (`pypdf`, `python-docx`, TXT/MD) works in production. Local Tesseract `5.4.0` works on dev machines; **disabled in the production Docker container**. Scanned PDFs honestly flag `NEEDS_REVIEW`. |
| **Sarvam Document AI (Cloud Vision)** | **Partially Implemented (Off)** | Adapter implemented; `SARVAM_VISION_ENABLED=false` by default to keep client documents private. |
| **Custom SMTP / Automated Emails** | **Blocked / Not Configured** | `SmtpEmailAdapter` exists; zero SMTP credentials configured in prod (Supabase built-in limit: `2 emails/hr`). Clarifications use an honest manual **"Mark Sent"** flow. |
| **Google OAuth Publication Status** | **Testing Mode** | Consent screen runs in `Testing` mode pending public `/privacy` & `/terms` routes. |
| **Backups & Prod DB Isolation** | **Partially Implemented** | Logical paired backups verified locally (`auth.users` + `public` SHA-256). Supabase Free has no automated PITR, Storage objects require separate replication, and `Precision-dev` is shared until dedicated prod isolation. |
| **Physical Mic Acoustics & Barge-In** | **Pending Hardware Test** | REST STT/TTS verified live via API; full hands-free room echo/barge-in verification awaits human hardware check. |
| **Minor Live UI Polish** | **Open (Low)** | Sidebar selector showed `Phase 2 Live Test` twice while `/workspace/projects` shows 2 cards; Overview summary cards display `0` reqs/questions despite populated bundle; 5 form fields lack `id`/`name`. |
| **Semantic `pgvector`, Redis/ARQ Workers, Streaming WS STT, `n8n` Webhooks** | **Planned** | Gated off by feature flags; lexical tenant-safe retrieval is active today. |

---

## 20. Contribution Guidelines

Precision enforces workstream ownership and PR-based integration ([`CONTRIBUTING.md`](CONTRIBUTING.md), [`docs/engineering/GIT_WORKFLOW.md`](docs/engineering/GIT_WORKFLOW.md)):

| Owner | Branch | Owned Boundary ([ADR-008](docs/architecture/ADR-008-CANONICAL-FOLDER-BOUNDARIES.md)) |
| :--- | :--- | :--- |
| **Venkata Rama Raju Chekuri** *(Team Lead)* | `ramaraju/backend` | `apps/api/` (except `app/db/`, `app/integrations/{ai,documents}/`), `packages/contracts/`, `infra/`, `tests/`, `scripts/` |
| **Boda Sanjay Kumar** | `sanjay/ai-ml` | `apps/api/app/integrations/{ai,documents}/` and evaluation assets |
| **Sanjeeth Malve** | `sanjeeth/frontend` | `apps/web/` |
| **Nikhil Yadav Daddala** | `nikhil/db` | `apps/api/app/db/{models,migrations}/` |

- Branch from `develop`, commit using Conventional Commits (`feat(scope): ...`, `docs(scope): ...`), run local quality gates, and open PRs targeting **`develop`** — never push directly to `main`.
- Never force-push shared branches or bypass branch protection.
- Update docs, OpenAPI snapshots, and tests when contracts or behavior change.
- Never commit `.env` files, API keys, passwords, or real user data.

---

## 21. Project Status and Future Direction

Precision's core end-to-end platform is **live, deployed, and verified** across Vercel, Railway, and Supabase PostgreSQL 17.12 with Sarvam-first AI and Priya voice intelligence.

Near-term engineering priorities (no unverified deadlines claimed):
- **Production Isolation & Reliability:** Separate production Supabase Pro database with automated PITR, scheduled encrypted off-host dumps (`auth.users` + `public` + Storage replication), and external APM/alerting.
- **Public Launch Readiness:** `/privacy` & `/terms` routes, verified Google OAuth publication, custom SMTP/Resend domain with SPF/DKIM/DMARC, and distributed multi-replica rate limiting.
- **Document & Retrieval Intelligence:** Containerized Tesseract OCR option, opt-in Cloud Vision with tenant consent, and `pgvector` semantic retrieval once corpus scale warrants it.
- **Conversational Voice:** Streaming WebSocket STT (`saaras:v4`), `AudioWorkletNode` capture, and verified acoustic barge-in testing.
- **UI Polish:** Resolve sidebar duplicate label, project summary card aggregates, and form `id`/`name` accessibility metadata.

---

## 22. Acknowledgements, Links, and License

### Built With

[Next.js](https://nextjs.org/) · [React](https://react.dev/) · [Tailwind CSS](https://tailwindcss.com/) · [shadcn/ui](https://ui.shadcn.com/) · [React Flow](https://reactflow.dev/) · [TipTap](https://tiptap.dev/) · [FastAPI](https://fastapi.tiangolo.com/) · [SQLAlchemy](https://www.sqlalchemy.org/) · [Alembic](https://alembic.sqlalchemy.org/) · [Supabase](https://supabase.com/) · [Sarvam AI](https://www.sarvam.ai/) · [Google Gemini](https://ai.google.dev/) · [Vercel](https://vercel.com/) · [Railway](https://railway.app/) · [Playwright](https://playwright.dev/) · [axe-core](https://www.deque.com/axe/) · [ReportLab](https://www.reportlab.com/) · [python-docx](https://python-docx.readthedocs.io/)

### Academic Inspiration

- Montgomery, L., Fucci, D., Bouraffa, A., Scholz, L., & Maalej, W. (2022). *Empirical research on requirements quality: a systematic mapping study.* Requirements Engineering, Springer.

### Key Links

- **Live Application:** [https://precision-five-lilac.vercel.app](https://precision-five-lilac.vercel.app)
- **API Readiness:** [https://precision-api-production.up.railway.app/health/ready](https://precision-api-production.up.railway.app/health/ready)
- **Source Code:** [https://github.com/ChVramaraju/Precision](https://github.com/ChVramaraju/Precision)
- **API Reference:** [docs/reference/API_REFERENCE.md](docs/reference/API_REFERENCE.md)
- **Environment Reference:** [docs/reference/ENVIRONMENT_VARIABLES.md](docs/reference/ENVIRONMENT_VARIABLES.md)

### License

Released under the **[MIT License](LICENSE)** — Copyright (c) 2026 CH VENKATA RAMA RAJU.
