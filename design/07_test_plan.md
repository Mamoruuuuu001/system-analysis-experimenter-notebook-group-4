# 07 — Test Plan
## Graph-Based Experimenters' Notebook

**Project option:** Final Project Option B  
**System:** Experiment Notebook  

## 1. Purpose

This plan covers the ten use cases in `02_use_cases.md`. Each test case corresponds to one use case and includes its main success scenario and the most important exception described there.

The project is at the requirements and design stage. All test cases are **planned** and should be carried out when the related features are implemented.

## 2. Test approach

- Use **Playwright** for automated tests of domain rules and application behavior in the planned TypeScript project.
- Use manual browser checks for interactions that are best judged through the interface, such as graph navigation and comparison views.
- Use test data that can be reset between cases. Do not use real research records.
- Include negative checks for the restrictions in each use case. In particular, a test for an invalid status change or a cycle-forming graph link should fail if that restriction is removed.
- Mark a test as passed only after it has actually been executed.

## 3. Test cases

| ID | Use case | Test scenario | Expected result | Suggested test level |
|---|---|---|---|---|
| TC-01 | UC-00 Create or open project | Create a project with a name and optional details, then open it. Also try a blank name and an invalid or over-5-MB cover image. | A valid project is created with no experiments, its own folder and an overview. An existing project opens with its experiments. Invalid input is rejected and nothing is created or changed. | Service/API + UI |
| TC-02 | UC-01 Create experiment | Create an experiment with its title and optional metadata, notes and parameters. Also try an empty title or a seed that is not a whole number. | A valid experiment is saved with the next code, creation time and `PLANNED` status, and appears in the graph. Invalid input is rejected without saving. | Domain/service + UI |
| TC-03 | UC-02 Branch experiment | Create a branch with changed or added parameters. Also try grid search, a cycle-forming link, and a branch request whose parent no longer exists. | A child is `PLANNED`, inherits the parent's parameters, seed, version and algorithm, applies overrides, has no copied results and is linked to its parent. A valid grid creates the requested branches; invalid grids and cycle-forming links create nothing, and a missing parent is reported. | Domain/service + UI |
| TC-04 | UC-03 Change experiment status | Exercise start, pause, resume, abandon, restart and completion. Also attempt an invalid transition and complete an experiment with no numerical metric. | Allowed transitions succeed and invalid transitions are rejected. The first execution time is retained after resume. Completion with a metric records completion time and sets progress to 100; completion without a metric changes the status to `ABANDONED` and explains why. `COMPLETED` is final. | Domain + UI |
| TC-05 | UC-04 Edit experiment and record results | Edit experiment details and add metrics, a table and a text attachment, including after completion. Also submit an empty title or a nonnumeric metric. | Valid changes are saved. Completed experiments remain editable, but their completion time cannot be changed. Invalid values are rejected and the previous saved values remain. | Domain/service + UI |
| TC-06 | UC-05 Search experiments | Search for keywords in titles, notes, text attachments and tables, and combine status, person, date, metric and parameter filters. | Search is case-insensitive, returns matching experiments with snippets, and applies combined filters. If nothing matches, the system displays the no-results message. | Domain/service + UI |
| TC-07 | UC-06 Export branch or tree | Export a selected branch or the whole tree as CSV, JSON or Markdown. Import valid Markdown files, then try an import containing an invalid file. | The export contains the selected branch or the whole project in the chosen format. A valid import adds the experiments and reports the count. If any file is invalid, the system identifies it and imports nothing. | Service/API + UI |
| TC-08 | UC-07 View experiment graph | View a project with experiments, zoom, select a node and switch between tree, graph and table views. Also open a project with no experiments. | Nodes show code, title, status colour and the chosen metric. Zoom and node selection work; the selected path and experiment summary are shown. Other views show the same experiments. An empty project shows “No experiments yet” and an action to create one. | Manual UI |
| TC-09 | UC-08 Delete experiment | Delete an experiment that has children, then repeat and cancel the confirmation. | On confirmation, the experiment, its links and files are removed while its children remain. On cancellation, nothing changes. | Service/API + UI |
| TC-10 | UC-09 Compare experiments | Compare two to four experiments, enable “only differences”, and try selecting fewer than two. | Parameters and results appear side by side, differing values and best metric values are marked, and metric charts are shown. “Only differences” hides matching rows. Selecting fewer than two prompts the researcher to select at least two. | Manual UI |

## 4. Use-case coverage

| Use case | Test case |
|---|---|
| UC-00 Create or open project | TC-01 |
| UC-01 Create experiment | TC-02 |
| UC-02 Branch experiment | TC-03 |
| UC-03 Change experiment status | TC-04 |
| UC-04 Edit experiment and record results | TC-05 |
| UC-05 Search experiments | TC-06 |
| UC-06 Export branch or tree | TC-07 |
| UC-07 View experiment graph | TC-08 |
| UC-08 Delete experiment | TC-09 |
| UC-09 Compare experiments | TC-10 |

## 5. Completion criteria

The test plan is complete when all ten use cases have been tested, their success scenarios pass, and the exceptions listed in the test cases behave as expected. Any test that has not yet been run must remain marked as pending.