import "dotenv/config";
import path from "node:path";

const backEndRoot = path.resolve(import.meta.dirname, "..");

export const config = {
  port: Number(process.env.PORT ?? 5050),
  /** Bind address; set HOST=127.0.0.1 in production so only the reverse proxy can reach the API. */
  host: process.env.HOST,
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5180",
  storageDir: process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : path.join(backEndRoot, "storage"),
  maxGridSize: 100,
  /** Owner of the shared workspace every visitor uses (there is no login). */
  workspaceEmail: (process.env.WORKSPACE_EMAIL || process.env.DEMO_EMAIL || "researcher.a@notebook.test").trim().toLowerCase(),
};
