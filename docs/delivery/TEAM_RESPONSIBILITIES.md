# Team Responsibilities

## Workstream ownership

| Owner | Workstream | Branch |
|---|---|---|
| Venkata Rama Raju Chekuri | Team lead, backend, architecture, API and integration | ramaraju/backend |
| Boda Sanjay Kumar | AI/ML, NLP, OCR and model evaluation | sanjay/ai-ml |
| Sanjeeth Malve | Frontend, UI/UX and wireframes | sanjeeth/frontend |
| Nikhil Yadav Daddala | Database, PostgreSQL, schema and persistence | nikhil/db |

## Collaboration
Each owner maintains their workstream branch and opens pull requests into develop. Cross-workstream changes require coordination with the affected owner. Shared contracts must be reviewed before parallel implementation.

## Integration
Use develop for integration and verification. Resolve conflicts through reviewed commits, not force pushes. Do not merge directly into main. The final develop-to-main pull request is created only after complete verification and merged only with the team lead's explicit approval.
