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

test("a part is filled right where it is", async ({ launch }) => {
  const { operator } = await launch();
  await start(operator, "Worship service");
  await expect(operator.getByText("Click a part, then search for what it shows.")).toBeVisible();
  await part(operator, "Opening song").click();
  const box = operator.getByRole("combobox", { name: "What does “Opening song” show?" });
  await expect(box).toBeFocused();
  await operator.keyboard.type("blessed assurance");
  await operator.keyboard.press("Enter");
  await expect(part(operator, /Opening song.*Blessed Assurance/)).toBeVisible();
  await expect(operator.getByTestId("preview")).toContainText("Blessed assurance");
  await expect(operator.getByText("Click a part, then search for what it shows.")).toBeHidden();

  await part(operator, "Scripture reading").click();
  await operator.keyboard.type("john 3 16-18");
  await operator
    .getByRole("option", { name: /John 3:16/ })
    .first()
    .click();
  await expect(part(operator, /Scripture reading.*John 3:16–18/)).toBeVisible();
  await expect(operator.getByTestId("preview")).toContainText("For God so loved the world");

  await part(operator, "Welcome").click();
  await operator.keyboard.type("Happy Sabbath, everyone");
  await operator.getByRole("option", { name: /Show these words/ }).click();
  await expect(operator.getByTestId("preview")).toContainText("Happy Sabbath, everyone");

  // Another choice takes the place of the first one, and can be undone.
  await part(operator, /Opening song/).click();
  await operator
    .getByRole("combobox", { name: "What does “Opening song” show?" })
    .fill("be still my soul");
  await operator.getByRole("option", { name: /Be Still, My Soul/ }).click();
  await expect(operator.getByTestId("preview")).toContainText("Be still, my soul");
  await button(operator, "Undo").click();
  await expect(part(operator, /Opening song.*Blessed Assurance/)).toBeVisible();
});

test("a double click on an empty part keeps the search box, and what is found is not numbered", async ({
  launch,
}) => {
  const { operator } = await launch();
  await start(operator, "Worship service");
  await part(operator, "Opening song").dblclick();
  await expect(
    operator.getByRole("combobox", { name: "What does “Opening song” show?" }),
  ).toBeFocused();
  await operator.keyboard.type("blessed assurance");
  // Otherwise the parts after this one would get other numbers.
  await expect(parts(operator).getByRole("option").first()).toHaveCSS("counter-increment", "none");
});

test("a part can be filled in a small window, and stays in sight", async ({ launch }) => {
  const { electron, operator } = await launch();
  await start(operator, "Worship service");
  await electron.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(800, 500),
  );
  await part(operator, "Scripture reading").click();
  await operator.keyboard.type("john 3");
  const found = parts(operator).getByRole("option");
  await expect(found.nth(0)).toBeInViewport({ ratio: 0.95 });
  await expect(found.nth(1)).toBeInViewport({ ratio: 0.95 });
  await expect(
    operator.getByRole("combobox", { name: "What does “Scripture reading” show?" }),
  ).toBeInViewport({ ratio: 0.95 });
  await operator.keyboard.press("Enter");
  await expect(part(operator, /Scripture reading.*John 3/)).toBeInViewport({ ratio: 0.95 });
});

test("while the church is watching, a click on a part never takes the keys away", async ({
  launch,
}) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await start(operator, "Worship service");
  await part(operator, "Opening song").click();
  await operator.keyboard.type("blessed assurance");
  await operator.keyboard.press("Enter");
  await expect(operator.getByTestId("preview")).toContainText("Blessed assurance");
  await button(operator, "Go Live").click();
  await expect(words(output)).toContainText("Blessed assurance");
  const first = await words(output).textContent();
  await part(operator, "Prayer").click();
  await operator.keyboard.press("ArrowRight");
  await expect(words(output)).not.toHaveText(first!);
  await operator.keyboard.press("ArrowLeft");
  await expect(words(output)).toHaveText(first!);
  // A clicker also works while a name is being typed.
  await operator.getByLabel("Name of this part").fill("Prayer for the sick");
  await operator.keyboard.press("PageDown");
  await expect(words(output)).not.toHaveText(first!);
  await operator.keyboard.press("PageUp");
  await operator.getByLabel("Add a part").fill("Thanks");
  await operator.getByLabel("Add a part").press("Enter");
  await operator.keyboard.press("ArrowRight");
  await expect(words(output)).not.toHaveText(first!);
});

test("letters typed after a click on a part never reach the church", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await start(operator, "Worship service");
  await part(operator, "Opening song").click();
  await operator.keyboard.type("blessed assurance");
  await operator.keyboard.press("Enter");
  await expect(operator.getByTestId("preview")).toContainText("Blessed assurance");
  // The next Enter comes by mistake, right after the one that chose the hymn.
  await operator.keyboard.press("Enter");
  await operator.waitForTimeout(300);
  await expect(output.getByTestId("slide")).toHaveCount(0);
  await operator.waitForTimeout(700);
  await operator.keyboard.press("Enter");
  await expect(words(output)).toContainText("Blessed assurance");
  const first = await words(output).textContent();

  await part(operator, "Closing song").click();
  await operator.keyboard.type("blessed be the name");
  await expect(
    operator.getByRole("combobox", { name: "What does “Closing song” show?" }),
  ).toHaveValue("blessed be the name");
  await expect(words(output)).toHaveText(first!);
  await expect(words(output)).toBeVisible();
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
  await button(operator, "Remove this part").click();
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
  await button(operator, "New or open").click();
  await button(operator, "Copy Week 1").click();
  await expect(operator.getByLabel("Name of this service")).toHaveValue("Week 1 (copy)");
  await operator.getByLabel("Name of this service").fill("Week 2");
  await button(operator, "New or open").click();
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
  await button(operator, "New or open").click();
  await start(operator, "Blank");
  await button(operator, "New or open").click();
  const saved = operator.getByRole("list", { name: "Saved services" });
  await expect(saved.getByRole("listitem")).toHaveCount(1);
  await start(operator, "Blank");
  await operator.getByLabel("Name of this service").fill("Easter");
  await button(operator, "New or open").click();
  await expect(saved.getByRole("listitem")).toHaveCount(2);
  await expect(saved).toContainText("Easter");
});

test("undo never puts a part of one service into another", async ({ launch }) => {
  const { operator } = await launch();
  await start(operator, "Worship service");
  await part(operator, "Offering").click();
  await button(operator, "Remove this part").click();
  await expect(button(operator, "Undo")).toBeVisible();
  await button(operator, "New or open").click();
  await button(operator, "Blank").click();
  await expect(operator.getByLabel("Name of this service")).toBeVisible();
  await expect(button(operator, "Undo")).toHaveCount(0);
  await expect(parts(operator).getByRole("listitem")).toHaveCount(0);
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
  await button(operator, "Empty this part").click();
  await expect(part(operator, /Opening song.*Blessed/)).toHaveCount(0);
  await button(operator, "Undo").click();
  await expect(part(operator, /Opening song.*Blessed/)).toBeVisible();
  await part(operator, "Opening song").click();
  await button(operator, "Empty this part").click();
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

test("new slides go from the editor into the service, once", async ({ launch }) => {
  const { electron, operator } = await launch();
  await start(operator, "Worship service");
  await part(operator, "Welcome").click();
  await button(operator, "Find").click();
  await button(operator, "New slides").click();
  await operator.getByRole("button", { name: /Announcements/ }).click();
  await button(operator, "Use this template").click();
  await operator.getByRole("textbox", { name: "Name", exact: true }).fill("News of the week");
  await electron.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(800, 500),
  );
  await expect(button(operator, "Add to service")).toBeInViewport({ ratio: 1 });
  await expect(button(operator, "Go Live with notes").first()).toBeInViewport({ ratio: 1 });
  await button(operator, "Add to service").click();
  await expect(part(operator, /Welcome.*News of the week/)).toBeVisible();
  await expect(operator.getByTestId("preview")).toContainText("Announcements");

  // They are in the service now, so the same button only leads back to them.
  await button(operator, "Edit slides").click();
  await expect(operator.getByRole("textbox", { name: "Name", exact: true })).toHaveValue(
    "News of the week",
  );
  await button(operator, "Show in service").click();
  await expect(part(operator, /Welcome.*News of the week/)).toHaveAttribute("aria-pressed", "true");
  await expect(parts(operator).getByRole("listitem")).toHaveCount(9);
});

test("empty slides cannot go into the service", async ({ launch }) => {
  const { operator } = await launch();
  await button(operator, "New slides").click();
  await operator.getByRole("button", { name: /^Blank/ }).click();
  await expect(button(operator, "Add to service")).toBeDisabled();
});
