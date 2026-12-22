# System Analysis Final Project
## Graph-Based Experimenters' Notebook Application

**Instructor:** Prof. Loke Kar Seng  
**Group:** 4

### Group Members

| Student ID | Name |
|---|---|
| D11515802 | I Made Surya Kumara |
| M11421820 | Jeffry Sandrio |
| M11501806 | Agnes Sandrine Tjiptowiyono |
| M11509805 | Calvin Andrew Widjaja |
| M11515801 | Nickholas |

## About

A web notebook for empirical researchers. Each experiment is a node in a directed acyclic graph: a baseline run branches into parameter variations, and every node goes through the statuses `PLANNED`, `IN_PROGRESS`, `PAUSED`, `COMPLETED` and `ABANDONED`. Researchers record results, search past runs, compare them, view the lineage as a tree or graph, and export a branch or the whole tree. There is no login: everyone works in one shared workspace.

The design in `design/` is the source of truth; `AGENTS.md` is the contract for AI coding agents and contributors.

## Repository layout

| Folder | Contents |
|---|---|
| `design/` | `01_problem_brief.md` to `07_test_plan.md`: requirements, use cases, CRC cards, UML diagrams and the test plan |
| `back-end/` | TypeScript, Express, Prisma and MySQL. `src/domain/` holds the domain classes and rules; `src/services/` coordinates them; `src/routes/` is the HTTP API |
| `back-end/tests/` | Domain tests (Playwright Test, offline: no browser, server or database) |
| `front-end/` | React, Vite and Tailwind user interface |
| `tests/` | End-to-end tests for TC-01 to TC-10 through the browser (Playwright) |

## Milestones

| Tag | Content |
|---|---|
| `m0-initial-setup` | Repository set up |
| `m1-problem-brief-use-case-crc` | Problem brief, use cases, CRC cards |
| `m2-design-freeze` | Class, state and sequence diagrams, test plan, `AGENTS.md` |
| `m3-domain-verified` | Domain layer and its tests |
| `m4-final-submission` | Services, API, user interface and end-to-end tests |

## Requirements

- Node.js 22 or newer
- MySQL 8 or newer, running locally

## Run the application

1. Back end:

   ```bash
   cd back-end
   npm install
   cp .env.example .env
   ```

   In `.env`, set `DATABASE_URL` to a local database, for example
   `mysql://root@127.0.0.1:3306/experiment_notebook_group4`. Then:

   ```bash
   npx prisma migrate dev
   npm run db:seed
   npm run dev
   ```

   The API runs on http://localhost:5050/api. `npm run db:seed` **wipes** the database and inserts one sample project, "Cat and Dog Classification"; restart the back end after seeding.

2. Front end, in a second terminal:

   ```bash
   cd front-end
   npm install
   npm run dev
   ```

   Open http://localhost:5180.

Each experiment is also written as `<code>.json` and a readable `<code>.md` under `back-end/storage/projects/<project-slug>/`.

## Tests

**Domain tests** (state machine, branching, cycle guard, search, file round-trip). They need no browser, server or database:

```bash
cd back-end
npm test
```

**End-to-end tests** for TC-01 to TC-10. They start their own back end (port 5151) and front end (port 5181) against a separate database: the name in `back-end/.env` with `_test` added, rebuilt before every run. They refuse to run against a database that is not local or whose name does not end in `_test`. MySQL must be running.

```bash
cd tests
npm install
npx playwright install chromium
npx playwright test
```

Add `--headed` to watch the browser, and run `npx playwright show-report` for the HTML report.

### Mutation guard check

Each guard has tests that fail when the guard is removed. For example, comment out this line in `back-end/src/domain/ExperimentGraph.ts`:

```ts
if (this.wouldCreateCycle(parentId, childId)) throw new CycleDetectedError(parentId, childId);
```

`npm test` in `back-end/` then reports two failing TC-03 tests (direct and indirect cycle). Removing the transition guard in `ExperimentNode.ts` (`throw new IllegalTransitionError`) fails the TC-04 transition tests. Restore the line afterwards.
