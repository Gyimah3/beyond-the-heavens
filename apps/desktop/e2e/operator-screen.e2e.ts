import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openOutput, show, test } from "./app";

async function accessibilityProblems(page: Page) {
  // Buttons fade between looks. Halfway through, their contrast is not what people get.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map(({ finished }) => finished.catch(() => {}))),
  );
  // Legacy mode, because Electron cannot open the extra page Axe normally uses.
  const { violations } = await new AxeBuilder({ page }).setLegacyMode().analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(" ")}`);
}

const live = (page: Page) => page.getByTestId("live");

test("is accessible in both looks, empty and while live", async ({ launch }) => {
  const app = await launch();
  expect(await accessibilityProblems(app.operator)).toEqual([]);
  await openOutput(app);
  await show(app.operator, "one\n\ntwo");
  await expect(live(app.operator)).toContainText("one");
  expect(await accessibilityProblems(app.operator)).toEqual([]);
  await app.operator.getByRole("button", { name: "Daylight look" }).click();
  await expect(app.operator.locator("html")).toHaveAttribute("data-look", "daylight");
  expect(await accessibilityProblems(app.operator)).toEqual([]);
});

test("says whether the church can see the live slide", async ({ launch }) => {
  const app = await launch();
  await show(app.operator, "Amazing grace");
  await expect(live(app.operator)).toContainText("Projector is off");
  await openOutput(app);
  await expect(live(app.operator)).toContainText("Showing in a window");
  await app.operator.getByRole("button", { name: "Black", exact: true }).click();
  await expect(live(app.operator)).toContainText("Screen is black");
});

test("marks the slide that is live", async ({ launch }) => {
  const app = await launch();
  await show(app.operator, "one\n\ntwo");
  const slide = (number: number) => app.operator.getByRole("button", { name: `Slide ${number}` });
  await expect(slide(1)).toHaveAccessibleName("Slide 1, live one");
  await app.operator.keyboard.press("ArrowRight");
  await expect(slide(2)).toHaveAccessibleName("Slide 2, live two");
  await expect(slide(1)).toHaveAccessibleName("Slide 1 one");
});

test("remembers the chosen look", async ({ launch }) => {
  const first = await launch();
  await first.operator.getByRole("button", { name: "Daylight look" }).click();
  await first.operator.reload();
  await expect(first.operator.locator("html")).toHaveAttribute("data-look", "daylight");
});

for (const [width, height] of [
  [800, 500],
  [1366, 768],
] as const) {
  test(`every control is on screen at ${width} by ${height}`, async ({ launch }) => {
    const app = await launch();
    await app.electron.evaluate(
      ({ BrowserWindow }, size) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height);
      },
      { width, height },
    );
    await expect.poll(() => app.operator.evaluate(() => innerWidth)).toBe(width);
    for (const name of ["Previous", "Go Live", "Next", "Black", "Clear", "Logo"]) {
      await expect(app.operator.getByRole("button", { name, exact: true })).toBeInViewport({
        ratio: 1,
      });
    }
    await expect(live(app.operator)).toBeInViewport({ ratio: 1 });
    const sideways = () =>
      app.operator.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await sideways()).toBe(0);
  });
}

test("words fill the screen equally well at every window size", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(
    app.operator,
    "Holy, holy, holy! Merciful and mighty!\nGod in three Persons, blessed Trinity!",
  );
  const text = output.getByTestId("slide-text");
  await expect(text).toBeVisible();
  const shares: number[] = [];
  for (let width = 640; width <= 654; width += 1) {
    await output.setViewportSize({ width, height: Math.round((width * 9) / 16) });
    await output.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    shares.push(await text.evaluate((e) => parseFloat(getComputedStyle(e).fontSize) / innerHeight));
  }
  expect(Math.min(...shares)).toBeGreaterThan(Math.max(...shares) * 0.9);
});
