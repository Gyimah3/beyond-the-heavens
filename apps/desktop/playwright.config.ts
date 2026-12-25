import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  forbidOnly: Boolean(process.env["CI"]),
  reporter: "list",
  projects: [
    { name: "app", testMatch: "*.e2e.ts", testIgnore: "packaged.e2e.ts" },
    { name: "packaged", testMatch: "packaged.e2e.ts" },
  ],
  use: { trace: "retain-on-failure" },
});
