# Development Setup

This is the planned local setup. Lock exact versions in package manifests and tool version files when the frontend/backend owners initialize their workspaces.

## Prerequisites
- Git
- Node.js version compatible with the selected Next.js release
- pnpm
- Python 3.13
- PostgreSQL/Supabase development project
- Docker Desktop (if local services are used)

## Clone and branch
```bash
git clone https://github.com/ChVramaraju/Precision.git
cd Precision
git checkout develop
```

For individual work, check out only your assigned branch.

## Environment
1. Copy `.env.example` to local environment files appropriate to each app.
2. Fill local credentials; never commit them.
3. Use dummy/test data for development.
4. Do not put server secrets in NEXT_PUBLIC variables.

The actual startup commands will be added after package manifests are scaffolded. Do not assume scripts exist before they are committed.
