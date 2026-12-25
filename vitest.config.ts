import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts", "{apps,packages,services}/*/src/**/*.test.{ts,tsx}"],
    coverage: {
      include: ["packages/{core,content,protocol}/src/**/*.ts"],
      thresholds: { lines: 90, branches: 90 },
    },
  },
});
