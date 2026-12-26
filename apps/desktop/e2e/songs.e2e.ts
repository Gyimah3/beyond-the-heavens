import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import type { ElectronApplication, Page } from "@playwright/test";
import { enterWorship, openOutput, show, stop, test, words } from "./app";

const search = (page: Page) => page.getByLabel("Search songs");
const option = (page: Page, name: string | RegExp) =>
  page.locator("#results").getByRole("option", { name }).first();
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Answers the next file question without a window. */
const answerDialog = (electron: ElectronApplication, filePaths: string[]) =>
  electron.evaluate(({ dialog }, paths) => {
    dialog.showOpenDialog = () =>
      Promise.resolve({ canceled: paths.length === 0, filePaths: paths });
  }, filePaths);

test("a hymn goes from search to the projector with only the keyboard", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  const text = words(output);

  await operator.locator("body").press("/");
  await expect(search(operator)).toBeFocused();
  await operator.keyboard.type("blesed asurance");
  await operator.keyboard.press("Enter");
  await expect(operator.getByTestId("preview")).toContainText("foretaste of glory");
  await expect(text).toHaveCount(0);

  await operator.keyboard.press("Enter");
  await expect(text).toContainText("foretaste of glory");
  await expect(search(operator)).not.toBeFocused();
  await operator.keyboard.press("ArrowRight");
  await expect(text).toContainText("This is my story");
  // Four lines in the hymnal are four lines on the screen.
  const lines = await text.evaluate(
    (element) => element.clientHeight / parseFloat(getComputedStyle(element).lineHeight),
  );
  expect(Math.round(lines)).toBe(4);
});

test("a number says which hymnal it is from", async ({ launch }) => {
  const { operator } = await launch();
  const note = operator.getByText("Numbers here are from Christ in Song and SDA Hymnal.");
  await search(operator).fill("1");
  await expect(note).toBeVisible();
  await search(operator).fill("a clean heart");
  await expect(operator.getByRole("listbox").getByRole("option").first()).toContainText(
    "Christ in Song",
  );
  await expect(note).toHaveCount(0);
});

test("a hymn that is missing is never mixed up with another hymn of that number", async ({
  launch,
}) => {
  const { operator } = await launch();
  await button(operator, "Settings").click();
  await operator.getByLabel("Church", { exact: true }).selectOption("Seventh-day Adventist");
  await button(operator, "Find").click();
  await search(operator).fill("1");
  await expect(option(operator, "")).toContainText("Praise to the Lord");
  await search(operator).fill("3");
  const missing = /SDA Hymnal 3 is not in the app yet/;
  await expect(operator.getByText(missing)).toBeVisible();

  await button(operator, "Service").click();
  await button(operator, "Sabbath School").click();
  await operator.getByRole("button", { name: "Opening song" }).click();
  await operator.keyboard.type("3");
  await expect(operator.getByText(missing)).toBeVisible();
});

test("a clicker still moves the slides while the cursor is in the search box", async ({
  launch,
}) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(app.operator, "one\n\ntwo");
  await search(app.operator).fill("grace");
  await search(app.operator).press("PageDown");
  await expect(words(output)).toHaveText("two");
  await expect(option(app.operator, /Grace/)).toBeVisible();
  await expect(words(output)).toHaveText("two");
});

test("a new song is previewed while typing, saved, found and still there next time", async ({
  launch,
}) => {
  const first = await launch();
  const { operator } = first;
  const output = await openOutput(first);
  await button(operator, "New song").click();
  await operator.getByLabel("Words").fill("River one\n\nChorus\nSing now\n\nRiver two");
  await expect(operator.getByRole("list", { name: "Slides" }).getByRole("listitem")).toHaveCount(4);
  await operator.getByLabel("Title").fill("River of Light");
  await button(operator, "Save").click();
  await button(operator, "Go Live").click();
  await expect(words(output)).toHaveText("River one");
  await stop(first.electron);

  const second = await launch();
  await expect(option(second.operator, "")).toContainText("River of Light");
  await search(second.operator).fill("sing now river");
  await expect(option(second.operator, "")).toContainText("River of Light");
});

test("editing a live song does not change the projector", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await search(operator).fill("amazing grace");
  await option(operator, "Amazing Grace").click();
  await button(operator, "Go Live").click();
  await expect(words(output)).toContainText("Amazing grace!");

  await button(operator, "Edit song").click();
  await operator.getByLabel("Words").fill("Changed words");
  await expect(operator.getByTestId("preview")).toContainText("Changed words");
  await button(operator, "Cancel").click();
  await button(operator, "Discard changes").click();
  await expect(operator.getByTestId("preview")).toContainText("Amazing grace!");
  await button(operator, "Edit song").click();
  await operator.getByLabel("Words").fill("Changed words");
  await button(operator, "Save").click();
  await expect(operator.getByTestId("preview")).toContainText("Changed words");
  await expect(words(output)).toContainText("Amazing grace!");
});

test("a deleted song can be brought back", async ({ launch }) => {
  const { operator } = await launch();
  await search(operator).fill("blessed quietness");
  await option(operator, /Blessed Quietness/).click();
  await button(operator, "Edit song").click();
  await operator.getByText("More details").click();
  await button(operator, "Delete song").click();
  await expect(option(operator, /Blessed Quietness/)).toHaveCount(0);
  await button(operator, "Undo").click();
  await expect(option(operator, /Blessed Quietness/)).toBeVisible();
});

test("the church's own hymnal comes first, and the choice is kept", async ({ launch }) => {
  const first = await launch();
  await search(first.operator).fill("holy holy holy");
  await expect(option(first.operator, "")).not.toContainText("Christ in Song");
  await button(first.operator, "Settings").click();
  await first.operator.getByLabel("Church", { exact: true }).selectOption("Seventh-day Adventist");
  await button(first.operator, "Find").click();
  await expect(option(first.operator, "")).toContainText("SDA Hymnal 73, Christ in Song 327");
  await stop(first.electron);
  const second = await launch();
  await search(second.operator).fill("holy holy holy");
  await expect(option(second.operator, "")).toContainText("Christ in Song 327");
});

test("a look and the lines on a slide change the next song, not the live one", async ({
  launch,
}) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await search(operator).fill("205");
  await option(operator, /Blessed Assurance/).click();
  await button(operator, "Go Live").click();
  const slide = output.locator(".backdrop").last();
  await expect(slide).toHaveCSS("background-color", "rgb(10, 22, 50)");

  await operator.getByRole("button", { name: "Theme", exact: true }).click();
  await button(operator, "Plain black").click();
  await button(operator, "Settings").click();
  await operator.getByLabel("Most lines on a slide").selectOption("2");
  await expect(operator.getByRole("list", { name: "Slides" }).getByRole("listitem")).toHaveCount(
    12,
  );
  await expect(slide).toHaveCSS("background-color", "rgb(10, 22, 50)");
  await button(operator, "Go Live").click();
  await expect(slide).toHaveCSS("background-color", "rgb(0, 0, 0)");
});

test("songs come in from files and go out again", async ({ folder, launch }) => {
  const { electron, operator } = await launch();
  const files = join(folder, "files");
  mkdirSync(files);
  const good = join(files, "good.xml");
  const bad = join(files, "bad.xml");
  writeFileSync(
    good,
    '<song xmlns="http://openlyrics.info/namespace/2009/song"><properties><titles><title>River File</title></titles></properties><lyrics><verse name="v1"><lines>one<br/>two</lines></verse></lyrics></song>',
  );
  writeFileSync(bad, "no song");
  await button(operator, "Settings").click();
  await answerDialog(electron, []);
  await button(operator, "Import songs").click();
  await answerDialog(electron, [good, bad]);
  await button(operator, "Import songs").click();
  await expect(operator.getByText("1 song added. Could not read bad.xml.")).toBeVisible();
  await button(operator, "Import songs").click();
  await expect(operator.getByText("0 songs added. 1 already here.")).toBeVisible();

  await answerDialog(electron, [files]);
  await button(operator, "Export all songs").click();
  await expect(operator.getByText("1193 songs exported.")).toBeVisible();
  const exported = join(
    files,
    readdirSync(files).find((name) => name.startsWith("Beyond"))!,
  );
  expect(readFileSync(join(exported, "River File.xml"), "utf8")).toContain("one<br/>two");
});

test("the letters stay the same size through a whole hymn", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await search(operator).fill("It Is Well");
  await option(operator, /^It Is Well/).click();
  const cards = operator.getByRole("list", { name: "Slides" }).getByRole("button");
  await expect(cards.nth(3)).toBeVisible();
  const sizes = new Set<string>();
  for (const card of await cards.all()) {
    await card.dblclick();
    const text = words(output).last();
    await expect(card).toHaveAttribute("data-live", "true");
    const first = (await card.locator("span").innerText()).split("\n").at(-1)!;
    await expect(text).toContainText(first);
    sizes.add(await text.evaluate((e) => e.style.fontSize));
    // The size that all of them share still leaves every word on the screen.
    const isCut = await text.evaluate((e) => {
      const room = e.closest(".screen")!.getBoundingClientRect();
      const { left, right, top, bottom } = e.getBoundingClientRect();
      return left < room.left || right > room.right || top < room.top || bottom > room.bottom;
    });
    expect(isCut).toBe(false);
  }
  expect([...sizes]).toHaveLength(1);
});

test("the cards of the slides can be larger, and stay so", async ({ launch }) => {
  const { operator } = await launch();
  const cards = operator.getByRole("list", { name: "Slides" }).getByRole("button");
  const open = async () => {
    await search(operator).fill("It Is Well");
    await option(operator, /^It Is Well/).click();
    await expect(cards.first()).toBeVisible();
  };
  const width = async () => (await cards.first().boundingBox())!.width;
  await open();
  const usual = await width();
  // It takes no room from the two screens, which stay beside each other.
  const [preview, live] = await Promise.all(
    ["preview", "live"].map(async (id) => (await operator.getByTestId(id).boundingBox())!),
  );
  expect(live!.y).toBe(preview!.y);
  expect(live!.x).toBeGreaterThan(preview!.x + preview!.width);
  await button(operator, "Larger cards").click();
  await button(operator, "Larger cards").click();
  await expect.poll(width).toBeGreaterThan(usual * 1.2);
  // Nobody has to guess how a verse goes on.
  const isCut = () =>
    cards.first().evaluate((e) => {
      const text = e.querySelector("span")!;
      return text.scrollHeight > text.clientHeight + 1;
    });
  expect(await isCut()).toBe(false);
  const larger = await width();
  // The keys still move the slides after a click on the button.
  await button(operator, "Go Live").click();
  await button(operator, "Larger cards").click();
  await button(operator, "Smaller cards").click();
  await operator.keyboard.press("ArrowRight");
  await expect(cards.nth(1)).toHaveAttribute("data-live", "true");
  await operator.reload();
  await enterWorship(operator);
  await open();
  await expect.poll(width).toBeCloseTo(larger, 0);
  while (await button(operator, "Smaller cards").isEnabled())
    await button(operator, "Smaller cards").click();
  await expect.poll(width).toBeLessThan(usual * 1.01);
});
