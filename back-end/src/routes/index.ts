import express, { Router } from "express";
import path from "node:path";
import { config } from "../config";
import { experimentsRouter } from "./experiments";
import { projectsRouter } from "./projects";

export const apiRouter = Router();
apiRouter.get("/health", (_req, res) => {
  res.json({ ok: true });
});
// Cover images use unguessable file names; served as static files so <img> tags work.
apiRouter.use("/uploads/covers", express.static(path.join(config.storageDir, "uploads", "covers"), { fallthrough: false, maxAge: "7d", immutable: true }));
apiRouter.use("/projects", projectsRouter);
apiRouter.use("/experiments", experimentsRouter);
