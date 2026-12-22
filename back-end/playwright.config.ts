import { defineConfig } from "@playwright/test";

// Domain tests (M3) only use plain Node: no `page`, so no browser is started.
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.test.ts",
  reporter: [["list"]],
});
