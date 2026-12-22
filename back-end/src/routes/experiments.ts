import { Router } from "express";
import { Workspace, workspace } from "../middleware/workspace";
import { experimentService as experiments } from "../services/experimentService";
import { branchBody, experimentPatchBody, gridBody, linkBody, transitionBody } from "./schemas";

export const experimentsRouter = Router();
experimentsRouter.use(workspace.middleware);

experimentsRouter.get("/:id", async (req, res) => {
  res.json({ experiment: await experiments.getExperiment(Workspace.uid(req), req.params.id) });
});

experimentsRouter.patch("/:id", async (req, res) => {
  const body = experimentPatchBody.parse(req.body);
  const raw = (req.body ?? {}) as Record<string, unknown>;
  // status / completedAt are not patchable; forward them so the domain rejects them with a typed error.
  const patch = {
    ...body,
    ...("completedAt" in raw ? { completedAt: raw.completedAt } : {}),
    ...("status" in raw ? { status: raw.status } : {}),
  };
  res.json({ experiment: await experiments.patchExperiment(Workspace.uid(req), req.params.id, patch) });
});

experimentsRouter.post("/:id/transition", async (req, res) => {
  const { to } = transitionBody.parse(req.body);
  res.json(await experiments.transitionExperiment(Workspace.uid(req), req.params.id, to));
});

experimentsRouter.post("/:id/branch", async (req, res) => {
  const body = branchBody.parse(req.body);
  res.status(201).json({ experiment: await experiments.branchExperiment(Workspace.uid(req), req.params.id, body) });
});

experimentsRouter.post("/:id/grid", async (req, res) => {
  const body = gridBody.parse(req.body);
  res.status(201).json({ experiments: await experiments.gridExperiments(Workspace.uid(req), req.params.id, body) });
});

experimentsRouter.post("/:id/links", async (req, res) => {
  const { parentId } = linkBody.parse(req.body);
  res.json({ experiment: await experiments.linkExperiment(Workspace.uid(req), req.params.id, parentId) });
});

experimentsRouter.delete("/:id", async (req, res) => {
  await experiments.deleteExperiment(Workspace.uid(req), req.params.id);
  res.status(204).end();
});
