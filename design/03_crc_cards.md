# 03 CRC Cards - Graph-Based Experimenters' Notebook

These are the Class-Responsibility-Collaborator cards for the 11 classes in `04_class_diagram.puml`.
We gave each class one role stereotype from lecture L8 (Wirfs-Brock & McKean, *Object Design*):

- **Information holder**: knows and provides information
- **Structurer**: organizes and manages groups of objects
- **Controller**: makes decisions and directs others
- **Coordinator**: passes requests on and hands out the work
- **Service provider**: does work for others
- **Interfacer**: connects the system to the outside (HTTP, files, database)

| Role | Classes |
|---|---|
| Coordinator | ExperimentService, ProjectService |
| Controller | StateMachine |
| Service provider | GraphSearchEngine, ParameterDiff |
| Structurer | GraphStore, ExperimentGraph |
| Interfacer | NodeStorageRepository, Workspace, ErrorHandler |
| Information holder | ExperimentNode |

---

## ExperimentService

**Stereotype:** coordinator

| Responsibilities | Collaborators |
|---|---|
| Take each experiment request (list, get, create, edit, change status, branch, grid search, link, delete, search, export, import) | GraphStore |
| Check that the experiment belongs to the shared workspace | ProjectService |
| Load the project graph, ask the domain objects to do the work, then save the result | GraphSearchEngine |
| Reject a grid search with no values or more than 100 runs | ExperimentGraph |
| Build export files (CSV, JSON or Markdown) for one branch or the whole tree | ExperimentNode |

---

## ProjectService

**Stereotype:** coordinator

| Responsibilities | Collaborators |
|---|---|
| List, create, edit and delete projects | GraphStore |
| Give each project a unique folder name (slug) |  |
| Store and remove the cover image (5 MB at most) |  |
| Summarize each project (number of runs per status, best metric) |  |

---

## GraphStore

**Stereotype:** structurer

| Responsibilities | Collaborators |
|---|---|
| Load the experiments and edges of a project from the database and rebuild its graph | NodeStorageRepository |
| Insert and update experiments and their parent links | ExperimentGraph |
| Reserve the next experiment code number | ExperimentNode |
| Keep the Markdown and JSON file copy of each project in step | ParameterDiff |

---

## StateMachine

**Stereotype:** controller

| Responsibilities | Collaborators |
|---|---|
| Know the allowed status transitions; Completed is final | (none) |
| Decide whether a move from one status to another is allowed |  |
| List the moves allowed from a status |  |

---

## GraphSearchEngine

**Stereotype:** service provider

| Responsibilities | Collaborators |
|---|---|
| Find experiments whose title, notes, attachments or tables contain a keyword (case-insensitive) | ExperimentNode |
| Apply filters: status, person in charge, date range, metric condition, parameter condition |  |
| Sort the hits (newest, oldest, metric) and give a snippet around the keyword |  |

---

## ParameterDiff

**Stereotype:** service provider

| Responsibilities | Collaborators |
|---|---|
| Label each parameter of a branch as inherited, changed or new compared with its parent | (none) |

---

## NodeStorageRepository

**Stereotype:** interfacer

| Responsibilities | Collaborators |
|---|---|
| Write each experiment as a Markdown file (YAML front matter) and a JSON file | ExperimentNode |
| Read those files back into experiments | ExperimentGraph |
| Delete the files of one experiment or of a whole project |  |
| Refuse unsafe folder or file names |  |

---

## ExperimentGraph

**Stereotype:** structurer

| Responsibilities | Collaborators |
|---|---|
| Hold all experiments of a project and the parent-child links between them | ExperimentNode |
| Find an experiment by id; return its descendants, ancestors and the roots |  |
| Link a child under another parent and reject a link that forms a cycle |  |
| Remove an experiment and detach its children |  |

---

## ExperimentNode

**Stereotype:** information holder

| Responsibilities | Collaborators |
|---|---|
| Know its id, code, title, status, dates, person in charge, seed, version, algorithm, notes, progress and parameters | StateMachine |
| Hold its results: metrics (with interim flag), tables and text attachments |  |
| Change its status only through the StateMachine; complete with no metrics gives Abandoned |  |
| Branch a Planned child that copies its parameters, seed, version and algorithm |  |
| Validate edits (title required, progress 0 to 100, metric values are numbers); completedAt is locked |  |

---

## Workspace

**Stereotype:** interfacer

| Responsibilities | Collaborators |
|---|---|
| Put every request in the one shared workspace (there is no login) | (none) |
| Give the workspace id to the services |  |

---

## ErrorHandler

**Stereotype:** interfacer

| Responsibilities | Collaborators |
|---|---|
| Turn domain, input and database errors into one JSON error reply | (none) |
| Reply "not found" for unknown routes |  |

---

## Use case coverage

| Use case | Cards involved |
|---|---|
| UC-00 Create or open project | ProjectService, GraphStore |
| UC-01 Create experiment | ExperimentService, ExperimentGraph, ExperimentNode, GraphStore |
| UC-02 Branch experiment (grid search, link to another parent) | ExperimentService, ExperimentNode, ExperimentGraph, ParameterDiff |
| UC-03 Change experiment status | ExperimentService, ExperimentNode, StateMachine |
| UC-04 Edit experiment and record results | ExperimentService, ExperimentNode |
| UC-05 Search experiments | ExperimentService, GraphSearchEngine |
| UC-06 Export branch or tree (and import) | ExperimentService, ExperimentGraph, NodeStorageRepository |
| UC-07 View experiment graph | ExperimentService, GraphStore, ExperimentGraph |
| UC-08 Delete experiment | ExperimentService, ExperimentGraph, GraphStore |
| UC-09 Compare experiments | ExperimentService (loads the experiments; the side-by-side view is built in the user interface) |
