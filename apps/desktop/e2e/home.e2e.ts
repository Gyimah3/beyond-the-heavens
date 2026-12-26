import { join } from "node:path";
import { expect } from "@playwright/test";
import type { ElectronApplication, Page } from "@playwright/test";
import { accessibilityProblems, enterWorship, openOutput, show, stop, test, words } from "./app";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { name });
const preview = (page: Page) => page.getByTestId("preview");
const greets = /^Good (morning|afternoon|evening)/;

async function quit(electron: ElectronApplication): Promise<void> {
  const closed = electron.waitForEvent("close");
  await electron.evaluate(({ app }) => app.quit()).catch(() => undefined);
  await closed;
}

async function setSize({ electron, operator }: { electron: ElectronApplication; operator: Page }) {
  await electron.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setContentSize(800, 500);
  });
  await expect.poll(() => operator.evaluate(() => innerWidth)).toBe(800);
}

test("the first time, a church tells who it is and picks a look", async ({ launch }) => {
  const first = await launch("stay");
  const page = first.operator;
  await expect(heading(page, "Which church is this for?")).toBeVisible();
  await expect(page.getByLabel("Any church")).toBeChecked();
  await page.getByLabel("Seventh-day Adventist").check();
  await page.keyboard.press("Enter");

  await expect(heading(page, "Where is your church?")).toBeVisible();
  await expect(page.getByLabel("Country")).toBeFocused();
  await page.getByLabel("Country").selectOption("Ghana");
  await page.getByLabel("Main language").selectOption("Asante Twi");
  await expect(page.getByLabel("Asante Twi", { exact: true })).toHaveCount(0);
  await page.getByLabel("English", { exact: true }).check();
  await button(page, "Next").click();

  await expect(page.getByLabel("Name of your church")).toBeFocused();
  await page.keyboard.type("Grace Church");
  await page
    .locator("input[type=file]")
    .setInputFiles(join(import.meta.dirname, "../build/icon.png"));
  await expect(page.locator("img[data-own]")).toBeVisible();
  await page.getByLabel("Name of your church").press("Enter");

  await button(page, "Sunrise").click();
  await expect(button(page, "Sunrise")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Finish").click();
  await expect(heading(page, /, Grace Church$/)).toBeVisible();
  const logo = page.locator(".greeting img");
  await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).not.toBe(0);

  await quit(first.electron);
  const { operator } = await launch("stay");
  await expect(heading(operator, /, Grace Church$/)).toBeVisible();
  await button(operator, "Settings").click();
  await expect(operator.getByLabel("Church", { exact: true })).toHaveValue("seventh-day-adventist");
  await expect(operator.getByLabel("Name of your church")).toHaveValue("Grace Church");
  await expect(operator.getByLabel("Country")).toHaveValue("GH");
  await expect(operator.getByLabel("Main language")).toHaveValue("Asante Twi");
  await expect(operator.getByLabel("English", { exact: true })).toBeChecked();
});

test("the welcome can go back, and can be skipped", async ({ launch }) => {
  const { operator } = await launch("stay");
  await button(operator, "Next").click();
  await button(operator, "Back").click();
  await expect(heading(operator, "Which church is this for?")).toBeVisible();
  await button(operator, "Skip").click();
  await expect(heading(operator, greets)).toBeVisible();
  await operator.reload();
  await expect(heading(operator, greets)).toBeVisible();
});

test("home leads to every task and Home leads back, with one key or click", async ({ launch }) => {
  const { operator } = await launch("stay");
  await button(operator, "Skip").click();
  await operator.keyboard.press("Enter");
  await expect(operator.getByLabel("Search songs")).toBeVisible();
  for (const [task, shown] of [
    ["Show a quick text", "Text to show"],
    ["Add a song", "Title"],
  ] as const) {
    await button(operator, "Home").click();
    await button(operator, task).click();
    await expect(operator.getByLabel(shown, { exact: true })).toBeVisible();
  }
  await button(operator, "Home").click();
  await button(operator, "Choose a theme").click();
  await expect(button(operator, "River")).toBeVisible();
  await button(operator, "Home").click();
  await operator.keyboard.press("/");
  await expect(operator.getByLabel("Search songs")).toBeFocused();
});

test("going home never throws away a song that is not saved", async ({ launch }) => {
  const { operator } = await launch();
  await button(operator, "New song").click();
  await operator.getByLabel("Title", { exact: true }).fill("River of Light");
  await button(operator, "Home").click();
  await button(operator, "Choose a theme").click();
  await expect(operator.getByLabel("Title", { exact: true })).toHaveValue("River of Light");
  await expect(operator.getByText("Save or cancel this first")).toBeVisible();
});

test("two quick presses of Enter on home do not go live", async ({ launch }) => {
  const { electron, operator } = await launch();
  await operator.getByRole("button", { name: "Quick text" }).click();
  await operator.getByLabel("Text to show").fill("not yet");
  await button(operator, "Home").click();
  await operator.keyboard.press("Enter");
  await operator.keyboard.press("Enter");
  await expect(operator.getByLabel("Text to show")).toBeVisible();
  await expect(operator.getByTestId("live")).toContainText("Nothing is showing yet");
  await stop(electron);
});

test("later parts of the suite are named, but are not buttons", async ({ launch }) => {
  const { operator } = await launch("stay");
  await button(operator, "Skip").click();
  await expect(operator.getByText("Coming later", { exact: true })).toHaveCount(2);
  for (const name of ["Bible & Prayer", "Church management"]) {
    await expect(operator.getByText(name, { exact: true })).toBeVisible();
    await expect(button(operator, name)).toHaveCount(0);
  }
});

test("songs used lately open from home and from the empty worship screen", async ({ launch }) => {
  const { operator } = await launch();
  const recent = operator.getByRole("list", { name: "Used lately" });
  await expect(recent).toHaveCount(0);
  await expect(operator.getByText("Look at it in the Preview")).toBeVisible();
  await operator.getByLabel("Search songs").fill("it is well");
  await operator.locator(".results [role=option]").first().click();
  await expect(operator.getByText("Look at it in the Preview")).toBeHidden();
  await button(operator, "Go Live").click();
  await expect(operator.getByTestId("live")).toContainText("peace");
  await button(operator, "Home").click();
  await recent.getByRole("button").first().click();
  await expect(words(preview(operator))).toContainText("peace");

  await operator.reload();
  await expect(operator.getByLabel("Search songs")).toBeVisible();
  await expect(recent.getByRole("button")).toHaveCount(1);
  await recent.getByRole("button").first().click();
  await expect(words(preview(operator))).toContainText("peace");
});

test("on home the church still sees what is live, and a clicker still works", async ({
  launch,
}) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(app.operator, "one\n\ntwo");
  await expect(words(output)).toHaveText("one");
  await button(app.operator, "Home").click();
  await expect(app.operator.getByText("On the screen now")).toBeVisible();
  await expect(words(output)).toHaveText("one");
  await app.operator.keyboard.press("PageDown");
  await expect(words(output)).toHaveText("two");
  await button(app.operator, "Back to worship").click();
  await expect(app.operator.getByTestId("live")).toContainText("two");
});

test("after a power cut in a service it opens ready to go on, otherwise at home", async ({
  launch,
}) => {
  const first = await launch();
  await show(first.operator, "Amazing grace");
  await expect(first.operator.getByTestId("live")).toContainText("Amazing grace");
  await stop(first.electron);

  const second = await launch("stay");
  await expect(second.operator.getByLabel("Text to show")).toBeVisible();
  await quit(second.electron);

  const third = await launch("stay");
  await expect(heading(third.operator, greets)).toBeVisible();
});

test("welcome, home and settings are accessible and fit a small window", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await setSize(app);
  const check = async (visible: string) => {
    await expect(button(operator, visible)).toBeInViewport({ ratio: 1 });
    expect(await accessibilityProblems(operator)).toEqual([]);
    const sideways = () =>
      operator.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await sideways()).toBe(0);
  };
  await check("Next");
  await button(operator, "Next").click();
  await check("Next");
  await button(operator, "Next").click();
  await check("Next");
  await button(operator, "Next").click();
  await check("Finish");
  await button(operator, "Finish").click();
  await check("Start");
  await button(operator, "Light mode").click();
  await check("Start");
  await button(operator, "Settings").click();
  await check("Home");
  await button(operator, "Home").click();
  await enterWorship(operator);
  await check("Home");
});

test("the languages of a church decide which Bible and which hymnal come first", async ({
  launch,
}) => {
  const { operator } = await launch();
  await button(operator, "Settings").click();
  await operator.getByLabel("Church", { exact: true }).selectOption("Seventh-day Adventist");
  await operator.getByLabel("Country").selectOption("Ghana");
  await operator.getByLabel("Main language").selectOption("Ewe");
  await button(operator, "Find").click();
  const search = operator.getByLabel("Search songs and the Bible");
  await search.fill("ng 5");
  await expect(operator.getByText(/^Ewe SDA Hymnal ng 5 is not in the app yet/)).toBeVisible();
  await search.fill("john 3 16");
  await expect(operator.getByLabel("Bible version")).toHaveValue("ewe");
  const versions = operator.getByLabel("Bible version").locator("option");
  await expect(versions.first()).toHaveText(/Ewe/);
  await search.press("Enter");
  await expect(preview(operator)).toContainText("Yohanes 3:16");

  // Then a hymn that the church adds can have its number from the right book.
  await button(operator, "New song").click();
  await operator.getByText("More details").click();
  const hymnal = operator.getByLabel("Hymnal", { exact: true });
  const id = await hymnal.getAttribute("list");
  const offered = operator.locator(`#${id} option`);
  await expect(offered.first()).toHaveAttribute("value", "Ewe SDA Hymnal");
});

test("the settings never cover each other", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await setSize(app);
  const covered = () =>
    operator.locator(".settings").evaluate((panel) => {
      const boxes = [...panel.querySelectorAll("select, input[type=text], button, .thumbnail")]
        .map((one) => one.getBoundingClientRect())
        .filter(({ height }) => height > 0);
      return boxes.some((a, at) =>
        boxes
          .slice(at + 1)
          .some(
            (b) =>
              a.top < b.bottom - 1 &&
              b.top < a.bottom - 1 &&
              a.left < b.right - 1 &&
              b.left < a.right - 1,
          ),
      );
    });
  await button(operator, "Settings").click();
  await expect(operator.getByLabel("Main language")).toBeVisible();
  expect(await covered()).toBe(false);
  await button(operator, "Home").click();
  await button(operator, "Settings").click();
  await expect(operator.getByLabel("Main language")).toBeVisible();
  expect(await covered()).toBe(false);
});
