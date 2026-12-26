import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openOutput, test } from "./app";
import { looksRight, playTop } from "./playing";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const add = (page: Page, name: string) => button(page, `Add: ${name}`);
const inPicture = (page: Page, name: string) =>
  page.getByTestId("scene").getByRole("button", { name, exact: true });

async function openChildren(page: Page): Promise<void> {
  await button(page, "Skip").click();
  await button(page, /^Children/).click();
}

async function openStory(page: Page, name: string): Promise<void> {
  await button(page, /^Bible games/).click();
  await button(page, /^Build the story/).click();
  await looksRight(page);
  await button(page, name).click();
}

const middle = async (page: Page, name: string) => {
  const box = (await inPicture(page, name).first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("a child builds the story of Noah and tells it with these pictures", async ({ launch }) => {
  test.slow();
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await openStory(operator, "Noah and the big boat");
  const next = button(operator, "Next");
  await expect(next).toBeDisabled();
  await looksRight(operator);
  await add(operator, "Boat").click();
  await add(operator, "Noah").click();
  await next.click();

  await expect(operator.getByRole("heading")).toHaveText("Bring the animals, two by two.");
  await expect(inPicture(operator, "Boat")).toBeVisible();
  await add(operator, "Lion").click();
  await expect(inPicture(operator, "Lion")).toHaveCount(2);
  await add(operator, "Elephant").click();
  await looksRight(operator);
  await next.click();

  await add(operator, "Rain").click();
  await next.click();
  await add(operator, "Rainbow").click();
  await add(operator, "Noah").click();
  await button(operator, "Now tell the story").click();

  const pictures = operator.getByTestId("scene").locator(".scene-piece");
  await expect(operator.getByRole("heading")).toHaveText("What did God ask Noah to do?");
  await expect(pictures).toHaveCount(2);
  await button(operator, "Help me").click();
  await expect(operator.getByRole("heading")).toContainText("ship");
  await looksRight(operator);
  await next.click();
  await expect(pictures).toHaveCount(6);
  await next.click();
  await next.click();
  await button(operator, "I told it").click();
  const done = operator.getByTestId("build-done");
  await expect(done).toContainText("Tell someone what you learned");
  await expect(done).toContainText("God keeps his promises.");
  await expect(output.getByTestId("slide")).toHaveCount(0);
  await button(operator, "Build another story").click();
  await expect(button(operator, "Jesus is born")).toBeVisible();
});

test("pieces are dragged, changed and taken away, by hand or with the keys", async ({ launch }) => {
  const { operator } = await launch("stay");
  await openChildren(operator);
  await openStory(operator, "Noah and the big boat");
  await add(operator, "Noah").click();
  const from = await middle(operator, "Noah");
  await operator.mouse.move(from.x, from.y);
  await operator.mouse.down();
  await operator.mouse.move(from.x + 60, from.y - 20, { steps: 4 });
  await operator.mouse.up();
  const to = await middle(operator, "Noah");
  expect(to.x).toBeCloseTo(from.x + 60, 0);
  expect(to.y).toBeCloseTo(from.y - 20, 0);

  // Straight from the tray into the picture, as a finger does it.
  const tray = (await add(operator, "Tree").boundingBox())!;
  const scene = (await operator.getByTestId("scene").boundingBox())!;
  const goal = { x: scene.x + scene.width / 2, y: scene.y + scene.height / 2 };
  await operator.mouse.move(tray.x + 20, tray.y + 20);
  await operator.mouse.down();
  // A fast finger gives only one step.
  await operator.mouse.move(goal.x, goal.y);
  await operator.mouse.up();
  await expect(inPicture(operator, "Tree")).toHaveCount(1);
  const tree = await middle(operator, "Tree");
  expect(Math.abs(tree.x - goal.x)).toBeLessThan(4);
  expect(Math.abs(tree.y - goal.y)).toBeLessThan(4);
  await add(operator, "Tree").click();
  await expect(inPicture(operator, "Tree")).toHaveCount(2);

  await inPicture(operator, "Noah").focus();
  await operator.keyboard.press("ArrowRight");
  expect((await middle(operator, "Noah")).x).toBeGreaterThan(to.x + 2);
  const before = (await inPicture(operator, "Noah").boundingBox())!;
  await button(operator, "Larger").click();
  expect((await inPicture(operator, "Noah").boundingBox())!.height).toBeGreaterThan(
    before.height * 1.2,
  );
  await button(operator, "Take away").click();
  await expect(inPicture(operator, "Noah")).toHaveCount(0);
  await expect(button(operator, "Take away")).toBeDisabled();
});

for (const [name, parts] of [
  [
    "God makes the world",
    [
      ["Tree", "Flower"],
      ["Sun", "Moon", "Star"],
      ["Fish", "Bird"],
      ["Lion", "Cow"],
      ["Man and woman"],
    ],
  ],
  [
    "Jesus is born",
    [
      ["Mary", "Joseph"],
      ["Baby Jesus", "Mary", "Joseph"],
      ["Shepherd", "Sheep", "Angel"],
      ["Shepherd"],
      ["Wise man", "Gift"],
    ],
  ],
] as const) {
  test(`${name} is built in the smallest window`, async ({ launch }) => {
    test.slow();
    const { electron, operator } = await launch("stay");
    await electron.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]!.setContentSize(800, 500);
    });
    await openChildren(operator);
    await openStory(operator, name);
    for (const [at, pieces] of parts.entries()) {
      for (const piece of pieces) await add(operator, piece).click();
      await looksRight(operator);
      const scene = (await operator.getByTestId("scene").boundingBox())!;
      expect(scene.width).toBeGreaterThan(380);
      const next = button(operator, at === parts.length - 1 ? "Now tell the story" : "Next");
      const box = (await next.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(500);
      await next.click();
    }
    await looksRight(operator);
    await expect(playTop(operator)).toBeVisible();
  });
}
