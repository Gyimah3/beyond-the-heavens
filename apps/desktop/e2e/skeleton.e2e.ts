import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import type { ElectronApplication } from "@playwright/test";
import { crash, openOutput, show, stop, test, textInWindow } from "./app";

const operatorTitle = "Beyond Worship";
const outputTitle = "Beyond Worship: Projector";

const windowCount = (electron: ElectronApplication) =>
  electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);

test("text reaches the projector", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await expect(output.getByTestId("slide-text")).toHaveCount(0);
  await show(app.operator, "Amazing grace");
  await expect(output.getByTestId("slide-text")).toHaveText("Amazing grace");
});

test("typing does not change the projector", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(app.operator, "Amazing grace");
  const box = app.operator.getByLabel("Text to show");
  await box.fill("");
  await box.pressSequentially("b c l");
  await expect(box).toHaveValue("b c l");
  await expect(output.getByTestId("slide-text")).toHaveText("Amazing grace");
});

test("black, clear and logo cover the slide and give it back", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(app.operator, "Amazing grace");
  const text = output.getByTestId("slide-text");
  const press = (name: string) => app.operator.getByRole("button", { name, exact: true }).click();

  await press("Black");
  await expect(text).toHaveCount(0);
  await press("Black");
  await expect(text).toHaveText("Amazing grace");

  await press("Clear");
  await expect(text).toHaveCount(0);
  await expect(output.getByTestId("slide")).toBeVisible();
  await press("Clear");
  await expect(text).toHaveText("Amazing grace");

  await press("Logo");
  await expect(text).toHaveCount(0);
  await expect(output.getByText("Beyond the Heavens")).toBeVisible();
  await press("Logo");
  await expect(text).toHaveText("Amazing grace");
});

test("blank lines make slides, and the keyboard moves between them", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  const text = output.getByTestId("slide-text");
  await show(app.operator, "one\n\ntwo");
  await expect(text).toHaveText("one");
  await app.operator.keyboard.press("ArrowRight");
  await expect(text).toHaveText("two");
  await app.operator.keyboard.press("PageUp");
  await expect(text).toHaveText("one");
});

test("Space moves on even when a button was clicked last", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(app.operator, "one\n\ntwo\n\nthree");
  await app.operator.keyboard.press("Space");
  await expect(output.getByTestId("slide-text")).toHaveText("two");
  await expect(app.operator.getByTestId("live")).toContainText("two");
});

test("choosing another slide changes only the preview", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(app.operator, "one\n\ntwo");
  await app.operator.getByRole("button", { name: "Slide 2" }).click();
  await expect(app.operator.getByTestId("preview")).toContainText("two");
  await expect(output.getByTestId("slide-text")).toHaveText("one");
});

for (const [name, text] of [
  ["long text", "Holy, holy, holy! ".repeat(112).slice(0, 2000)],
  ["one very long word", "a".repeat(300)],
] as const) {
  test(`${name} stays on screen`, async ({ launch }) => {
    const app = await launch();
    const output = await openOutput(app);
    await show(app.operator, text);
    const slide = output.getByTestId("slide-text");
    await expect(slide).toHaveText(text.trim());
    const fits = () =>
      slide.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return (
          box.top >= 0 &&
          box.left >= 0 &&
          box.bottom <= innerHeight &&
          box.right <= innerWidth &&
          element.scrollWidth <= innerWidth
        );
      });
    await expect.poll(fits).toBe(true);
  });
}

test("an operator crash leaves the slide up", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(app.operator, "Amazing grace");
  await expect(output.getByTestId("slide-text")).toHaveText("Amazing grace");
  await crash(app.electron, operatorTitle);
  await expect(output.getByTestId("slide-text")).toHaveText("Amazing grace");
  await expect
    .poll(() => textInWindow(app.electron, operatorTitle, "[data-testid=live]"))
    .toContain("Amazing grace");
});

test("an output crash recovers with the current slide", async ({ launch }) => {
  const app = await launch();
  await openOutput(app);
  await show(app.operator, "Amazing grace");
  await crash(app.electron, outputTitle);
  await expect.poll(() => textInWindow(app.electron, outputTitle)).toContain("Amazing grace");
});

test("quitting asks first while the projector is on", async ({ launch }) => {
  const app = await launch();
  await openOutput(app);
  await app.electron.evaluate(({ app: main, dialog }) => {
    const counter = globalThis as unknown as { asked: number };
    counter.asked = 0;
    dialog.showMessageBox = () => {
      counter.asked += 1;
      return Promise.resolve({ response: 0, checkboxChecked: false });
    };
    main.quit();
  });
  await expect
    .poll(() => app.electron.evaluate(() => (globalThis as unknown as { asked: number }).asked))
    .toBe(1);
  expect(await windowCount(app.electron)).toBe(2);
});

test("quitting does not ask when the projector is off", async ({ launch }) => {
  const app = await launch();
  const closed = app.electron.waitForEvent("close");
  await app.electron.evaluate(({ app: main }) => {
    main.quit();
  });
  await closed;
});

test("typed text survives a sudden stop, but does not go live by itself", async ({ launch }) => {
  const first = await launch();
  await openOutput(first);
  await show(first.operator, "Amazing grace");
  await expect(first.operator.getByTestId("live")).toContainText("Amazing grace");
  await stop(first.electron);

  const second = await launch();
  await expect(second.operator.getByLabel("Text to show")).toHaveValue("Amazing grace");
  await expect(second.operator.getByTestId("live")).not.toContainText("Amazing grace");
});

test("a damaged database does not stop projection", async ({ launch, folder }) => {
  const file = join(folder, "library.db");
  const bytes = Buffer.from("not a database ".repeat(500));
  writeFileSync(file, bytes);
  const app = await launch();
  await expect(app.operator.getByRole("alert")).toContainText("damaged");
  const output = await openOutput(app);
  await show(app.operator, "Amazing grace");
  await expect(output.getByTestId("slide-text")).toHaveText("Amazing grace");
  await expect(output.getByRole("alert")).toHaveCount(0);
  expect(readFileSync(file).equals(bytes)).toBe(true);
});

test("windows cannot reach the network, open windows or use Node", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  for (const page of [app.operator, output]) {
    const result = await page.evaluate(async () => ({
      network: await fetch("https://example.com").then(
        () => "reached",
        () => "blocked",
      ),
      popup: window.open("https://example.com") === null ? "blocked" : "opened",
      node: typeof (globalThis as { require?: unknown }).require,
    }));
    expect(result).toEqual({ network: "blocked", popup: "blocked", node: "undefined" });
    expect(page.url()).toMatch(/^file:/);
  }
  expect(await windowCount(app.electron)).toBe(2);
});

test("the output window cannot send commands", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  const names = await output.evaluate(() =>
    Object.keys((globalThis as unknown as { bth: object }).bth).toSorted(),
  );
  expect(names).toEqual(["getState", "onState", "ready", "version"]);
});
