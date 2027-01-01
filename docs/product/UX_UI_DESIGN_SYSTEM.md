# Precision UX and UI Design System

## Brand direction
Premium, calm and trustworthy. Royal Plum is the primary brand anchor, Champagne Gold is a restrained accent, with magenta used sparingly for emphasis. Provide light and dark themes using semantic tokens rather than hard-coded colors.

## UX principles
- Make the next action obvious.
- Separate source facts, unresolved items and AI proposals visually and semantically.
- Keep original request and evidence one interaction away.
- Prefer progressive disclosure over overwhelming dashboards.
- Use plain language; explain why an item is unclear or missing.
- Make every AI action reviewable and reversible where safe.

## Semantic status system
Confirmed, Unclear, Missing, Proposed, Accepted, Edited, Rejected, Pending, Processing, Failed and Needs review must have distinct labels and accessible non-color cues. Never rely on color alone.

## Core components
Project shell; project card; intake editor; analysis progress; evidence-highlight viewer; requirement row/card; state filter; gap card; question list; brief editor; checklist; architecture node/edge; proposal review controls; JSON wireframe canvas; feedback thread; decision timeline; version diff; export panel; notification/toast; empty/loading/error states.

## Visual rules
Consistent typography hierarchy, spacing scale, border/radius scale, restrained shadows, readable line lengths and predictable panel alignment. Motion should communicate state change, not delay task completion. Support reduced motion.

## Content design
Use explicit wording: “Confirmed by request”, “Unclear in request”, “Not specified”, “AI proposal — awaiting approval”. Avoid statements that imply the AI has spoken to or received approval from a client.

## Theme and token implementation
Define semantic tokens for background, surface, elevated surface, text, muted text, border, primary, accent, danger, warning, success and focus. Document contrast checks and component examples alongside implementation.
