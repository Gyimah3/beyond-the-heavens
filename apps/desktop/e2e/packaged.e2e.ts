import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { _electron, expect } from "@playwright/test";
import { enterWorship, openOutput, show, stop, test, words } from "./app";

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
    await enterWorship(operator);
    expect(await electron.evaluate(({ app: main }) => main.isPackaged)).toBe(true);
    // Its data folder has this name. Sharing one with another copy would close this one at once.
    expect(await electron.evaluate(({ app: main }) => main.getName())).toBe("Beyond Worship Dev");
    const output = await openOutput(app);
    await show(operator, "Amazing grace");
    await expect(words(output)).toHaveText("Amazing grace");
    await operator.getByLabel("Search songs and the Bible").fill("john 3 16");
    await operator.getByLabel("Search songs and the Bible").press("Enter");
    await expect(operator.getByTestId("preview")).toContainText("For God so loved the world");
    await operator.getByRole("button", { name: "Logo", exact: true }).click();
    const drawn = () =>
      output.locator("img").evaluate((image) => (image as HTMLImageElement).naturalWidth);
    expect(await drawn()).toBeGreaterThan(0);
    expect(existsSync(join(folder, "library.db"))).toBe(true);
    // Lesson pictures lie beside the program, so only a packaged app can show that they are there.
    await operator.getByRole("button", { name: "Home", exact: true }).click();
    await operator.getByRole("button", { name: /^Children/ }).click();
    const picture = operator.locator(".lesson-card img").first();
    await expect
      .poll(() => picture.evaluate((image) => (image as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(1000);
  } finally {
    await stop(electron);
  }
});
