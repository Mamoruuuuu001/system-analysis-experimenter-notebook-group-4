# 02 Use Cases: Graph-Based Experimenters' Notebook

System: Experiment Notebook web app. There are no accounts and no login. The whole team uses one shared workspace and sees the same projects.

Stakeholders in the use cases below:
- **Researcher**: runs and records the experiments (primary actor in all use cases).
- **Research lead**: wants each run, its parameters and its lineage recorded so the team can compare and reproduce results.
- **Assigned researcher**: the person who owns an experiment.

| No. | Title |
|-----|-------|
| UC-00 | Create or open project |
| UC-01 | Create experiment |
| UC-02 | Branch experiment |
| UC-03 | Change experiment status |
| UC-04 | Edit experiment and record results |
| UC-05 | Search experiments |
| UC-06 | Export branch or tree |
| UC-07 | View experiment graph |
| UC-08 | Delete experiment |
| UC-09 | Compare experiments |

---

## UC-00

**Use case number:** UC-00
**Use case title:** Create or open project
**Primary actor:** Researcher
**Stakeholder:** Researcher (keeps each research project apart); Research lead (each project's runs stay in their own folder).
**Precondition:** The researcher has opened the notebook.

**Main success scenario:**
1. On the Projects page, the researcher chooses to create a new project.
2. The researcher types a name and, if they want, a description, due date, colour and cover image.
3. The system checks that the name is filled in and that the cover is an image of 5 MB or less.
4. The system creates the project with no experiments and its own storage folder.
5. The system opens the project and shows its overview.

**Exception:**
- 1a. The researcher opens an existing project instead: the system loads its experiments and shows the overview.
- 1b. The researcher edits or deletes an existing project: the system saves the changes. For a delete, it first warns that all the project's experiments and files will go, then deletes the project.
- 3a. The name is empty: the system says the name is required and creates nothing.
- 3b. The cover isn't an image or is bigger than 5 MB: the system rejects the file.

---

## UC-01

**Use case number:** UC-01
**Use case title:** Create experiment
**Primary actor:** Researcher
**Stakeholder:** Researcher (plans a new run); Assigned researcher (knows which planned runs are theirs); Research lead (seed and version recorded so runs can be reproduced).
**Precondition:** A project is open (UC-00).

**Main success scenario:**
1. The researcher types the experiment title.
2. The researcher can also fill in the person in charge, random seed, software version, algorithm, plan notes and parameters.
3. The system checks the input.
4. The system creates the experiment with the next code (for example exp-011), status Planned and the creation time.
5. The system saves the experiment in the project folder.
6. The system shows the new experiment as a node in the graph.

**Exception:**
- 3a. The title is empty: the system won't let the researcher save.
- 3b. The random seed isn't a whole number: the system rejects it and saves nothing.

---

## UC-02

**Use case number:** UC-02
**Use case title:** Branch experiment
**Primary actor:** Researcher
**Stakeholder:** Researcher (tries a new parameter or version without retyping everything); Research lead (sees which run came from which).
**Precondition:** A project is open and the parent experiment exists. The parent can have any status, Completed included.

**Main success scenario:**
1. The researcher picks an experiment and chooses to branch it.
2. The system shows a form filled with the parent's person in charge, seed, version, algorithm and parameters.
3. The researcher types a title for the new branch.
4. The researcher changes some inherited parameters, adds new ones, or both.
5. The system creates the child experiment with status Planned and a copy of the parent's parameters plus the changes. The child gets no results.
6. The system links the child under the parent and saves it.
7. The system shows the new node under its parent in the graph.

**Exception:**
- 1a. The researcher chooses grid search instead: they enter a list of values for one or more parameters and the number of seeds (1, 3 or 5), and the system creates one Planned branch for each combination and seed.
- 1a1. The grid has no values or would create too many runs: the system shows the reason and creates nothing.
- 1b. Someone deleted the parent experiment in the meantime: the system shows "Experiment not found".
- 1c. The researcher chooses to link an existing experiment under another parent instead: the system adds the link and saves both experiments.
- 1c1. The link would form a cycle: the system shows the reason and adds no link.
- 3a. The title is empty: the system won't let the researcher save.

---

## UC-03

**Use case number:** UC-03
**Use case title:** Change experiment status
**Primary actor:** Researcher
**Stakeholder:** Researcher (tracks which runs are active, paused or done); Research lead (a run that ends with no results counts as Abandoned).
**Precondition:** A project is open and the experiment exists.

**Main success scenario (complete an experiment):**
1. The researcher opens an experiment that is In Progress.
2. The researcher chooses to complete it.
3. The system checks that the experiment has at least one metric.
4. The system changes the status to Completed and records the completion time.
5. The system saves the experiment and shows the node in the Completed colour.

Other status changes use the same steps with these rules:
- Start: Planned to In Progress. The system records the execution time the first time the researcher starts it.
- Pause: In Progress to Paused.
- Resume: Paused to In Progress.
- Abandon: Planned, In Progress or Paused to Abandoned.
- Restart: Abandoned to In Progress.
- Completed is final. The researcher can't move it to another status.

**Exception:**
- 1a. Someone deleted the experiment in the meantime: the system shows "Experiment not found".
- 2a. The current status doesn't allow the requested change: the system doesn't offer it and keeps the status as it is.
- 3a. The experiment has no metrics: the system sets the status to Abandoned instead of Completed and tells the researcher "Marked as Abandoned: no results were recorded, so this run cannot be Completed".

---

## UC-04

**Use case number:** UC-04
**Use case title:** Edit experiment and record results
**Primary actor:** Researcher
**Stakeholder:** Researcher (adds results and fixes mistakes at any time); Research lead (can fix past records).
**Precondition:** A project is open and the experiment exists. It can have any status, Completed included.

**Main success scenario:**
1. The researcher opens an experiment from the graph.
2. The system shows all its details and results.
3. The researcher records results: metric values (accuracy, F1, AUC, loss or a custom metric), a free table, or a text attachment.
4. The researcher can also edit the metadata, parameters, notes or run progress.
5. The researcher saves.
6. The system checks the changes, saves the experiment and shows the updated details.

**Exception:**
- 4a. The experiment is Completed: the researcher can't edit the completion time.
- 6a. The researcher cleared the title: the system shows "title must not be empty" and keeps the old values.
- 6b. A metric value isn't a number: the system rejects it and saves nothing.

---

## UC-05

**Use case number:** UC-05
**Use case title:** Search experiments
**Primary actor:** Researcher
**Stakeholder:** Researcher (finds old runs fast); Research lead (checks past results with combined filters).
**Precondition:** A project is open.

**Main success scenario:**
1. The researcher types a keyword.
2. The researcher can add filters: status, person in charge, date range, a metric condition (for example accuracy >= 0.80) or a parameter condition (for example lr <= 0.01).
3. The system looks for the keyword in titles, notes, text attachments and tables, ignoring upper and lower case, and applies the filters.
4. The system lists the matching experiments with a short snippet around the keyword.

**Exception:**
- 3a. Nothing matches: the system says it found no experiments.

---

## UC-06

**Use case number:** UC-06
**Use case title:** Export branch or tree
**Primary actor:** Researcher
**Stakeholder:** Researcher (shares or archives results); Research lead (gets results per branch or for the whole tree).
**Precondition:** A project is open.

**Main success scenario:**
1. The researcher picks an experiment and chooses to download its branch.
2. The system collects that experiment and all its descendants.
3. The system builds the file (CSV, JSON or Markdown).
4. The researcher downloads the file.

**Exception:**
- 1a. The researcher chooses to export the whole tree: they pick CSV, JSON or Markdown, the system collects every experiment in the project, and the flow goes on at step 3.
- 1b. The researcher chooses to import .md files: the system reads each file, adds the experiments to the project and shows how many it imported. If one file is invalid, it names that file and imports nothing.
- 4a. The download fails: the system shows "Download failed".

---

## UC-07

**Use case number:** UC-07
**Use case title:** View experiment graph
**Primary actor:** Researcher
**Stakeholder:** Researcher (sees how runs connect at a glance); Research lead (sees title, date and status on each node).
**Precondition:** A project is open.

**Main success scenario:**
1. The system shows the experiment tree with each node's code, title, status colour and a chosen metric.
2. The researcher zooms in or out.
3. The researcher clicks a node.
4. The system highlights its path and shows a summary with a link to the full details (UC-04 takes over if the researcher edits).

**Exception:**
- 1a. The researcher switches to the graph view or the table view: the system shows the same experiments as a force-directed graph or as a sortable table.
- 1b. The project has no experiments: the system shows "No experiments yet" and a button to create one (UC-01).

---

## UC-08

**Use case number:** UC-08
**Use case title:** Delete experiment
**Primary actor:** Researcher
**Stakeholder:** Researcher (removes wrong or unwanted entries); Research lead (keeps the record free of wrong entries).
**Precondition:** A project is open and the experiment exists.

**Main success scenario:**
1. The researcher picks an experiment and chooses to delete it.
2. The system asks for confirmation and warns that the researcher can't undo the delete.
3. The researcher confirms.
4. The system removes the experiment, its links and its files.
5. The system redraws the graph and keeps the children of the deleted experiment.

**Exception:**
- 3a. The researcher cancels: the system changes nothing.
- 4a. Someone already deleted the experiment: the system shows "Experiment not found".

---

## UC-09

**Use case number:** UC-09
**Use case title:** Compare experiments
**Primary actor:** Researcher
**Stakeholder:** Researcher (sees which setting changed the result); Research lead (sees results side by side).
**Precondition:** A project is open and has at least two experiments.

**Main success scenario:**
1. The researcher opens the Compare page.
2. The researcher picks 2 to 4 experiments.
3. The system shows their parameters and results side by side, and marks the values that differ and the best value of each metric.
4. The system shows charts that compare their metrics.

**Exception:**
- 2a. The researcher picks fewer than two experiments: the system shows "Select at least two experiments".
- 3a. The researcher chooses to show only the differences: the system hides the rows that match.
