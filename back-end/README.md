# Experiment Notebook — back-end

Express 5 + TypeScript + Prisma 5 (MySQL) API for the graph-based experimenters' notebook.
The contract lives in `../SPEC.md`.

## Setup

Requires Node 24 and a local MySQL 8 server (`mysql.server start` or `brew services start mysql`).

```bash
cd back-end
npm install
cp .env.example .env        # then set DATABASE_URL (database: experiment_notebook)
npx prisma migrate dev      # creates the database/tables and generates the Prisma client
npm run db:seed             # wipes and re-inserts the seed data + Markdown mirror (re-runnable)
npm run dev                 # http://localhost:5050/api (CORS: http://localhost:5180)
```

No login: every request uses the shared workspace (`WORKSPACE_EMAIL`, see `SPEC.md`).

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | nodemon + `tsx src/server.ts`, reloads on changes in `src/` |
| `npm start` | run the server once with tsx |
| `npm test` | Playwright Test: domain tests (offline, no browser or MySQL needed) |
| `npm run build` | type-check (`tsc --noEmit`) |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:seed` | wipe + seed (DB and `storage/`) |
| `npm run db:reset` | drop, re-migrate and re-seed |

## Layout

```
src/domain/      pure TS: ExperimentNode, ExperimentGraph, GraphSearchEngine,
                 NodeStorageRepository (Markdown mirror), state machine, ParameterDiff, errors
src/services/    Prisma + domain + mirror (GraphStore, ProjectService, ExperimentService: projects, experiments, export/import)
src/routes/      Express routers + zod request schemas
src/middleware/  Workspace (shared workspace, no login), ErrorHandler -> { error: { code, message } }
src/lib/         Prisma client, HTTP errors
prisma/          schema, migrations, seed
storage/projects/<slug>/<code>.md   human-readable mirror (git-ignored)
```

MySQL is the source of truth; after every mutation the project's Markdown folder is rewritten.
