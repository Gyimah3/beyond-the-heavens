import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { accessibilityProblems, openOutput, test, words } from "./app";
import { findAnswer, looksRight, playTop } from "./playing";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const shown = (page: Page) => page.locator('.layer[aria-hidden="false"]');

/** One of the things to do at the top of the first page. */
const activity = (page: Page, name: string) =>
  page
    .getByRole("region", { name: "What do you want to do?" })
    .getByRole("button", { name: new RegExp(`^${name}`) });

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
  await lesson(page).getByRole("button", { name: "Play together" }).click();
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

for (const [width, height] of [
  [1280, 800],
  [800, 500],
] as const) {
  test(`the buttons under a quiz stay in place at ${width} by ${height}`, async ({ launch }) => {
    const { electron, operator } = await launch("stay");
    await electron.evaluate(
      ({ BrowserWindow }, size) =>
        BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height),
      { width, height },
    );
    await expect.poll(() => operator.evaluate(() => innerWidth)).toBe(width);
    await openChildren(operator);
    await startQuiz(operator, "7 to 9");
    const places = () =>
      operator
        .locator("footer button:is(.go, div:last-child > *)")
        .evaluateAll((all) =>
          all
            .map((one) => one.getBoundingClientRect())
            .map(({ x, y, width: wide }) => [x, y, wide].map(Math.round).join()),
        );
    const reading = await places();
    expect(reading).toHaveLength(4);
    await expect(button(operator, "Next question")).toBeHidden();
    await button(operator, "Start the clock").click();
    await expect(button(operator, "Next question")).toBeVisible();
    expect(await places()).toEqual(reading);
    await operator.keyboard.press("1");
    await expect(button(operator, "Right! Give the points")).toBeVisible();
    expect(await places()).toEqual(reading);
  });
}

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
  await lesson(operator).getByRole("button", { name: "Play together" }).click();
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
  await expect(lesson(operator).getByRole("button", { name: "Play together" })).toBeVisible();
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
  await button(operator, /^Songs/).click();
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

test("the teacher chooses the seconds, and they stay for the next quiz", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await lesson(operator).getByRole("button", { name: "Play together" }).click();
  const seconds = operator.getByLabel("Seconds for each question");
  await expect(seconds).toHaveValue("20");
  await button(operator, "More seconds").click();
  await expect(seconds).toHaveValue("25");
  await seconds.fill("");
  await seconds.fill("90");
  await button(operator, "Start the quiz").click();
  await button(operator, "First question").click();
  await expect(shown(output).getByRole("timer")).toHaveText("90");

  await button(operator, "Start the clock").click();
  await button(operator, "Stop the clock").click();
  await button(operator, "+10 seconds").click();
  const left = async () => Number(await shown(output).getByRole("timer").textContent());
  await expect.poll(left).toBeGreaterThan(92);
  const stopped = await left();
  await operator.waitForTimeout(1300);
  expect(await left()).toBe(stopped);
  await button(operator, "Let the clock go on").click();
  await expect.poll(left).toBeLessThan(stopped);

  await button(operator, "All lessons").click();
  await lesson(operator).getByRole("button", { name: "Play together" }).click();
  await expect(seconds).toHaveValue("90");
});

test("a team that is right early gets its points, and the class goes on", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await startQuiz(operator, "7 to 9");
  // Nobody has started the clock yet.
  await button(operator, /Samuel/).click();
  await button(operator, "Right! Give the points").click();
  await expect(output.getByTestId("team").first()).toContainText("150");
  await button(operator, "Next question").click();
  await expect(shown(output).getByText("Question 2 of")).toBeVisible();

  await button(operator, "Start the clock").click();
  await button(operator, "Next question").click();
  await expect(shown(output).getByText("Question 3 of")).toBeVisible();
  await button(operator, "Start the clock").click();
  await button(operator, "Show the answer").click();
  await expect(output.locator('[data-state="right"]')).toHaveCount(1);
});

test("a child answers alone, learns why, and never reaches the church screen", async ({
  launch,
}) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await button(operator, /Learn by myself/).click();
  await button(operator, "Quiz").click();
  await expect(button(operator, "Home")).toHaveCount(0);
  await expect(button(operator, "Black")).toHaveCount(0);
  await button(operator, /Jesus walks on water/).click();
  let large = 0;
  for (let question = 1; ; question += 1) {
    await expect(operator.getByText(`Question ${question} of`)).toBeVisible();
    await findAnswer(operator);
    await expect(operator.getByRole("status")).toContainText(/\d+:\d+/);
    // Large parts, such as a picture or clues, leave the least room.
    const isLarge = (await operator.locator(".ask-picture, .ask-clues").count()) > 0;
    if (isLarge) large += 1;
    if (isLarge || question === 1) await looksRight(operator);
    const last = button(operator, "See my stars");
    if (await last.isVisible()) {
      await last.click();
      break;
    }
    await button(operator, "Next question").click();
  }
  expect(large).toBeGreaterThan(1);
  await expect(operator.getByTestId("play-result")).toContainText(/of \d+ stars/);
  await operator.locator("body").press("b");
  await expect(output.getByTestId("slide")).toHaveCount(0);

  // A short tap is not enough to leave.
  await playTop(operator).click();
  await expect(operator.getByTestId("play-result")).toBeVisible();
  // Another window that comes to the front ends the hold, and then a person holds it again.
  await expect(async () => {
    await playTop(operator).click({ delay: 2000, timeout: 5000 });
    await expect(button(operator, "Home")).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test("there are four Bible games, and each can be finished", async ({ launch }) => {
  test.slow();
  const { operator } = await launch("stay");
  await openChildren(operator);
  await button(operator, /Bible games/).click();
  const result = operator.getByTestId("play-result");

  await looksRight(operator);
  await button(operator, /Pop the bubble/).click();
  await looksRight(operator);
  await findAnswer(operator);
  await looksRight(operator);
  while (!(await result.isVisible())) {
    await findAnswer(operator);
    await button(operator, /Next question|See my stars/).click();
  }
  await button(operator, "Choose again").last().click();

  await button(operator, /Build the verse/).click();
  while (!(await result.isVisible())) {
    const pieces = operator.getByRole("group", { name: "Tap what comes next" });
    const next = button(operator, /Next one|See my stars/);
    while (!(await next.isVisible())) {
      const left = pieces.locator("button:enabled");
      const before = await left.count();
      for (let index = 0; index < before; index += 1) {
        await left.nth(index).click();
        if ((await left.count()) < before) break;
      }
    }
    await next.click();
  }
  await button(operator, "Choose again").last().click();

  await button(operator, /What came first/).click();
  await expect(operator.getByRole("list", { name: "Your order" })).toBeVisible();
  await button(operator, "Choose again").click();

  await button(operator, /Find the pairs/).click();
  const cards = operator.getByRole("button", { name: /^Card/ });
  await expect(cards).toHaveCount(12);
  // First every card is seen once. Then each is opened together with its partner.
  const places = new Map<string, number[]>();
  const waiting = operator.locator('.pairs [data-open="true"][data-found="false"]');
  const open = async (card: number) => {
    await cards.nth(card).click();
    const name = (await cards.nth(card).getAttribute("aria-label"))!.replace(/^Card \d+: /, "");
    places.set(name, [...new Set([...(places.get(name) ?? []), card])]);
  };
  for (let card = 0; card < 12; card += 2) {
    await open(card);
    await open(card + 1);
    await expect(waiting).toHaveCount(0);
  }
  expect(places.size).toBe(6);
  for (const pair of places.values()) {
    if ((await cards.nth(pair[0]!).getAttribute("data-found")) === "true") continue;
    for (const card of pair) await cards.nth(card).click();
  }
  await button(operator, "See my stars").click();
  await expect(result).toBeVisible();
});

test("everything for children is on the first page, also on a small laptop", async ({ launch }) => {
  test.slow();
  const { electron, operator } = await launch("stay");
  await openChildren(operator);
  await electron.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]!.setContentSize(800, 500);
  });
  const names = ["Bible stories", "Play together", "Learn by myself", "Bible games", "Songs"];
  for (const name of names) {
    await expect(activity(operator, name)).toBeInViewport({ ratio: 1 });
  }
  const check = async () => {
    expect(await accessibilityProblems(operator)).toEqual([]);
    expect(
      await operator.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  };
  await activity(operator, "Play together").click();
  await check();
  await button(operator, /^All stories/).click();
  await expect(operator.getByText(/10 questions/)).toBeVisible();
  await button(operator, "All lessons").click();
  await button(operator, /^Learn by myself/).click();
  await check();
  await button(operator, "Quiz").click();
  await check();
  await button(operator, /^All stories/).click();
  await findAnswer(operator);
  await check();
  await button(operator, "Choose again").click();
  await button(operator, "Games").click();
  await expect(button(operator, "Games")).toHaveAttribute("aria-pressed", "true");
  await check();
  for (const game of [/Pop the bubble/, /Find the pairs/, /What came first/, /Build the verse/]) {
    await button(operator, game).click();
    await looksRight(operator);
    await check();
    await button(operator, "Choose again").click();
  }
});

test("a whole class runs to the answer, and nobody is out", async ({ launch }) => {
  test.slow();
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await lesson(operator).getByRole("button", { name: "Play together" }).click();
  const colour = (name: RegExp) =>
    button(operator, name).evaluate((element) => getComputedStyle(element).backgroundColor);
  const chosen = await colour(/^Team quiz/);
  await button(operator, /^Run to the answer/).click();
  await expect.poll(() => colour(/^Run to the answer/)).toBe(chosen);
  await expect.poll(() => colour(/^Team quiz/)).not.toBe(chosen);
  await expect(operator.getByLabel("Name of team 1")).toHaveCount(0);
  await expect(operator.getByLabel("More points for quick answers")).toHaveCount(0);
  expect(await accessibilityProblems(operator)).toEqual([]);
  await button(operator, "Start").click();
  await expect(shown(output).getByText("Run to the answer")).toBeVisible();
  await button(operator, "First question").click();
  for (let question = 1; ; question += 1) {
    await expect(shown(output).getByText(`Question ${question} of`)).toBeVisible();
    await expect(output.getByTestId("team")).toHaveCount(0);
    await button(operator, "Start the clock").click();
    await button(operator, "Freeze!").click();
    await expect(shown(output).getByText("Freeze!")).toBeVisible();
    // Only the teacher sees the answer while everybody stands still.
    await expect(output.locator('[data-state="right"]')).toHaveCount(0);
    if (question === 1) expect(await accessibilityProblems(operator)).toEqual([]);
    await button(operator, "Show the answer").click();
    await expect(shown(output).locator('[data-state="right"]')).toHaveCount(1);
    const last = operator.locator("footer").getByRole("button", { name: "Finish the game" });
    if (await last.first().isVisible()) {
      await last.first().click();
      break;
    }
    await button(operator, "Next question").first().click();
  }
  await expect(output.getByTestId("run-over")).toContainText("Well done, everybody!");
  await expect(output.getByTestId("run-over")).toContainText("Tell someone at home");
});

test("runners freeze by themselves when the time is up", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await lesson(operator).getByRole("button", { name: "Play together" }).click();
  await button(operator, /^Run to the answer/).click();
  await operator.getByLabel("Seconds for each question").fill("5");
  await button(operator, "Start").click();
  await button(operator, "First question").click();
  await button(operator, "Start the clock").click();
  await expect(shown(output).getByText("Freeze!")).toBeVisible({ timeout: 10_000 });
  await expect(output.locator('[data-state="right"]')).toHaveCount(0);
});

test("a whole class travels to the Promised Land, and always arrives", async ({ launch }) => {
  test.slow();
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await lesson(operator).getByRole("button", { name: "Play together" }).click();
  await button(operator, /^Journey together/).click();
  await expect(operator.getByLabel("Name of team 1")).toHaveCount(0);
  await expect(operator.getByLabel("More points for quick answers")).toHaveCount(0);
  expect(await accessibilityProblems(operator)).toEqual([]);
  await button(operator, "Start").click();
  await expect(shown(output).getByText("Journey together")).toBeVisible();
  await expect(shown(output).getByText(/Egypt/)).toBeVisible();
  const road = shown(output).getByTestId("road");
  const steps = Number(await road.getAttribute("data-length"));
  await button(operator, "First question").click();

  // Nobody knew the first one, so the class stays, and meets the question again.
  const first = await shown(output).getByTestId("quiz-ask").textContent();
  await button(operator, "Start the clock").click();
  await button(operator, "Show your fingers!").click();
  await expect(shown(output).getByText("Show your fingers!")).toBeVisible();
  await expect(output.locator('[data-state="right"]')).toHaveCount(0);
  expect(await accessibilityProblems(operator)).toEqual([]);
  // A clicker cannot choose an answer for the class.
  await operator.locator("body").press("PageDown");
  await expect(shown(output).getByText("Show your fingers!")).toBeVisible();
  await button(operator, "Show the answer").click();
  await expect(shown(output).getByText("We will meet this question again.")).toBeVisible();
  await expect(road).toHaveAttribute("data-at", "0");
  await button(operator, "Next question").first().click();

  // A wrong answer only takes that answer away.
  await button(operator, "Start the clock").click();
  await button(operator, "Show your fingers!").click();
  const wrong = answers(operator).locator('[data-right="false"]').first();
  await wrong.click();
  await expect(wrong).toBeDisabled();
  await expect(road).toHaveAttribute("data-at", "0");
  await answers(operator).locator('[data-right="true"]').click();
  await expect(shown(output).getByText("One step further!")).toBeVisible();
  await expect(road).toHaveAttribute("data-at", "1");

  for (let step = 2; step <= steps; step += 1) {
    await button(operator, "Next question").first().click();
    if (step === steps) await expect(shown(output).getByTestId("quiz-ask")).toHaveText(first!);
    await button(operator, "Start the clock").click();
    await button(operator, /^(Show your fingers|Say it in order)!$/).click();
    await answers(operator).locator('[data-right="true"]').click();
    await expect(road).toHaveAttribute("data-at", `${step}`);
    // Every answer keeps inside its box, although the road takes room.
    const tooHigh = await shown(output)
      .last()
      .locator(".quiz-options li")
      .evaluateAll((rows) =>
        rows.flatMap((row) =>
          [...row.children]
            .filter((part) => part.getBoundingClientRect().height > row.clientHeight + 1)
            .map((part) => part.textContent),
        ),
      );
    expect(tooHigh).toEqual([]);
  }
  await button(operator, "Finish the journey").first().click();
  await expect(output.getByTestId("trip-over")).toContainText("The Promised Land!");
  await expect(output.getByTestId("trip-over")).toContainText("Tell someone at home");
});

test("a teacher chooses the game first, and then the story", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  await activity(operator, "Play together").click();
  const games = operator.getByRole("group", { name: "How do you want to play?" });
  await expect(games.getByRole("button")).toHaveCount(3);
  await games.getByRole("button", { name: /^Journey together/ }).click();
  await expect(games.getByRole("button", { pressed: true })).toHaveText(/^Journey together/);
  expect(await accessibilityProblems(operator)).toEqual([]);
  await button(operator, "Noah and the big boat").click();
  await expect(games.getByRole("button", { pressed: true })).toHaveText(/^Journey together/);
  await expect(operator.getByText("The whole class walks with Israel")).toBeVisible();
  await expect(button(operator, "Start")).toBeInViewport({ ratio: 1 });
  await games.getByRole("button", { name: /^Team quiz/ }).click();
  await expect(button(operator, "Start the quiz")).toBeInViewport({ ratio: 1 });
  // With every team and on a small laptop, the way on is still there without scrolling.
  while (await button(operator, "Add a team").isVisible())
    await button(operator, "Add a team").click();
  for (const [width, height] of [
    [1024, 640],
    [800, 500],
  ] as const) {
    await operator.setViewportSize({ width, height });
    await expect(button(operator, "Start the quiz")).toBeInViewport({ ratio: 1 });
    await operator.getByLabel("Name of team 4").click();
    await expect(operator.getByLabel("Name of team 4")).toBeFocused();
  }
});
