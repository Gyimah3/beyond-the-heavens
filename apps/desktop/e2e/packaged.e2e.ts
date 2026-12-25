import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { _electron, expect } from "@playwright/test";
import { openOutput, show, stop, test } from "./app";

const builds = join(import.meta.dirname, "../dist-dev");

function findProgram(): string {
  const name = "Beyond Worship Dev";
  const folders = existsSync(builds) ? readdirSync(builds) : [];
  const candidates = folders.flatMap((folder) => [
    join(builds, folder, `${name}.app`, "Contents/MacOS", name),
    join(builds, folder, `${name}.exe`),
    join(builds, folder, "beyond-worship-dev"),
  ]);
  const program = candidates.find((path) => existsSync(path));
  if (!program) throw new Error("Run `pnpm package:test` first");
  return program;
}

test("the packaged app starts, saves and projects", async ({ folder }) => {
  const electron = await _electron.launch({
    executablePath: findProgram(),
    args: [`--user-data-dir=${folder}`],
  });
  try {
    const operator = await electron.firstWindow();
    const app = { electron, operator };
    await operator.getByLabel("Search songs").waitFor();
    expect(await electron.evaluate(({ app: main }) => main.isPackaged)).toBe(true);
    const output = await openOutput(app);
    await show(operator, "Amazing grace");
    await expect(output.getByTestId("slide-text")).toHaveText("Amazing grace");
    await operator.getByRole("button", { name: "Logo", exact: true }).click();
    const drawn = () =>
      output.locator("img").evaluate((image) => (image as HTMLImageElement).naturalWidth);
    expect(await drawn()).toBeGreaterThan(0);
    expect(existsSync(join(folder, "library.db"))).toBe(true);
  } finally {
    await stop(electron);
  }
});
