# AGENTS.md
## Graph-Based Experimenters' Notebook

These instructions guide AI coding agents and contributors working on the Experiment Notebook. The approved design documents are the authority for requirements and intended behaviour. The supplied front-end and back-end project structure may be used as an implementation reference, but existing code must not silently redefine the design or be treated as proof that a requirement has been approved.

## 1. Project purpose

Build a web-based notebook for empirical researchers. Researchers create experiment records, branch them into alternative runs, track their status, record results, search past experiments, view experiment lineage, compare runs, and export or import records.

The system records and organizes experiments. It does **not** execute experiments or run research algorithms.

The primary actor is the Researcher. The approved design describes one shared workspace and no login or role-based access flow. The `assignee` / person-in-charge field is experiment metadata, not a system account.

## 2. Source of truth: the seven design documents

Treat these files as the authoritative project contract:

1. `design/01_problem_brief.md` — scope, requirements, domain invariants, persistence rules, acceptance and success criteria.
2. `design/02_use_cases.md` — UC-00 to UC-09, including main and exception flows.
3. `design/03_crc_cards.md` — class responsibilities, collaborators, stereotypes, and use-case coverage.
4. `design/04_class_diagram.puml` — designed classes, operations, relationships, and domain responsibilities.
5. `design/05_state_diagram.puml` — experiment lifecycle and state-entry behaviour.
6. `design/06_sequence_diagrams.puml` — intended interactions between the researcher, UI, services, domain objects, and persistence.
7. `design/07_test_plan.md` — the ten planned test cases and expected outcomes.

When making a change, trace it to the relevant use case, invariant, CRC responsibility, UML operation, and test case. If implementation work reveals a real design gap, update the relevant design document(s) deliberately before changing behaviour. Do not add new business rules or domain classes just because they seem convenient.

### How to use the existing codebase

The provided `experiment-notebook_new` archive contains a TypeScript front end and back end. It can help preserve the current folder layout, naming style, UI composition, and integration approach. It is an implementation reference only.

- Keep existing code and working UI where it can implement the approved design.
- Prefer adapting existing modules over creating parallel versions of the same feature.
- Do not copy an implementation detail into the design contract if it conflicts with `design/01`–`design/07`.
- If code and design disagree, follow the design for requirements and behaviour, then identify the smallest code change needed to bring the implementation into alignment.
- Do not claim a feature is complete merely because a page, component, route, or service exists.

## 3. Technology and project layout

The design brief specifies a TypeScript web application. Keep the supplied project structure and toolchain unless the design is formally changed.

### Back end

The supplied back end is under `back-end/` and uses TypeScript, Express, Prisma, and MySQL. Its existing structure includes:

- `back-end/src/domain/` — domain types, errors, graph/node behaviour, state rules, search, parameter differences, and Markdown/JSON repository support.
- `back-end/src/services/` — experiment coordination, project coordination, and graph persistence orchestration.
- `back-end/src/routes/` — HTTP endpoints and request schemas.
- `back-end/src/middleware/` and `back-end/src/lib/` — request context, error handling, configuration, and Prisma client support.
- `back-end/prisma/` — Prisma schema, migrations, and seed scripts.
- `back-end/tests/` — automated tests.

### Front end

The supplied front end is under `front-end/` and uses React, TypeScript, and Vite. Existing areas include:

- `front-end/src/pages/` — project, experiment, graph, search, grid-search, comparison, settings, and documentation pages.
- `front-end/src/features/` — graph, inspector, experiment table, comparison charts, and overview visualizations.
- `front-end/src/components/` — shared dialogs, controls, and reusable components.
- `front-end/src/layouts/` — application shells and navigation.
- `front-end/src/hooks/`, `store/`, and `lib/` — data hooks, UI state, API access, shared types, status helpers, and utilities.

Use the existing `package.json` scripts and dependencies. Avoid unnecessary framework changes, duplicate pages, duplicate service layers, and new dependencies.

### Architectural boundary

Keep business rules in the domain layer and application coordination in services. Express routes should handle HTTP concerns and delegate to services. React components should present data and collect user input through the API; they must not access Prisma or experiment files directly.

The UI may provide immediate validation feedback, but all important rules must also be enforced by the back end.

## 4. Designed domain classes and responsibilities

Keep the domain model aligned with `design/03_crc_cards.md` and `design/04_class_diagram.puml`.

| Designed class | Main responsibility |
|---|---|
| `ExperimentService` | Coordinate experiment list/get/create/edit/status/branch/grid/link/delete/search/export/import operations. |
| `ProjectService` | Coordinate project list/create/edit/delete, project slugs, cover files, and project summaries. |
| `StateMachine` | Define valid status transitions and list allowed moves. |
| `GraphSearchEngine` | Search experiment content, apply filters, sort results, and produce snippets. |
| `ParameterDiff` | Mark branch parameters as inherited, changed, or new relative to the parent. |
| `GraphStore` | Load and rebuild a project graph; insert/update/delete records and links; reserve experiment codes; keep file mirrors synchronized. |
| `ExperimentGraph` | Hold experiment nodes and parent-child edges; find nodes, roots, ancestors and descendants; link nodes safely; remove nodes while detaching children. |
| `ExperimentNode` | Hold experiment data; validate edits; enforce status changes; create child branches. |
| `NodeStorageRepository` | Read/write Markdown and JSON experiment files and safely delete experiment or project files. |
| `Workspace` | Provide the shared workspace identifier. |
| `ErrorHandler` | Convert domain, input, and database errors into consistent JSON error responses and handle unknown routes. |

Do not add unmodeled domain classes or shift responsibilities into route handlers, React components, or a catch-all manager. Small technical helpers and UI components are fine when they do not introduce new domain concepts or bypass the designed responsibilities.

The existing repository may place a designed class in a particular source folder or use slightly different internal method names. Preserve the class identity and responsibility from the UML; if a public operation or class needs to change, update the design first.

## 5. Core domain rules

### Projects and workspace

- A researcher can create, open, edit, and delete projects.
- A project has a required name and may have a description, due date, colour, and cover image.
- A cover image must be a supported image and must not exceed 5 MB.
- Experiments belong to a project; project records must remain separate.
- Use one shared workspace. Do not introduce login, registration, roles, permissions, or user ownership flows unless the approved design is formally revised.

### Experiment creation and editing

- An experiment title is required.
- Assign the next project-specific experiment code (for example, `exp-001`).
- A newly created experiment starts in `PLANNED`.
- A seed, when supplied, must be a whole number.
- Progress, when supplied, must be between 0 and 100.
- Metric values must be numeric.
- An experiment can hold parameters, numerical metrics, tables, text attachments, and notes.
- Completed experiments can still be edited, including their parameters and results. Their completion time is locked.
- Do not add image or chart attachments to experiment records.

### Status lifecycle

Use exactly the five states and transitions in `design/05_state_diagram.puml`:

| Current status | Allowed next status |
|---|---|
| `PLANNED` | `IN_PROGRESS`, `ABANDONED` |
| `IN_PROGRESS` | `PAUSED`, `COMPLETED`, `ABANDONED` |
| `PAUSED` | `IN_PROGRESS`, `ABANDONED` |
| `ABANDONED` | `IN_PROGRESS` |
| `COMPLETED` | None |

Rules:

- All status changes must pass through `ExperimentNode` and `StateMachine`; never set status directly in a route or UI event handler.
- `COMPLETED` is final.
- An experiment cannot become `COMPLETED` without at least one recorded metric. If completion is requested without metrics, change the status to `ABANDONED` and explain: “Marked as Abandoned: no results were recorded, so this run cannot be Completed”.
- On the first transition to `IN_PROGRESS`, set `executedAt`. Resuming or restarting must not overwrite the first execution time.
- On transition to `COMPLETED`, set `completedAt`, set progress to 100, and set `interim` to false.
- Do not allow `completedAt` to be edited after completion.
- The UI should offer only moves returned by the state machine, while the domain layer remains responsible for enforcing them.

### Branching and graph integrity

- Branch an existing experiment into a new `PLANNED` child.
- The child copies the parent's parameters, seed, version, and algorithm at the time of branching.
- Parameter overrides and new parameters apply to the child.
- Do not copy the parent's results, tables, or attachments to the child.
- Later changes to the parent must not silently alter the child.
- Grid search accepts at least one parameter with at least one value and 1, 3, or 5 seeds. It must not generate more than 100 experiments.
- Reject an invalid grid as a whole and create no partial set of child experiments.
- Parent-child links must form a directed acyclic graph. Reject self-links and any link that would create a cycle.
- Deleting an experiment removes that experiment and its links/files but keeps its children, detached from the deleted parent.

### Search

- Keyword search is case-insensitive and covers titles, notes, text attachments, and tables.
- Support filters for status, person in charge, date range, metric condition, and parameter condition.
- Support the sort choices described by the use case/design, and return a short snippet around a keyword when applicable.
- If there are no matches, show a clear no-results message.

### Graph and views

- Provide the experiment tree, force-directed graph, and sortable table views.
- All views must represent the same project experiments and relationships.
- The tree should show experiment code, title, status colour, and a chosen metric.
- Support zooming and selecting a node. Selecting a node should highlight its path and show a summary with a link to full details.
- An empty project should show “No experiments yet” and a clear action to create an experiment.

### Comparison

- Allow comparison of 2 to 4 experiments.
- Show parameters and results side by side.
- Mark differing values and the best value for each metric.
- Show metric comparison charts.
- “Only differences” hides matching rows.
- If fewer than two experiments are selected, show “Select at least two experiments”.

### Export and import

- Export one selected experiment and its descendants, or the entire project tree.
- Supported export formats are CSV, JSON, and Markdown.
- Import `.md` experiment files.
- If any file in a batch is invalid, identify the file and import nothing from that batch.
- If a download fails, show a clear failure message.

## 6. Persistence and data integrity

Follow the persistence rules in `design/01_problem_brief.md` and the repository responsibilities in the CRC/class diagram.

- Use MySQL through Prisma for structured database persistence.
- Keep each experiment as a readable Markdown file with YAML front matter and a JSON file mirror under its project folder.
- Keep the database record, parent-child edges, Markdown file, and JSON file consistent after successful changes.
- Validation failures must not leave partial database changes, links, or files.
- Deleting an experiment removes its database record, links, and its own mirror files while preserving and detaching its children.
- Deleting a project removes its experiments and project files.
- Loading a project must rebuild the graph and its edges.
- Use `GraphStore` and `NodeStorageRepository` for persistence coordination. Do not let UI code access files or the database directly.
- Use safe project slugs and safe file-name checks; do not allow path traversal through project or experiment names.
- Treat database and file-mirror consistency as a required behaviour, not a best-effort side effect.

## 7. Implementation practices

- Follow the public operations and relationships in `design/04_class_diagram.puml`.
- Follow the interaction order in `design/06_sequence_diagrams.puml`; keep services as coordinators and domain objects responsible for domain rules.
- Use typed errors for invalid data, invalid transitions, missing experiments, cycle-forming links, and persistence failures. Convert them into consistent API responses through `ErrorHandler`.
- Validate request data at the API boundary and enforce domain invariants again in the domain layer.
- Use database transactions where appropriate for multi-record changes. Coordinate file mirror updates so a failed operation does not report success or leave silent divergence.
- Keep API response and front-end types consistent. Update shared types, API functions, hooks, and UI consumers together when a contract changes.
- Keep loading, empty, success, and error states clear in the UI.
- Avoid unrelated refactors and scope expansion.

## 8. Testing

Use `design/07_test_plan.md` as the planned acceptance checklist. It contains ten cases, TC-01 through TC-10, covering UC-00 through UC-09.

The implementation should verify at least:

- TC-01 project creation/opening and invalid project name/cover.
- TC-02 experiment creation and invalid title/seed.
- TC-03 branching, inherited values, grid validation and size limit, missing parent, and cycle prevention.
- TC-04 lifecycle transitions, execution/completion timestamps, completion without metrics, and final status.
- TC-05 editing and recording metrics, tables, text attachments, and invalid values, including edits after completion.
- TC-06 keyword search and combined filters.
- TC-07 branch/tree export and Markdown import, including all-or-nothing invalid import.
- TC-08 tree, graph, and table views, zoom, node selection, and empty-project state.
- TC-09 deletion confirmation, child preservation, and cancellation.
- TC-10 comparison of 2–4 experiments, differences, best metric values, charts, and only-differences mode.

Include meaningful negative tests for the state machine and graph cycle guard. At least one test must fail if a key guard is temporarily removed. Tests must assert observable outcomes rather than merely checking that a method was called. Keep tests isolated and use disposable test data; never test against real research records. Do not mark a planned or unexecuted test as passed.

Also verify consistency after creation, editing, branching, deletion, and project reload, and perform manual UI checks for the main researcher workflow and whether lineage/status are understandable.

## 9. Commands and environment

Use the scripts defined in the checked-in `back-end/package.json` and `front-end/package.json`. Typical commands in the supplied project are:

```bash
# Back end
cd back-end
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
npm test
npm run build

# Front end
cd front-end
npm install
npm run dev
npm run build
```

Configure the environment using `back-end/.env.example` and the project's documented setup. MySQL must be available for database-backed development. Run the back-end tests with the project's test runner.

Do not run destructive database commands such as reset or forced reseeding against a shared or production database. Confirm the environment and obtain explicit approval before destructive operations.

## 10. Scope boundaries

Do not add these features unless the approved design documents are formally changed:

- Running experiments or integrating with experiment execution environments.
- Login, registration, account management, roles, or permission workflows.
- Notifications or scheduled reminders.
- Automatic experiment expiry, timeout, or auto-lock behaviour.
- Undo or restore after deletion.
- Image or chart attachments to experiment records.
- Extra lifecycle states or transitions.
- Extra export formats or comparison limits.
- New domain classes or business workflows not represented in the approved design.

When code and design differ, preserve the design as the requirement baseline and adapt the implementation with the smallest justified change. If the design itself needs to change, make that change explicit in `design/` rather than silently redefining the project in code.
