import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { accessibilityProblems, enterWorship, openOutput, show, stop, test, words } from "./app";
import type { RunningApp } from "./app";
import { pretend } from "./screens";

const button = (on: Page | Locator, name: string | RegExp) =>
  on.getByRole("button", { name, exact: typeof name === "string" });
const panel = (page: Page) => page.getByRole("region", { name: "Screens" });
const screenCard = (page: Page, name: string) => panel(page).getByRole("group", { name });

async function openHymn(operator: Page): Promise<void> {
  await operator.getByLabel("Search songs").fill("It Is Well");
  await operator
    .locator("#results")
    .getByRole("option", { name: /^It Is Well/ })
    .first()
    .click();
  await button(operator, "Go Live").click();
}

/** Adds a screen that is a window, as someone does who wants to try it at home. */
async function addScreen({ electron, operator }: RunningApp, name: string): Promise<Page> {
  const isOpen = await panel(operator).isVisible();
  if (!isOpen) await button(operator, "Screens").click();
  const cards = panel(operator).locator("fieldset.screen-card");
  const before = await cards.count();
  await button(panel(operator), "Add a screen").click();
  await expect(cards).toHaveCount(before + 1);
  const opening = electron.waitForEvent("window");
  const last = cards.last();
  await last.getByLabel("Shown on").selectOption("window");
  const page = await opening;
  await last.getByLabel("Name").fill(name);
  await expect(screenCard(operator, name)).toBeVisible();
  return page;
}

const outputs = (electron: RunningApp["electron"]) =>
  electron.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .filter((w) => w.isVisible() && w.getTitle().startsWith("Beyond Worship: "))
      .map((w) => ({ title: w.getTitle().slice(16), x: w.getBounds().x }))
      .toSorted((a, b) => a.x - b.x),
  );

test("the choir reads what comes next, while the church sees only the slide", async ({
  launch,
}) => {
  const app = await launch();
  const { operator } = app;
  const front = await openOutput(app);
  const choir = await addScreen(app, "Choir");
  await button(screenCard(operator, "Choir"), /^Stage/).click();
  await openHymn(operator);
  await expect(words(front)).toContainText("When peace");
  // The operator sees the very same screen, only smaller.
  await button(operator, "Screens").click();
  const leftOf = (page: Page) =>
    page
      .getByTestId("stage-next")
      .getByTestId("stage-text")
      .evaluate((e) => {
        const all = e.closest(".stage-screen")!.getBoundingClientRect();
        return (e.getBoundingClientRect().left - all.left) / all.width;
      });
  expect(await leftOf(operator)).toBeCloseTo(await leftOf(choir), 1);
  await expect(choir.getByTestId("stage-now")).toContainText("When peace");
  await expect(choir.getByTestId("stage-next")).toContainText("with my soul");
  await expect(choir.getByTestId("stage-clock")).toHaveText(/\d{1,2}:\d\d/);
  await operator.locator("body").press("ArrowRight");
  await expect(choir.getByTestId("stage-now")).toContainText("with my soul");
  await expect(choir.getByTestId("stage-next")).toContainText("Satan");
  // The choir still sees its words when the church does not.
  await button(operator, "Black").click();
  await expect(choir.getByTestId("stage-now")).toContainText("with my soul");
  await expect(choir.getByText("The church sees black")).toBeVisible();
  await expect(words(front)).toHaveCount(0);
  await expect(front.getByTestId("stage-now")).toHaveCount(0);
});

test("the lobby keeps its own slides, whatever happens in front", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await button(operator, "New slides").click();
  await operator.getByRole("button", { name: /^Announcements/ }).click();
  await button(operator, "Use this template").click();
  await button(operator, "Back").click();
  const front = await openOutput(app);
  const lobby = await addScreen(app, "Lobby");
  const card = screenCard(operator, "Lobby");
  await button(card, /^Its own slides/).click();
  await card.getByLabel("Slides").selectOption({ index: 1 });
  await card.getByLabel("Seconds for each slide").fill("3");
  const page = lobby.locator('.layer[aria-hidden="false"]').getByTestId("page").last();
  await expect(page).toBeVisible();
  const first = await page.innerText();
  await openHymn(operator);
  await expect(words(front)).toContainText("When peace");
  await button(operator, "Black").click();
  await expect(page).toBeVisible();
  await expect(lobby.getByText("When peace")).toHaveCount(0);
  // They go round by themselves.
  await expect.poll(() => page.innerText(), { timeout: 10_000 }).not.toBe(first);
});

test("another theme for one screen leaves the projector as it is", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const front = await openOutput(app);
  const side = await addScreen(app, "Side");
  const card = screenCard(operator, "Side");
  await show(operator, "Holy, holy, holy");
  await button(operator, "Screens").click();
  await button(card, "Change Side").click();
  await button(card, /^Same words/).click();
  await card.getByLabel("Theme").selectOption({ label: "Aurora" });
  await expect(words(side)).toHaveText("Holy, holy, holy");
  await expect(side.locator(".backdrop img")).toBeVisible();
  await expect(words(front)).toHaveText("Holy, holy, holy");
  await expect(front.locator(".backdrop img")).toHaveCount(0);
  await button(operator, "Clear").click();
  await expect(words(side)).toHaveCount(0);
  await button(operator, "Clear").click();
  // A theme that is being changed never reaches the church by itself.
  await card.getByLabel("Theme").selectOption({ index: 0 });
  const transform = () =>
    words(side)
      .last()
      .evaluate((e) => getComputedStyle(e).textTransform);
  await expect(side.locator(".backdrop img")).toHaveCount(0);
  await button(operator, "Theme").click();
  await button(operator, "Customize").click();
  await operator.getByLabel("Capitals").check();
  await button(operator, "Save").click();
  await button(operator, "Screens").click();
  await expect(button(card, "Show the new theme")).toBeVisible();
  expect(await transform()).toBe("none");
  await button(card, "Show the new theme").click();
  await expect.poll(transform).toBe("uppercase");
  await expect(button(card, "Show the new theme")).toHaveCount(0);
});

test("a short message reaches only the screens that were chosen", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const front = await openOutput(app);
  const lobby = await addScreen(app, "Lobby");
  await openHymn(operator);
  await expect(words(front)).toContainText("When peace");
  await button(operator, "Screens").click();
  await panel(operator).getByLabel("Short message").fill("Please move the blue car");
  await panel(operator).getByRole("checkbox", { name: "Projector" }).uncheck();
  // Nothing is seen while it is being written.
  await expect(lobby.getByRole("status")).toHaveCount(0);
  await button(panel(operator), "Show the message").click();
  await expect(lobby.getByRole("status")).toHaveText("Please move the blue car");
  await expect(front.getByRole("status")).toHaveCount(0);
  await expect(button(operator, "A message is showing")).toBeVisible();
  await panel(operator).getByRole("checkbox", { name: "Projector" }).check();
  await button(panel(operator), "Change the message").click();
  await expect(front.getByRole("status")).toHaveText("Please move the blue car");
  await expect(operator.getByTestId("live").getByText("Please move the blue car")).toBeVisible();
  // It never lies on top of the words.
  await expect
    .poll(async () => {
      const line = (await front.getByRole("status").boundingBox())!;
      const text = (await words(front).last().boundingBox())!;
      return text.y + text.height <= line.y;
    })
    .toBe(true);
  await button(panel(operator), "Take it away").click();
  await expect(front.getByRole("status")).toHaveCount(0);
  await expect(lobby.getByRole("status")).toHaveCount(0);
  await expect(words(front)).toContainText("When peace");
});

test("every television has its own place, and finds it again", async ({ launch }) => {
  test.slow();
  const app = await launch();
  const { electron, operator } = app;
  await pretend(electron, { projector: 77, tvs: [88, 89] });
  await operator.locator("header").getByLabel("Projector").selectOption("77");
  await button(operator, "Screens").click();
  // The first free television is taken by itself.
  await button(panel(operator), "Add a screen").click();
  await panel(operator).getByLabel("Name").fill("Lobby");
  const card = screenCard(operator, "Lobby");
  await expect(card.getByLabel("Shown on")).toHaveValue("88");
  await expect(card.getByLabel("Shown on").locator('option[value="77"]')).toBeDisabled();
  await expect
    .poll(async () => (await outputs(electron)).map(({ title }) => title))
    .toEqual(["Projector", "Lobby"]);
  // Its cable is pulled. Its twin stays dark, and the projector goes on.
  await pretend(electron, { projector: 77, tvs: [89] });
  await expect(operator.getByRole("alert")).toContainText("Lobby is not connected");
  await operator.waitForTimeout(1500);
  expect((await outputs(electron)).map(({ title }) => title)).toEqual(["Projector"]);
  await pretend(electron, { projector: 77, tvs: [88, 89] });
  await expect.poll(async () => (await outputs(electron)).length).toBe(2);
  // The projector may take it over. Then the lobby waits for another one.
  await operator.locator("header").getByLabel("Projector").selectOption("88");
  await expect
    .poll(async () => (await outputs(electron)).map(({ title }) => title))
    .toEqual(["Projector"]);
  await expect(card.getByLabel("Shown on")).toHaveValue("off");
  await card.getByLabel("Shown on").selectOption("89");
  await expect.poll(async () => (await outputs(electron)).length).toBe(2);
  await stop(electron);
  const again = await launch();
  await button(again.operator, "Screens").click();
  await expect(screenCard(again.operator, "Lobby")).toBeVisible();
  await pretend(again.electron, { projector: 88, tvs: [89] });
});

test("the screens can be used by everyone, also in a small window", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await addScreen(app, "Choir");
  await addScreen(app, "Lobby");
  expect(await accessibilityProblems(operator)).toEqual([]);
  await operator.setViewportSize({ width: 800, height: 500 });
  await expect(button(operator, "Screens")).toBeInViewport({ ratio: 1 });
  await expect(operator.locator("header").getByLabel("Projector")).toBeInViewport();
  const isWide = await operator.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(isWide).toBe(false);
  await button(screenCard(operator, "Lobby"), "Remove Lobby").click();
  await expect(screenCard(operator, "Lobby")).toHaveCount(0);
  await operator.reload();
  await enterWorship(operator);
  await button(operator, "Screens").click();
  await expect(screenCard(operator, "Choir")).toBeVisible();
});
