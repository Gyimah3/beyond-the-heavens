import { join } from "node:path";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { accessibilityProblems, stop, test } from "./app";
import {
  beginSlides,
  button,
  objects,
  pictureFile,
  saved,
  setSize,
  slideItems,
  write,
} from "./slideEditor";

/** Two slides with words, and nothing selected. */
async function twoSlides(page: Page) {
  await beginSlides(page, "Harvest");
  await write(page, "Click to add a title", "Welcome");
  await page.keyboard.press("ControlOrMeta+m");
  await write(page, "Click to add a title", "Today");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.locator(".canvas .handle")).toHaveCount(0);
}
const letters = (page: Page, object = 0) =>
  objects(page).nth(object).locator(".page-line span").last();
const backdrop = (page: Page, slide: number) => slideItems(page).nth(slide).locator(".backdrop");
const color = (page: Page, slide: number) =>
  backdrop(page, slide).evaluate((one) => getComputedStyle(one).backgroundColor);
const picture = (page: Page, slide: number) => backdrop(page, slide).locator("img");

test("the font changes at once, on this slide or on all of them", async ({ launch }) => {
  const { operator } = await launch();
  await twoSlides(operator);
  await operator.getByRole("button", { name: /^Font:/ }).click();
  await button(operator, "Classic").click();
  await expect(letters(operator)).toHaveCSS("font-family", /Lora|Georgia|serif/i);
  const fonts = () =>
    slideItems(operator)
      .locator(".page-line span")
      .evaluateAll((all) => all.map((one) => getComputedStyle(one).fontFamily));
  const [first, second] = await fonts();
  expect(first).not.toBe(second);

  await operator.getByRole("button", { name: /^Font:/ }).click();
  await button(operator, "Use this font on all slides").click();
  await expect.poll(async () => (await fonts())[0]).toBe(second);
  await operator.keyboard.press("ControlOrMeta+z");
  await expect.poll(async () => (await fonts())[0]).toBe(first);
});

test("the size and the color of the letters change without selecting anything", async ({
  launch,
}) => {
  const { operator } = await launch();
  await twoSlides(operator);
  const size = operator.getByLabel("Font size", { exact: true });
  await size.fill("50");
  await size.press("Enter");
  await expect(letters(operator)).toHaveCSS("font-size", "50px");
  await button(operator, "Larger letters").click();
  await expect(letters(operator)).toHaveCSS("font-size", "54px");
  await button(operator, "Font color").click();
  await button(operator, "Gold").click();
  await expect(letters(operator)).toHaveCSS("color", "rgb(244, 189, 63)");
  // The other slide keeps its look.
  const other = slideItems(operator).nth(0).locator(".page-line span").last();
  await expect(other).not.toHaveCSS("color", "rgb(244, 189, 63)");
});

test("a background color goes on one slide, and then on all", async ({ launch }) => {
  const { operator } = await launch();
  await twoSlides(operator);
  await button(operator, "Background").click();
  await button(operator, "Purple").click();
  await expect.poll(() => color(operator, 1)).toBe("rgb(123, 44, 191)");
  expect(await color(operator, 0)).not.toBe("rgb(123, 44, 191)");
  await button(operator, "Use on all slides").click();
  await expect.poll(() => color(operator, 0)).toBe("rgb(123, 44, 191)");
  await operator.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => color(operator, 0)).not.toBe("rgb(123, 44, 191)");
});

test("one's own picture becomes the background of one slide, and then of all", async ({
  launch,
  folder,
}) => {
  const { operator } = await launch();
  await twoSlides(operator);
  const file = await pictureFile(operator, join(folder, "harvest.png"), "orange");
  await button(operator, "Background").click();
  const choosing = operator.waitForEvent("filechooser");
  await button(operator, "Your own picture").click();
  await (await choosing).setFiles(file);
  await expect(picture(operator, 1)).toBeVisible();
  await expect(picture(operator, 0)).toHaveCount(0);
  // It lies behind the words, and is no object of the slide.
  await expect(objects(operator)).toHaveCount(2);
  const isOpen = await button(operator, "Use on all slides").isVisible();
  if (!isOpen) await button(operator, "Background").click();
  await button(operator, "Use on all slides").click();
  await expect(picture(operator, 0)).toBeVisible();
});

test("Back is always in sight, and the work is there afterwards", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await twoSlides(operator);
  await button(operator, "Background").click();
  await button(operator, "Purple").click();
  await operator.keyboard.press("Escape");
  for (const [width, height] of [
    [800, 500],
    [1024, 700],
  ] as const) {
    await setSize(app, width, height);
    await expect.poll(() => operator.evaluate(() => innerWidth)).toBe(width);
    for (const name of ["Back", "Background", "New slide", "Larger letters"]) {
      await expect(button(operator, name)).toBeInViewport({ ratio: 1 });
    }
  }
  const place = (await button(operator, "Back").boundingBox())!;
  expect(place.x).toBeLessThan(20);
  expect(place.y).toBeLessThan(20);
  expect(await accessibilityProblems(operator)).toEqual([]);

  // Straight after the last letter, so that nothing is lost by leaving quickly.
  await write(operator, "Click to add text", "Bring a friend");
  await button(operator, "Back").click();
  await expect(operator.getByTestId("preview")).toContainText("Welcome");
  await button(operator, "Edit slides").click();
  await expect(slideItems(operator).nth(1)).toContainText("Bring a friend");
  await expect.poll(() => color(operator, 1)).toBe("rgb(123, 44, 191)");
  await stop(app.electron);

  const again = (await launch()).operator;
  await again.getByLabel("Search songs and the Bible").fill("harvest");
  await again
    .getByRole("option", { name: /Harvest/ })
    .first()
    .click();
  await button(again, "Edit slides").click();
  await expect(slideItems(again).nth(1)).toContainText("Bring a friend");
});

test("empty slides that nobody used are gone after Back", async ({ launch }) => {
  const { operator } = await launch();
  const search = operator.getByLabel("Search songs and the Bible");
  await search.fill("blessed assurance");
  await search.press("Enter");
  const preview = operator.getByTestId("preview");
  await expect(preview).toContainText("Blessed assurance");
  await search.fill("");
  await button(operator, "New slides").click();
  await button(operator, "Back").click();
  await expect(preview).toContainText("Blessed assurance");

  await button(operator, "New slides").click();
  await operator.getByRole("button", { name: /^Blank/ }).click();
  await button(operator, "Back").click();
  await expect(preview).toContainText("Blessed assurance");

  // Also when something was written and taken away again.
  await button(operator, "New slides").click();
  await operator.getByRole("button", { name: /^Blank/ }).click();
  await write(operator, "Click to add a title", "W");
  await saved(operator);
  await operator.keyboard.press("Backspace");
  await button(operator, "Back").click();
  await expect(preview).toContainText("Blessed assurance");
  await button(operator, "Only slides").click();
  await expect(slideItems(operator)).toHaveCount(0);
});

test("a template is kept as soon as it is chosen", async ({ launch }) => {
  const { operator } = await launch();
  await button(operator, "New slides").click();
  await operator.getByRole("button", { name: /^Baptism/ }).click();
  await button(operator, "Use this template").click();
  await button(operator, "Back").click();
  await button(operator, "Only slides").click();
  await expect(slideItems(operator)).toHaveCount(1);
});
