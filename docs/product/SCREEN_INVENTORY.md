# Screen Inventory and Interaction Contract

This is the target screen inventory. Routes are proposals until frontend implementation locks routing.

| Area | Screen | Main content | Key actions |
|---|---|---|---|
| Entry | Landing | Value proposition, example, CTA | Start project, view demo |
| Workspace | Projects | Project list, status, recent activity | Create, open, archive |
| Intake | New project | Name, pasted request, limits and privacy note | Analyze |
| Analysis | Processing | Job progress and recoverable state | Retry, cancel where safe |
| Intelligence | Requirement workspace | Original text, evidence highlights, Confirmed/Unclear/Missing | Filter, inspect, edit classification |
| Gaps | Questions & gaps | Vague terms, missing decisions, priority | Edit, copy, resolve |
| Brief | Brief editor | Summary, scope, deliverables, constraints, roles, open questions | Edit, save, copy/export |
| Architect | Architecture studio | Proposed roles, portals, pages, modules, features and journeys | Generate, accept, edit, reject |
| Graph | Blueprint map | Nodes, edges, provenance and status | Select, inspect, rearrange |
| Preview | Visual Preview Studio | JSON-rendered wireframe and alternatives | Edit, compare, save |
| Review | Feedback & decisions | Comments, affected entities, approval history | Comment, accept, reject |
| History | Version history | Snapshots, actor, time, reason, changed entities | Compare, restore as new version |
| Export | Handoff | Output format, version and artifact status | Generate, download/copy |

## Global states
Every data screen must define loading, empty, partial, success, validation-error, permission-denied, provider-failure and offline/retry behavior where relevant.

## Accessibility
Keyboard navigation, visible focus, semantic headings, labelled controls, accessible dialogs, contrast, reduced-motion support and screen-reader announcements for asynchronous status are required.

## Navigation principles
Keep the primary workflow obvious: create → analyze → review → clarify → brief → architect → preview → approve → export. Do not force users through optional extensions to finish the core workflow.

## Responsive behavior
Design for desktop-first dense review workflows while preserving usable tablet and mobile layouts. Evidence and output panels may stack on narrow screens. Never hide critical state labels or approval provenance on mobile.

## Route decision
The frontend owner records final route names, layouts and navigation in the frontend architecture document before implementation. Update this inventory when routes change.
