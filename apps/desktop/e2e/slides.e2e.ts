import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { accessibilityProblems, openOutput, stop, test, words } from "./app";

const search = (page: Page) => page.getByLabel("Search songs and the Bible");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const slides = (page: Page) =>
  page.getByRole("list", { name: "Slides", exact: true }).getByRole("listitem");
const preview = (page: Page) => page.getByTestId("preview");
const heading = (on: Page | Locator) =>
  on.locator('.layer[aria-hidden="false"]').getByTestId("slide-heading");
const saved = (page: Page) =>
  expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();

async function begin(page: Page, title: string): Promise<void> {
  await button(page, "Find").click();
  await button(page, "New slides").click();
  await page.getByLabel("Name", { exact: true }).fill(title);
}

async function pictureFile(page: Page, file: string, color: string, width = 320): Promise<string> {
  const drawn = { fill: color, width };
  const bytes = await page.evaluate(async ({ fill, width: size }) => {
    const canvas = new OffscreenCanvas(size, 180);
    const context = canvas.getContext("2d")!;
    context.fillStyle = fill;
    context.fillRect(0, 0, size, 180);
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  }, drawn);
  writeFileSync(file, Uint8Array.from(bytes));
  return file;
}

test("a sermon is made, found and shown to the church", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await begin(operator, "Amazing love");
  await operator.getByLabel("Heading").fill("God so loved");
  await operator.getByLabel("Words", { exact: true }).fill("Pastor Mensah");
  await button(operator, "New slide").click();
  await operator.getByLabel("Heading").fill("Two gifts");
  await operator.getByLabel("Words", { exact: true }).fill("- His Son\n- His Spirit");
  await expect(slides(operator)).toHaveCount(2);
  await button(operator, "Done").click();

  await search(operator).fill("amazing love");
  await operator.getByRole("option", { name: /Amazing love/ }).click();
  await expect(preview(operator)).toContainText("God so loved");
  const output = await openOutput(app);
  await button(operator, "Go Live").click();
  await expect(heading(output)).toHaveText("God so loved");
  await expect(words(output)).toHaveText("Pastor Mensah");
  await operator.locator("body").press("ArrowRight");
  await expect(heading(output)).toHaveText("Two gifts");
  await expect(words(output).locator("[data-point]")).toHaveText(["His Son", "His Spirit"]);
});

test("editing never changes what is live", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await begin(operator, "News");
  await operator.getByLabel("Heading").fill("Potluck");
  await button(operator, "Go Live").click();
  await expect(heading(output)).toHaveText("Potluck");
  await operator.getByLabel("Heading").fill("Potluck at one");
  await expect(heading(preview(operator))).toHaveText("Potluck at one");
  await expect(heading(output)).toHaveText("Potluck");
});

test("many pictures become one slide each, and are still there after a power cut", async ({
  launch,
  folder,
}) => {
  const first = await launch();
  await begin(first.operator, "Camp");
  const files = [
    await pictureFile(first.operator, join(folder, "one.png"), "red"),
    await pictureFile(first.operator, join(folder, "two.png"), "lime"),
  ];
  await first.operator.locator('input[aria-label="Add pictures"]').setInputFiles(files);
  // The empty slide that a new set starts with makes room for the pictures.
  await expect(slides(first.operator)).toHaveCount(2);
  await saved(first.operator);
  await stop(first.electron);

  const app = await launch();
  await search(app.operator).fill("camp");
  await app.operator.getByRole("option", { name: /Camp/ }).first().click();
  await expect(slides(app.operator)).toHaveCount(2);
  const output = await openOutput(app);
  await button(app.operator, "Go Live").click();
  const picture = output.locator(".screen-image");
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(320);
  // It must not clutter the backgrounds.
  await button(app.operator, "Look").click();
  await expect(app.operator.getByRole("button", { name: "one", exact: true })).toHaveCount(0);
});

test("slides are moved, copied and deleted, and deleting can be undone", async ({ launch }) => {
  const { operator } = await launch();
  await begin(operator, "Order");
  const names = () => slides(operator).getByTestId("slide-heading").allTextContents();
  await operator.getByLabel("Heading").fill("A");
  await button(operator, "New slide").click();
  await operator.getByLabel("Heading").fill("B");
  await button(operator, "Move earlier").click();
  await expect.poll(names).toEqual(["B", "A"]);
  await button(operator, "Copy slide").click();
  await expect.poll(names).toEqual(["B", "B", "A"]);
  await button(operator, "Delete slide").click();
  await expect.poll(names).toEqual(["B", "A"]);
  await button(operator, "Undo").click();
  await expect.poll(names).toEqual(["B", "B", "A"]);
  await button(operator, "Delete all").click();
  await search(operator).fill("order");
  await expect(operator.getByRole("option", { name: /^Order/ })).toHaveCount(0);
  await button(operator, "Undo").click();
  await expect(operator.getByRole("option", { name: /^Order/ })).toHaveCount(1);
});

test("slides are part of a service, and have their own look", async ({ launch }) => {
  const { operator } = await launch();
  await begin(operator, "Announcements");
  await operator.getByLabel("Heading").fill("Welcome home");
  await button(operator, "Done").click();
  await button(operator, "Look").click();
  await button(operator, "Only these slides").click();
  await button(operator, "Plain black").click();
  const background = preview(operator).locator(".backdrop").last();
  await expect(background).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await button(operator, "Find").click();
  await button(operator, "Add to service").click();
  const part = operator
    .getByRole("list", { name: "Order of service" })
    .getByRole("button", { name: /Announcements/ });
  await expect(part).toBeVisible();
  await search(operator).fill("blessed assurance");
  await search(operator).press("Enter");
  await expect(preview(operator)).toContainText("Blessed assurance");
  await button(operator, "Service").click();
  await part.click();
  await expect(preview(operator)).toContainText("Welcome home");
  await expect(background).toHaveCSS("background-color", "rgb(0, 0, 0)");
});

test("the slide editor is accessible and fits a small window", async ({ launch }) => {
  const { electron, operator } = await launch();
  await begin(operator, "Small");
  await operator.getByLabel("Heading").fill("A heading");
  await operator.getByLabel("Words", { exact: true }).fill("- One\n- Two");
  await saved(operator);
  expect(await accessibilityProblems(operator)).toEqual([]);
  await electron.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(800, 500),
  );
  for (const name of ["Done", "New slide", "Go Live"]) {
    await expect(button(operator, name)).toBeInViewport({ ratio: 1 });
  }
  expect(await operator.evaluate(() => document.body.scrollWidth - innerWidth)).toBeLessThanOrEqual(
    0,
  );
});

test("pictures from PowerPoint keep the order of its slides", async ({ launch, folder }) => {
  const { operator } = await launch();
  await begin(operator, "From PowerPoint");
  // This is how PowerPoint names them, and how a computer lists them.
  const files = [
    await pictureFile(operator, join(folder, "Slide1.PNG"), "red", 100),
    await pictureFile(operator, join(folder, "Slide10.PNG"), "lime", 300),
    await pictureFile(operator, join(folder, "Slide2.PNG"), "blue", 200),
  ];
  await operator.locator('input[aria-label="Add pictures"]').setInputFiles(files);
  await expect(slides(operator)).toHaveCount(3);
  const widths = () =>
    slides(operator)
      .locator(".screen-image")
      .evaluateAll((all) => all.map((one) => (one as HTMLImageElement).naturalWidth));
  await expect.poll(widths).toEqual([100, 200, 300]);
});
