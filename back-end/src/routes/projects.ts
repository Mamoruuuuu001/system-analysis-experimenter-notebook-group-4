import { Router } from "express";
import multer from "multer";
import type { CompareOp } from "../domain";
import { badRequest } from "../lib/httpErrors";
import { Workspace, workspace } from "../middleware/workspace";
import { experimentService as experiments } from "../services/experimentService";
import { projectService as projects } from "../services/projectService";
import { exportQuery, experimentCreateBody, projectCreateBody, projectPatchBody, searchQuery } from "./schemas";

export const projectsRouter = Router();
projectsRouter.use(workspace.middleware);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 200 },
});

projectsRouter.get("/", async (req, res) => {
  res.json({ projects: await projects.listProjects(Workspace.uid(req)) });
});

projectsRouter.post("/", async (req, res) => {
  const body = projectCreateBody.parse(req.body);
  res.status(201).json({ project: await projects.createProject(Workspace.uid(req), body) });
});

projectsRouter.get("/:projectId", async (req, res) => {
  res.json({ project: await projects.getProjectSummary(Workspace.uid(req), req.params.projectId) });
});

projectsRouter.patch("/:projectId", async (req, res) => {
  const body = projectPatchBody.parse(req.body);
  res.json({ project: await projects.updateProject(Workspace.uid(req), req.params.projectId, body) });
});

const coverUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

projectsRouter.post("/:projectId/cover", coverUpload.single("cover"), async (req, res) => {
  if (!req.file) throw badRequest("Upload an image in the `cover` field", "NO_FILES");
  res.json({ project: await projects.setCover(Workspace.uid(req), req.params.projectId, req.file.buffer) });
});

projectsRouter.delete("/:projectId/cover", async (req, res) => {
  res.json({ project: await projects.removeCover(Workspace.uid(req), req.params.projectId) });
});

projectsRouter.delete("/:projectId", async (req, res) => {
  await projects.deleteProject(Workspace.uid(req), req.params.projectId);
  res.status(204).end();
});

projectsRouter.get("/:projectId/experiments", async (req, res) => {
  res.json({ experiments: await experiments.listExperiments(Workspace.uid(req), req.params.projectId) });
});

projectsRouter.post("/:projectId/experiments", async (req, res) => {
  const body = experimentCreateBody.parse(req.body);
  res.status(201).json({ experiment: await experiments.createExperiment(Workspace.uid(req), req.params.projectId, body) });
});

projectsRouter.get("/:projectId/search", async (req, res) => {
  const q = searchQuery.parse(req.query);
  const results = await experiments.searchExperiments(Workspace.uid(req), req.params.projectId, {
    ...q,
    mop: q.mop as CompareOp | undefined,
    pop: q.pop as CompareOp | undefined,
  });
  res.json({ results });
});

projectsRouter.get("/:projectId/export", async (req, res) => {
  const { format, root } = exportQuery.parse(req.query);
  const file = await experiments.exportProject(Workspace.uid(req), req.params.projectId, format, root);
  res.setHeader("Content-Type", file.contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
  res.send(file.body);
});

projectsRouter.post("/:projectId/import", upload.any(), async (req, res) => {
  const all = (req.files as Express.Multer.File[] | undefined) ?? [];
  const files = all.filter((f) => f.fieldname === "files" || f.fieldname === "files[]");
  if (files.length === 0) throw badRequest("Upload one or more .md files in the `files[]` field", "NO_FILES");
  const bad = files.find((f) => !f.originalname.toLowerCase().endsWith(".md"));
  if (bad) throw badRequest(`${bad.originalname} is not a .md file`, "INVALID_FILE_TYPE");
  const imported = await experiments.importMarkdown(
    Workspace.uid(req),
    req.params.projectId,
    files.map((f) => ({ name: f.originalname, text: f.buffer.toString("utf8") })),
  );
  res.status(201).json({ imported });
});
