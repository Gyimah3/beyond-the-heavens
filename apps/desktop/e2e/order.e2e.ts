import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { accessibilityProblems, openOutput, quickText, stop, test, words } from "./app";

const search = (page: Page) => page.getByLabel("Search songs and the Bible");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const parts = (page: Page) => page.getByRole("list", { name: "Order of service" });
const part = (page: Page, name: string | RegExp) =>
  parts(page).getByRole("button", { name }).first();
const titles = (page: Page) => parts(page).locator("li .part b").allTextContents();

async function start(page: Page, template: string): Promise<void> {
  await button(page, "Service").click();
  await button(page, template).click();
  await expect(page.getByLabel("Name of this service")).toBeVisible();
}

async function add(page: Page, query: string): Promise<void> {
  await search(page).fill(query);
  await search(page).press("Enter");
  await button(page, "Add to service").click();
  await expect(parts(page)).toBeVisible();
}

test("a service is prepared, then goes to the church part by part", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await start(operator, "Worship service");
  await part(operator, "Opening song").click();
  await add(operator, "blessed assurance");
  await part(operator, "Scripture reading").click();
  await add(operator, "john 3 16-18");
  await expect(part(operator, /Opening song.*Blessed Assurance/)).toBeVisible();
  await expect(part(operator, /Scripture reading.*John 3:16–18/)).toBeVisible();

  const output = await openOutput(app);
  await part(operator, /Opening song/).click();
  await button(operator, "Go Live").click();
  await expect(words(output)).toContainText("Blessed assurance");
  await expect(parts(operator).locator('[data-live="true"]')).toHaveCount(1);

  // Prayer needs nothing on the screen, so the hymn stays until the operator decides.
  await operator.keyboard.press("n");
  await expect(operator.getByRole("heading", { name: "Prayer" })).toBeVisible();
  await expect(words(output)).toContainText("Blessed assurance");
  await part(operator, /Scripture reading/).click();
  await expect(operator.getByTestId("preview")).toContainText("John 3:16 · KJV");
  await operator.locator("body").press("Enter");
  await expect(words(output)).toContainText("For God so loved the world");
});

test("the service is still there after a power cut", async ({ launch }) => {
  const first = await launch();
  await start(first.operator, "Worship service");
  await part(first.operator, "Opening song").click();
  await add(first.operator, "blessed assurance");
  await first.operator.getByLabel("Name of this service").fill("Harvest Sabbath");
  await expect(first.operator.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await stop(first.electron);

  const { operator } = await launch();
  await expect(operator.getByLabel("Name of this service")).toHaveValue("Harvest Sabbath");
  await part(operator, /Blessed Assurance/).click();
  await expect(operator.getByTestId("preview")).toContainText("Blessed assurance");
});

test("parts are moved, renamed, added and removed, and removing can be undone", async ({
  launch,
}) => {
  const { operator } = await launch();
  await start(operator, "Blank");
  for (const name of ["One", "Two", "Three"]) {
    await operator.getByLabel("Add a part").fill(name);
    await operator.getByLabel("Add a part").press("Enter");
  }
  expect(await titles(operator)).toEqual(["One", "Two", "Three"]);

  await part(operator, "Three").click();
  await button(operator, "Move up").click();
  await expect.poll(() => titles(operator)).toEqual(["One", "Three", "Two"]);
  // In steps, like a hand. A single jump is lost on a slow computer.
  await part(operator, "Two").dragTo(part(operator, "One"), { steps: 10 });
  await expect.poll(() => titles(operator)).toEqual(["Two", "One", "Three"]);

  await part(operator, "One").click();
  await operator.getByLabel("Name of this part").fill("Welcome");
  await expect.poll(() => titles(operator)).toEqual(["Two", "Welcome", "Three"]);
  await button(operator, "Remove").click();
  await expect.poll(() => titles(operator)).toEqual(["Two", "Three"]);
  await button(operator, "Undo").click();
  await expect.poll(() => titles(operator)).toEqual(["Two", "Welcome", "Three"]);
});

test("a message is kept in the service, whatever is typed later", async ({ launch }) => {
  const { operator } = await launch();
  await start(operator, "Blank");
  await (await quickText(operator)).fill("Potluck after church");
  await button(operator, "Add to service").click();
  await (await quickText(operator)).fill("Something else");
  await button(operator, "Service").click();
  await part(operator, "Potluck after church").click();
  await expect(operator.getByTestId("preview")).toContainText("Potluck after church");
});

test("last week's service is copied, and the old one stays", async ({ launch }) => {
  const { operator } = await launch();
  await start(operator, "Worship service");
  await operator.getByLabel("Name of this service").fill("Week 1");
  await button(operator, "All services").click();
  await button(operator, "Copy Week 1").click();
  await expect(operator.getByLabel("Name of this service")).toHaveValue("Week 1 (copy)");
  await operator.getByLabel("Name of this service").fill("Week 2");
  await button(operator, "All services").click();
  const saved = operator.getByRole("list", { name: "Saved services" });
  await expect(saved.getByRole("listitem")).toHaveCount(2);
  await button(operator, "Delete Week 1").click();
  await expect(saved.getByRole("listitem")).toHaveCount(1);
  await button(operator, "Undo").click();
  await expect(saved.getByRole("listitem")).toHaveCount(2);
});

test("an empty service that nobody named does not fill the list", async ({ launch }) => {
  const { operator } = await launch();
  await start(operator, "Worship service");
  await button(operator, "All services").click();
  await start(operator, "Blank");
  await button(operator, "All services").click();
  const saved = operator.getByRole("list", { name: "Saved services" });
  await expect(saved.getByRole("listitem")).toHaveCount(1);
  await start(operator, "Blank");
  await operator.getByLabel("Name of this service").fill("Easter");
  await button(operator, "All services").click();
  await expect(saved.getByRole("listitem")).toHaveCount(2);
  await expect(saved).toContainText("Easter");
});

test("an Adventist church starts with its own order", async ({ launch }) => {
  const { operator } = await launch();
  await button(operator, "Settings").click();
  await operator.getByLabel("Church", { exact: true }).selectOption("Seventh-day Adventist");
  await start(operator, "Sabbath School");
  await expect(part(operator, "Lesson study")).toBeVisible();
});

test("the service screen is accessible and fits a small window", async ({ launch }) => {
  const { electron, operator } = await launch();
  await start(operator, "Worship service");
  await part(operator, "Opening song").click();
  expect(await accessibilityProblems(operator)).toEqual([]);
  await electron.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(800, 500),
  );
  await expect(button(operator, "Go Live")).toBeInViewport({ ratio: 1 });
  await expect(button(operator, "Settings")).toBeInViewport({ ratio: 1 });
  await expect(part(operator, "Opening song")).toBeInViewport();
  const sideways = await operator.evaluate(() => document.body.scrollWidth - innerWidth);
  expect(sideways).toBeLessThanOrEqual(0);
});

test("the hymn of last week is replaced, and emptying a part can be undone", async ({ launch }) => {
  const { operator } = await launch();
  await start(operator, "Worship service");
  await part(operator, "Opening song").click();
  await add(operator, "blessed assurance");
  await button(operator, "Empty").click();
  await expect(part(operator, /Opening song.*Blessed/)).toHaveCount(0);
  await button(operator, "Undo").click();
  await expect(part(operator, /Opening song.*Blessed/)).toBeVisible();
  await part(operator, "Opening song").click();
  await button(operator, "Empty").click();
  await add(operator, "amazing grace");
  await expect(part(operator, /Opening song.*Amazing Grace/)).toBeVisible();
  await expect(parts(operator).getByRole("listitem")).toHaveCount(9);
});

test("the chosen part stays in sight in a small window", async ({ launch }) => {
  const { electron, operator } = await launch();
  await start(operator, "Worship service");
  await electron.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(800, 500),
  );
  await part(operator, "Welcome").click();
  for (const name of ["Opening song", "Prayer", "Scripture reading", "Songs of praise"]) {
    await button(operator, "Next part").click();
    await expect(operator.getByRole("heading", { name })).toBeVisible();
    await expect(part(operator, name)).toBeInViewport({ ratio: 1 });
  }
});
