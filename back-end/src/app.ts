import cors from "cors";
import express from "express";
import { config } from "./config";
import { ErrorHandler } from "./middleware/errorHandler";
import { apiRouter } from "./routes";

export function createApp() {
  const app = express();
  // behind Nginx in production
  app.set("trust proxy", "loopback");
  app.use(cors({ origin: config.corsOrigin, exposedHeaders: ["Content-Disposition"] }));
  app.use(express.json({ limit: "2mb" }));
  app.use("/api", apiRouter);
  app.use(ErrorHandler.notFound);
  app.use(ErrorHandler.handle);
  return app;
}
