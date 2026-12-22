import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/**
 * Playwright tests for 07_test_plan.md (TC-01 to TC-10).
 *
 * They never touch the live data: the back end runs on its own port with a separate
 * MySQL database whose name must end in "_test", and its own storage folder.
 * The test database is rebuilt from the Prisma migrations before every run.
 */
const here = import.meta.dirname;
const backEnd = path.resolve(here, "../back-end");
const frontEnd = path.resolve(here, "../front-end");

function testDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const env = fs.readFileSync(path.join(backEnd, ".env"), "utf8");
  const live = /^DATABASE_URL\s*=\s*"?([^"\n]+)"?/m.exec(env)?.[1];
  if (!live) throw new Error("Set TEST_DATABASE_URL or DATABASE_URL in back-end/.env");
  const u = new URL(live);
  u.pathname = `${u.pathname.replace(/^\//, "")}_test`;
  return u.toString();
}

const DATABASE_URL = testDatabaseUrl();
const dbName = new URL(DATABASE_URL).pathname.slice(1);
const dbHost = new URL(DATABASE_URL).hostname;
if (!dbName.endsWith("_test") || !["localhost", "127.0.0.1"].includes(dbHost)) {
  throw new Error(`Refusing to run against ${dbHost}/${dbName}: use a local database ending in _test`);
}

export const API_PORT = 5151;
export const WEB_PORT = 5181;
export const STORAGE_DIR = path.join(here, ".storage");

export default defineConfig({
  testDir: "./specs",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      // reset the test database, then start the API
      command: `rm -rf "${STORAGE_DIR}" && npx prisma migrate reset --force --skip-seed --skip-generate && npx tsx src/server.ts`,
      cwd: backEnd,
      url: `http://localhost:${API_PORT}/api/health`,
      env: {
        DATABASE_URL,
        PORT: String(API_PORT),
        STORAGE_DIR,
        CORS_ORIGIN: `http://localhost:${WEB_PORT}`,
        WORKSPACE_EMAIL: "playwright@notebook.test",
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      cwd: frontEnd,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PROXY: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
