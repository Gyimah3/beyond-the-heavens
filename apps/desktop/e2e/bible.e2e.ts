import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { accessibilityProblems, openOutput, test, words } from "./app";

const search = (page: Page) => page.getByLabel("Search songs and the Bible");
const results = (page: Page) => page.locator("#results").getByRole("option");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const version = (page: Page) => page.getByLabel("Bible version");

test("a verse goes from search to the projector with only the keyboard", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);

  await operator.locator("body").press("/");
  await operator.keyboard.type("john 3 16");
  await operator.keyboard.press("Enter");
  await expect(operator.getByTestId("preview")).toContainText("For God so loved the world");
  await expect(words(output)).toHaveCount(0);

  await operator.keyboard.press("Enter");
  await expect(words(output)).toContainText("For God so loved the world");
  await expect(output.locator(".screen")).toContainText("John 3:16 · KJV");

  // The verse that comes next is in sight, and one key away.
  await expect(operator.getByRole("button", { name: /^Verse 17/ })).toBeInViewport({ ratio: 1 });
  await operator.keyboard.press("ArrowRight");
  await expect(output.locator(".screen")).toContainText("John 3:17 · KJV");
});

test("one search finds songs and verses, and can be narrowed", async ({ launch }) => {
  const { operator } = await launch();
  await search(operator).fill("for god so loved");
  await expect(results(operator).first()).toContainText("John 3:16");

  await search(operator).fill("lord");
  await button(operator, "Only the Bible").click();
  await expect(results(operator).first()).toContainText("KJV");
  await expect(results(operator).filter({ hasNotText: "KJV" })).toHaveCount(0);
  await button(operator, "Only hymns & songs").click();
  await expect(results(operator).filter({ hasText: "KJV" })).toHaveCount(0);
  await expect(results(operator).first()).toBeVisible();
  await button(operator, "All results").click();
  expect(await accessibilityProblems(operator)).toEqual([]);
});

test("a place is listed once, and leaves with the Bible", async ({ launch }) => {
  const { operator } = await launch();
  await button(operator, "Only the Bible").click();
  for (const typed of ["jo", "jon", "jona", "jon"]) {
    await search(operator).fill(typed);
    await expect(results(operator).filter({ hasText: "KJV" }).first()).toBeVisible();
  }
  await expect(results(operator).first()).toContainText("Jonah 1");
  await expect(results(operator).filter({ hasText: "Now the word of the LORD" })).toHaveCount(1);

  await button(operator, "Only hymns & songs").click();
  await expect(results(operator).filter({ hasText: "Christ in Song" }).first()).toBeVisible();
  await expect(results(operator).filter({ hasText: "KJV" })).toHaveCount(0);
  await expect(version(operator)).toHaveCount(0);
  await button(operator, "Only slides").click();
  await expect(operator.getByText("No slides have those words.")).toBeVisible();
  await expect(results(operator)).toHaveCount(0);
});

test("changing the version keeps the verse, and leaves the projector alone", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await search(operator).fill("john 3 16");
  await search(operator).press("Enter");
  await button(operator, "Go Live").click();
  await expect(words(output)).toContainText("only begotten Son");

  await version(operator).selectOption("twi-asante");
  await expect(operator.getByTestId("preview")).toContainText("Onyankopɔn dɔɔ ewiase");
  await expect(operator.getByTestId("preview")).toContainText("Yohane 3:16 · Asante Twi");
  await expect(words(output)).toContainText("only begotten Son");
  await search(operator).fill("yohane 14 6");
  await expect(results(operator).first()).toContainText("Yohane 14:6");
});

test("the chosen version is remembered", async ({ launch }) => {
  const first = await launch();
  await version(first.operator).selectOption("asv");
  await first.electron.close();
  const { operator } = await launch();
  await search(operator).fill("john 3 16");
  await expect(results(operator).first()).toContainText("ASV");
});

test("the chapters before and after are one click away", async ({ launch }) => {
  const { operator } = await launch();
  await search(operator).fill("john 1 51");
  await search(operator).press("Enter");
  await expect(operator.getByRole("heading", { name: "John 1" })).toBeVisible();
  // The chosen verse is far down in the chapter, and must be in sight.
  await expect(operator.getByRole("button", { name: /^Verse 51/ })).toBeInViewport({ ratio: 1 });
  await button(operator, "Next chapter").click();
  await expect(operator.getByRole("heading", { name: "John 2" })).toBeVisible();
  await expect(operator.getByTestId("preview")).toContainText("John 2:1 ·");
  await button(operator, "Previous chapter").click();
  await button(operator, "Previous chapter").click();
  await expect(operator.getByRole("heading", { name: "Luke 24" })).toBeVisible();
});

test("home leads straight to the Bible", async ({ launch }) => {
  const { operator } = await launch();
  await button(operator, "Home").click();
  await button(operator, "Open the Bible").click();
  await expect(search(operator)).toBeFocused();
  await expect(button(operator, "Only the Bible")).toHaveAttribute("aria-pressed", "true");
});

test("settings name the source of every Bible", async ({ launch }) => {
  const { operator } = await launch();
  await button(operator, "Settings").click();
  await operator.getByText("Where the Bibles come from").click();
  await expect(operator.getByText("Copyright © 1988, 2006, 2020 Biblica, Inc.")).toBeVisible();
});

test("a double click on any verse shows that verse", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await search(app.operator).fill("psalm 119 90");
  await search(app.operator).press("Enter");
  const chosen = app.operator.getByRole("button", { name: /^Verse 90/ });
  await expect(chosen).toBeInViewport();
  await app.operator.getByRole("button", { name: /^Verse 97/ }).dblclick();
  await expect(output.locator(".screen")).toContainText("Psalm 119:97 · KJV");
});
