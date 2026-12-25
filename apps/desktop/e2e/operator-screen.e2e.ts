import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { accessibilityProblems, enterWorship, openOutput, show, test, words } from "./app";

const live = (page: Page) => page.getByTestId("live");

test("is accessible in both looks, empty and while live", async ({ launch }) => {
  const app = await launch();
  expect(await accessibilityProblems(app.operator)).toEqual([]);
  await openOutput(app);
  await show(app.operator, "one\n\ntwo");
  await expect(live(app.operator)).toContainText("one");
  expect(await accessibilityProblems(app.operator)).toEqual([]);
  await app.operator.getByRole("button", { name: "Light screen" }).click();
  await expect(app.operator.locator("html")).toHaveAttribute("data-look", "daylight");
  expect(await accessibilityProblems(app.operator)).toEqual([]);
});

test("says whether the church can see the live slide", async ({ launch }) => {
  const app = await launch();
  await show(app.operator, "Amazing grace");
  await expect(live(app.operator)).toContainText("Projector is off");
  await openOutput(app);
  await expect(live(app.operator)).toContainText("Showing in a window");
  await app.operator.getByRole("button", { name: "Black", exact: true }).click();
  await expect(live(app.operator)).toContainText("Screen is black");
});

test("marks the slide that is live", async ({ launch }) => {
  const app = await launch();
  await show(app.operator, "one\n\ntwo");
  const slide = (number: number) => app.operator.getByRole("button", { name: `Slide ${number}` });
  await expect(slide(1)).toHaveAccessibleName("Slide 1, live one");
  await app.operator.keyboard.press("ArrowRight");
  await expect(slide(2)).toHaveAccessibleName("Slide 2, live two");
  await expect(slide(1)).toHaveAccessibleName("Slide 1 one");
});

test("remembers the chosen look", async ({ launch }) => {
  const first = await launch();
  await first.operator.getByRole("button", { name: "Light screen" }).click();
  await first.operator.reload();
  await enterWorship(first.operator);
  await expect(first.operator.locator("html")).toHaveAttribute("data-look", "daylight");
});

for (const [width, height] of [
  [800, 500],
  [1366, 768],
] as const) {
  test(`every control is on screen at ${width} by ${height}`, async ({ launch }) => {
    const app = await launch();
    await app.electron.evaluate(
      ({ BrowserWindow }, size) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height);
      },
      { width, height },
    );
    await expect.poll(() => app.operator.evaluate(() => innerWidth)).toBe(width);
    for (const name of ["Previous", "Go Live", "Next", "Black", "Clear", "Logo"]) {
      await expect(app.operator.getByRole("button", { name, exact: true })).toBeInViewport({
        ratio: 1,
      });
    }
    await expect(live(app.operator)).toBeInViewport({ ratio: 1 });
    const sideways = () =>
      app.operator.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await sideways()).toBe(0);
  });
}

test("words fill the screen equally well at every window size", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(
    app.operator,
    "Holy, holy, holy! Merciful and mighty!\nGod in three Persons, blessed Trinity!",
  );
  const text = words(output);
  await expect(text).toBeVisible();
  const shares: number[] = [];
  for (let width = 640; width <= 654; width += 1) {
    await output.setViewportSize({ width, height: Math.round((width * 9) / 16) });
    await output.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    shares.push(await text.evaluate((e) => parseFloat(getComputedStyle(e).fontSize) / innerHeight));
  }
  expect(Math.min(...shares)).toBeGreaterThan(Math.max(...shares) * 0.9);
});

const preview = (page: Page) => page.getByTestId("preview");
const slideButton = (page: Page, number: number) =>
  page.getByRole("button", { name: `Slide ${number}` });

test("warns when the words are live but nobody sees them", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const status = live(operator).getByRole("status");
  await expect(status).toHaveText("Projector is off");
  await expect(status).toHaveAttribute("data-warning", "false");
  await show(operator, "Amazing grace");
  await expect(status).toHaveText("Projector is off. Nobody sees this.");
  await expect(status).toHaveAttribute("data-warning", "true");
  await openOutput(app);
  await expect(status).toHaveText("Showing in a window");
  await expect(status).toHaveAttribute("data-warning", "false");
});

test("the preview follows the slides, so Go Live never jumps back", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await show(operator, "one\n\ntwo\n\nthree\n\nfour");
  await expect(words(output)).toHaveText("one");
  await operator.keyboard.press("ArrowRight");
  await expect(preview(operator)).toContainText("two");
  await operator.getByRole("button", { name: "Go Live" }).click();
  await expect(words(output)).toHaveText("two");
  // What is being prepared stays where it is.
  await slideButton(operator, 4).click();
  await operator.getByRole("button", { name: "Next", exact: true }).click();
  await expect(words(output)).toHaveText("three");
  await expect(preview(operator)).toContainText("four");
});

test("the preview follows even when the next slide comes before the first is drawn", async ({
  launch,
}) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await operator.getByRole("button", { name: "Quick text" }).click();
  await operator.getByLabel("Text to show").fill("one\n\ntwo\n\nthree");
  await expect(preview(operator)).toContainText("one");
  // A slow computer: the window draws only when it knows about both slides.
  await operator.evaluate(() => {
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (this: MessagePort, message: unknown) {
      setTimeout(() => post.call(this, message), 300);
    };
  });
  await operator.getByRole("button", { name: "Go Live" }).click();
  await expect(words(output)).toHaveText("one");
  await operator.keyboard.press("ArrowRight");
  await expect(words(output)).toHaveText("two");
  await expect(preview(operator)).toContainText("two");
});

test("looking into an empty Quick text keeps the song that is ready", async ({ launch }) => {
  const { operator } = await launch();
  await operator
    .getByRole("combobox", { name: "Search songs and the Bible" })
    .fill("amazing grace");
  await operator.keyboard.press("Enter");
  await expect(preview(operator)).toContainText("Amazing grace");
  await operator.getByRole("button", { name: "Quick text" }).click();
  await expect(preview(operator)).toContainText("Amazing grace");
  await operator.getByLabel("Text to show").fill("Welcome");
  await expect(preview(operator)).toContainText("Welcome");
});

test("the tabs stay in one place, above everything they open", async ({ launch }) => {
  const { operator } = await launch();
  const tabs = operator.getByRole("navigation");
  const names = ["Find", "Service", "Quick text", "Look", "Settings"];
  await expect(tabs.getByRole("button")).toHaveText(names);
  const places = () =>
    tabs.getByRole("button").evaluateAll((all) =>
      all.map((one) => {
        const { x, y, width } = one.getBoundingClientRect();
        return [x, y, width].map(Math.round).join();
      }),
    );
  const before = await places();
  // One row, so that none of them hangs alone below the others.
  expect(new Set(before.map((place) => place.split(",")[1])).size).toBe(1);
  const search = operator.getByRole("combobox", { name: "Search songs and the Bible" });
  for (const name of names) {
    await tabs.getByRole("button", { name, exact: true }).click();
    expect(await places()).toEqual(before);
    const [tab, box] = [await tabs.boundingBox(), await search.boundingBox()];
    expect(tab!.y + tab!.height).toBeLessThanOrEqual(box!.y);
  }
});

test("the hints in the boxes are never cut off", async ({ launch }) => {
  const { electron, operator } = await launch();
  await operator.getByRole("button", { name: "Service", exact: true }).click();
  await operator.getByRole("button", { name: "Blank" }).click();
  await expect(operator.getByLabel("Add a part")).toBeVisible();
  for (const width of [1200, 800]) {
    await electron.evaluate(({ BrowserWindow }, size) => {
      BrowserWindow.getAllWindows()[0]?.setContentSize(size, 700);
    }, width);
    await expect.poll(() => operator.evaluate(() => innerWidth)).toBe(width);
    const cut = await operator.locator("input[placeholder]").evaluateAll((all) =>
      (all as HTMLInputElement[])
        .filter((box) => {
          const style = getComputedStyle(box);
          const pen = document.createElement("canvas").getContext("2d")!;
          pen.font = style.font;
          const room = box.clientWidth - parseFloat(style.paddingLeft) * 2;
          return pen.measureText(box.placeholder).width > room;
        })
        .map((box) => box.placeholder),
    );
    expect(cut).toEqual([]);
  }
});
