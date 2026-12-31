# Git Workflow and Branch Governance

## Branches
- `main`: final release only.
- `develop`: integration target.
- `ramaraju/backend`: backend/system architecture.
- `sanjeeth/frontend`: frontend.
- `sanjay/ai-ml`: AI/ML and OCR.
- `nikhil/db`: database.

## Contribution flow
1. Pull latest assigned branch.
2. Implement focused changes.
3. Run tests and checks.
4. Commit with a descriptive message.
5. Push only to the assigned branch.
6. Open PR targeting `develop`.
7. Request review from affected workstream owners.
8. Integrate only after checks and review pass.

## Shared-contract changes
API schemas, database models and shared UI contracts require coordination among affected owners.

## develop
Only reviewed integration changes land here. Run end-to-end checks and maintain a working integrated state.

## main
- No direct pushes.
- No workstream PRs target main.
- After full completion, open one final `develop` → `main` PR.
- Merge only after explicit team lead approval and successful release checklist.

## Protection settings
Enable branch protection/rulesets for main (and develop where available): PR required, required status checks when CI exists, restrict force pushes/deletions, require conversation resolution. Verify settings in GitHub.
