import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { accessibilityProblems, openOutput, test, words } from "./app";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const shown = (page: Page) => page.locator('.layer[aria-hidden="false"]');

/** The part of the page about one lesson. */
const lesson = (page: Page, title = "Jesus walks on water") =>
  page.getByRole("article", { name: title });

async function openChildren(page: Page): Promise<void> {
  await button(page, "Skip").click();
  await button(page, /^Children/).click();
  await expect(page.getByRole("heading", { name: "Jesus walks on water" })).toBeVisible();
}

async function startQuiz(page: Page, age: string): Promise<void> {
  await button(page, age).click();
  await lesson(page).getByRole("button", { name: "Play the quiz" }).click();
  // Small children should not have to hurry.
  const isQuick = page.getByLabel("More points for quick answers");
  await expect(isQuick).toBeChecked({ checked: age !== "4 to 6" });
  await page.getByLabel("Name of team 1").fill("Samuel");
  await page.getByLabel("Name of team 2").fill("Esther");
  await button(page, "Start the quiz").click();
  await button(page, "First question").click();
}

const answers = (page: Page) => page.getByRole("group", { name: "Which answer?" });

test("a story is told in simple words, with notes only for the teacher", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await button(operator, "4 to 6").click();
  await lesson(operator).getByRole("button", { name: "Tell the story" }).click();
  await expect(output.getByTestId("slide")).toHaveCount(0);

  await button(operator, "Show to the class").click();
  await expect(shown(output).getByTestId("slide-heading")).toHaveText("Jesus walks on water");
  const loaded = shown(output).locator("img.screen-image");
  await expect
    .poll(() => loaded.evaluate((image) => (image as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(1000);

  await button(operator, "Next").click();
  await operator.locator("body").press("ArrowRight");
  await expect(words(output)).toContainText("Jesus went up a hill to pray.");
  await button(operator, "Next").click();
  await expect(words(output)).toHaveText("Whoosh! A strong wind came. The waves were very big!");
  await expect(operator.getByText(/make the sound of the wind/)).toBeVisible();
  await expect(output.getByText(/make the sound of the wind/)).toHaveCount(0);

  // The list of steps follows the story, and the page around it stays in its place.
  const steps = operator.getByRole("list", { name: "Steps" }).getByRole("button");
  await steps.nth(13).click();
  await button(operator, "Next").click();
  await expect(steps.last()).toHaveAttribute("aria-pressed", "true");
  await expect(steps.last()).toBeInViewport({ ratio: 1 });
  await expect(button(operator, "Home")).toBeInViewport({ ratio: 1 });
});

test("an Adventist church finds its own classes and way of teaching", async ({ launch }) => {
  const { operator } = await launch("stay");
  await button(operator, "Skip").click();
  await button(operator, "Settings").click();
  await operator.locator("#church").selectOption("seventh-day-adventist");
  await button(operator, "Home").click();
  await button(operator, /^Children/).click();
  await expect(operator.getByRole("group", { name: "Sabbath School class" })).toBeVisible();
  await button(operator, /Kindergarten/).click();
  await lesson(operator).getByRole("button", { name: "Tell the story" }).click();
  await expect(operator.getByRole("list", { name: "Steps" })).toContainText(
    "Mission: I tell a friend",
  );
});

test("teams answer, win points and hear it", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await operator.evaluate(() => {
    const { createOscillator } = AudioContext.prototype;
    AudioContext.prototype.createOscillator = function count() {
      document.body.dataset["sounds"] = `${Number(document.body.dataset["sounds"] ?? 0) + 1}`;
      return createOscillator.call(this);
    };
  });
  const sounds = () => operator.evaluate(() => Number(document.body.dataset["sounds"] ?? 0));

  await startQuiz(operator, "7 to 9");
  await expect(shown(output).getByTestId("quiz-ask")).toHaveText(
    "What was Jesus doing alone on the mountain?",
  );
  await expect(output.locator('[data-state="right"]')).toHaveCount(0);
  await button(operator, "Start the clock").click();
  await expect(output.getByRole("timer")).toBeVisible();
  await button(operator, /Samuel/).click();
  const before = await sounds();
  await answers(operator)
    .getByRole("button", { name: /Praying/ })
    .click();
  await expect(output.locator('[data-state="right"]')).toContainText("Praying");
  await expect(output.getByText("Matthew 14:23")).toBeVisible();
  await expect(output.getByTestId("team").first()).toContainText(/Samuel\s*1[0-9]{2}/);
  expect(await sounds()).toBeGreaterThan(before);

  await button(operator, "Next question").click();
  await expect(shown(output).getByTestId("quiz-ask")).toContainText("What did the disciples think");
});

test("a wrong answer lets the other team try, and a mistake can be undone", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await startQuiz(operator, "7 to 9");
  await operator.locator("body").press("Enter");
  await operator.locator("body").press("1");
  await answers(operator)
    .getByRole("button", { name: /Sleeping/ })
    .click();
  await expect(output.locator('[data-state="wrong"]')).toContainText("Sleeping");
  await expect(button(operator, /Samuel/)).toBeDisabled();

  await button(operator, "Undo").click();
  await expect(output.locator('[data-state="wrong"]')).toHaveCount(0);
  await answers(operator)
    .getByRole("button", { name: /Sleeping/ })
    .click();
  await operator.locator("body").press("2");
  await answers(operator)
    .getByRole("button", { name: /Praying/ })
    .click();
  await expect(output.getByTestId("team").last()).toContainText("100");
});

test("a clicker that sends a press twice does not start the clock", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  await lesson(operator).getByRole("button", { name: "Play the quiz" }).click();
  await button(operator, "Start the quiz").click();
  await expect(button(operator, "First question")).toBeVisible();
  await operator.evaluate(() => {
    const press = (time: number) => {
      const event = new KeyboardEvent("keydown", { key: "PageDown", bubbles: true });
      // A slow computer may handle the second press late, but it was still sent soon after.
      Object.defineProperty(event, "timeStamp", { value: time });
      document.body.dispatchEvent(event);
    };
    const now = performance.now();
    press(now);
    setTimeout(() => press(now + 60), 400);
  });
  await expect(button(operator, "Start the clock")).toBeVisible();
  // The second press must have had its chance.
  await operator.waitForTimeout(1000);
  await expect(button(operator, "Start the clock")).toBeVisible();
});

test("a quiz never uncovers a black screen or replaces a song by itself", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await startQuiz(operator, "7 to 9");
  await expect(shown(output).getByTestId("quiz-ask")).toBeVisible();
  await button(operator, "Black").click();
  await expect(output.getByTestId("slide")).toHaveCount(0);
  await button(operator, "Start the clock").click();
  await expect(button(operator, /Samuel/)).toBeEnabled();
  await expect(output.getByTestId("slide")).toHaveCount(0);
});

test("the whole quiz ends with a winner", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await startQuiz(operator, "4 to 6");
  for (let left = 6; left > 0; left -= 1) {
    await button(operator, "Start the clock").click();
    await button(operator, /Esther/).click();
    await answers(operator).locator('[data-right="true"]').click();
    await button(operator, left > 1 ? "Next question" : "Show the winner").click();
  }
  await expect(output.getByTestId("winner")).toContainText("Esther");
  await button(operator, "Finish").click();
  await expect(lesson(operator).getByRole("button", { name: "Play the quiz" })).toBeVisible();
});

test("every lesson can be told, and its words are always large and whole", async ({ launch }) => {
  test.slow();
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await button(operator, "10 to 12").click();
  const titles = await operator.getByRole("article").getByRole("heading").allTextContents();
  expect(titles).toHaveLength(10);
  for (const title of titles) {
    await lesson(operator, title).getByRole("button", { name: "Tell the story" }).click();
    await button(operator, "Show to the class").click();
    await expect(shown(output).getByTestId("slide-heading")).toHaveText(title);
    const count = await operator.getByRole("list", { name: "Steps" }).getByRole("listitem").count();
    for (let step = 2; step <= count; step += 1) {
      await button(operator, "Next").click();
      await expect(
        operator.getByRole("button", { name: new RegExp(`^${step} of ${count}`) }),
      ).toHaveAttribute("aria-pressed", "true");
      // A slide has a heading, words, or both.
      const isWhole = () =>
        shown(output)
          .getByTestId(/^slide-(heading|text)$/)
          .evaluateAll(
            (parts) =>
              parts.length > 0 &&
              parts.every((part) => {
                const range = document.createRange();
                range.selectNodeContents(part);
                const drawn = range.getBoundingClientRect();
                const room = part.closest(".message-words, .screen-words")!.getBoundingClientRect();
                // Not the width: long lines wrap, and the space where they do counts as drawn.
                const isInside = drawn.top >= room.top - 1 && drawn.bottom <= room.bottom + 1;
                // Long words are made smaller, but the back row must still read them.
                const isLarge = parseFloat(getComputedStyle(part).fontSize) > innerHeight * 0.044;
                return isInside && isLarge;
              }),
          );
      await expect.poll(isWhole).toBe(true);
    }
    await button(operator, "All lessons").click();
  }
});

test("a children's song is shown from the same page", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await button(operator, /Jesus Loves Me/).click();
  await button(operator, "Show to the class").click();
  await expect(words(output)).toContainText("Jesus loves me! this I know");
});

test("the children's pages can be used by everyone, also on a small laptop", async ({ launch }) => {
  const { electron, operator } = await launch("stay");
  await openChildren(operator);
  await electron.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]!.setContentSize(800, 500);
  });
  const isWhole = () =>
    operator.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(await accessibilityProblems(operator)).toEqual([]);
  expect(await isWhole()).toBe(true);
  await lesson(operator).getByRole("button", { name: "Tell the story" }).click();
  expect(await accessibilityProblems(operator)).toEqual([]);
  expect(await isWhole()).toBe(true);
  await button(operator, "All lessons").click();
  await startQuiz(operator, "10 to 12");
  await button(operator, "Start the clock").click();
  expect(await accessibilityProblems(operator)).toEqual([]);
  expect(await isWhole()).toBe(true);
  await expect(button(operator, /Samuel/)).toBeInViewport();
});
