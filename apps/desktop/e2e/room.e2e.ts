import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { test } from "./app";
import { button, canvas, setSize } from "./slideEditor";

const isCut = (one: Locator) => one.evaluate((box) => box.scrollWidth > box.clientWidth);

test("the chapter that is open can be read in the smallest window", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await setSize(app, 800, 500);
  await operator.getByRole("combobox", { name: /song/i }).fill("john 3 16");
  await operator.keyboard.press("Enter");
  const chapter = operator.getByRole("heading", { name: "John 3", exact: true });
  await expect(chapter).toBeVisible();
  expect(await isCut(chapter)).toBe(false);
});

test("the name of a service has room in the smallest window", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await setSize(app, 800, 500);
  await button(operator, "Service").click();
  await button(operator, "Blank").click();
  const name = operator.getByLabel("Name of this service");
  await expect(name).toHaveValue("New service");
  expect(await isCut(name)).toBe(false);
});

test("a large window gives the songs more room", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const list = operator.getByRole("listbox");
  await setSize(app, 1200, 760);
  const before = (await list.boundingBox())!.width;
  await setSize(app, 1920, 1000);
  await expect.poll(async () => (await list.boundingBox())!.width).toBeGreaterThan(before * 1.3);
});

test("the decorations of a design end where the slide ends", async ({ launch }) => {
  const { operator } = await launch();
  await button(operator, "New slides").click();
  await operator.getByRole("button", { name: /^Announcements/ }).click();
  await button(operator, "Use this template").click();
  const slide = canvas(operator).getByTestId("page");
  await expect(slide).toBeVisible();
  // The yellow circle of this design hangs over the top and the right side.
  const outside = await slide.evaluate((page) => {
    const { top, right, width } = page.getBoundingClientRect();
    return [
      [right - width * 0.2, top - 8],
      [right + 8, top + width * 0.1],
    ].map(([x, y]) => page.contains(document.elementFromPoint(x!, y!)));
  });
  expect(outside).toEqual([false, false]);
});

test("teachers and speakers see at once that nobody sees them", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await button(operator, "Skip").click();
  await operator.getByRole("button", { name: /^Children/ }).click();
  await button(operator, "Tell the story").first().click();
  await button(operator, "Show to the class").click();
  const warning = operator.getByText("Projector is off. Nobody sees this.");
  await expect(warning).toHaveAttribute("data-warning", "true");
});

test("a child sees the way on without scrolling in the smallest window", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await button(operator, "Skip").click();
  await operator.getByRole("button", { name: /^Children/ }).click();
  await setSize(app, 800, 500);
  await button(operator, "Learn by myself").click();
  await button(operator, "Quiz").click();
  await operator.getByRole("button", { name: "Jesus walks on water" }).click();
  const answers = operator.getByRole("group", { name: "Which answer?" }).getByRole("button");
  const next = button(operator, "Next question");
  for (let at = 0; at < 4 && !(await next.isVisible()); at += 1) {
    const open = answers.and(operator.locator('[data-state="open"]:enabled'));
    if (await open.count()) await open.first().click();
  }
  await expect(next).toBeInViewport({ ratio: 1 });
});

test("the hint of the quick text never covers the words", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await setSize(app, 800, 500);
  await button(operator, "Quick text").click();
  const box = operator.getByLabel("Text to show");
  await box.fill("Welcome\n\nPlease stand");
  await expect(button(operator, "Add to service")).toBeVisible();
  const words = (await box.boundingBox())!;
  const hint = (await operator
    .getByText("Leave a blank line to start a new slide.")
    .boundingBox())!;
  expect(hint.y).toBeGreaterThanOrEqual(words.y + words.height);
});

test("the backgrounds are not cut in the smallest window", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await setSize(app, 800, 500);
  await button(operator, "Theme").click();
  await button(operator, "Customize").click();
  const fields = operator.locator(".look-editor .fields");
  await expect(fields).toBeVisible();
  expect(await fields.evaluate((box) => box.scrollWidth - box.clientWidth)).toBeLessThanOrEqual(0);
});
