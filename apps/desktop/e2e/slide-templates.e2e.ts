import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { accessibilityProblems, openOutput, test } from "./app";
import { button, objects, pageOf, setSize, slideItems } from "./slideEditor";

const names = (page: Page) =>
  page.getByRole("list").getByRole("button").locator("b").allTextContents();

test("a presentation begins with a template, and its hints never reach the church", async ({
  launch,
}) => {
  const app = await launch();
  const { operator } = app;
  await button(operator, "New slides").click();
  expect((await names(operator)).slice(0, 3)).toEqual(["Blank", "Sermon", "Announcements"]);
  await operator.getByRole("button", { name: /^Announcements/ }).click();
  await button(operator, "Clear day").click();
  await button(operator, "Slide after").click();
  await expect(operator.getByText("Slide 2 of 6")).toBeVisible();
  await button(operator, "Use this template").click();

  await expect(slideItems(operator)).toHaveCount(6);
  await expect(operator.getByLabel("Name", { exact: true })).toHaveValue("Announcements");
  await expect(objects(operator).last()).toHaveText("The date");
  const output = await openOutput(app);
  await button(operator, "Go Live with notes").click();
  await expect(pageOf(output)).toHaveText("Announcements");
  await expect(output.getByText("The date")).toHaveCount(0);
});

test("a church sees its own templates, and can go back without making slides", async ({
  launch,
}) => {
  const { operator } = await launch();
  await button(operator, "Settings").click();
  await operator.getByLabel("Church", { exact: true }).selectOption("Seventh-day Adventist");
  await button(operator, "Find").click();
  await button(operator, "New slides").click();
  expect((await names(operator)).slice(0, 3)).toEqual(["Blank", "Sermon", "Sabbath School lesson"]);
  await button(operator, "Back").click();
  await expect(button(operator, "New slides")).toBeVisible();
});

test("the templates work with the keyboard and in a small window", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await setSize(app, 800, 500);
  await button(operator, "New slides").click();
  await expect(operator.getByRole("button", { name: /^Blank/ })).toBeFocused();
  expect(await accessibilityProblems(operator)).toEqual([]);
  await operator.keyboard.press("Tab");
  await operator.keyboard.press("Enter");
  await expect(operator.getByRole("dialog", { name: "Sermon" })).toBeVisible();
  expect(await accessibilityProblems(operator)).toEqual([]);
  await operator.keyboard.press("PageDown");
  await expect(operator.getByText("Slide 2 of 10")).toBeVisible();
  await expect(button(operator, "Use this template")).toBeInViewport({ ratio: 1 });
  await operator.keyboard.press("Escape");
  await expect(operator.getByRole("dialog")).toBeHidden();
});
