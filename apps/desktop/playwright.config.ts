import { defineConfig } from "@playwright/test";

/** These need more than a build: a packaged or installed app, or two screens. */
const special = ["packaged.e2e.ts", "installed.e2e.ts", "real-screens.e2e.ts"];

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  forbidOnly: Boolean(process.env["CI"]),
  reporter: "list",
  projects: [
    { name: "app", testMatch: "*.e2e.ts", testIgnore: special },
    { name: "packaged", testMatch: "packaged.e2e.ts" },
    { name: "installed", testMatch: "installed.e2e.ts" },
    { name: "two-screens", testMatch: "real-screens.e2e.ts" },
  ],
  use: { trace: "retain-on-failure" },
});
