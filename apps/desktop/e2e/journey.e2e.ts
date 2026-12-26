import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openOutput, stop, test } from "./app";
import { findAnswer, looksRight, playTop, putInOrder } from "./playing";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });

async function openChildren(page: Page, age = "7 to 9"): Promise<void> {
  const skip = button(page, "Skip");
  await skip.or(button(page, /^Children/)).waitFor();
  if (await skip.isVisible()) await skip.click();
  await button(page, /^Children/).click();
  await button(page, age).click();
}

/** Sees the story, answers the questions and puts everything in order. */
async function walk(page: Page, look = false): Promise<void> {
  const check = () => (look ? looksRight(page) : undefined);
  const done = page.getByTestId("journey-done");
  const ask = button(page, "To the questions");
  await expect(page.getByText("Picture 1 of")).toBeVisible();
  await check();
  while (!(await ask.isVisible())) await button(page, "Next").click();
  await check();
  await ask.click();
  while (!(await page.getByRole("list", { name: "Your order" }).isVisible())) {
    await findAnswer(page);
    await button(page, /^Next (question|one)$/).click();
  }
  await check();
  while (!(await done.isVisible())) {
    await putInOrder(page);
    await button(page, "Next one").click();
  }
  await check();
}

test("a child walks from story to story, and goes on another day", async ({ launch }) => {
  test.slow();
  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await button(operator, /^Learn by myself/).click();
  await looksRight(operator);
  await button(operator, "Lamb").click();
  await looksRight(operator);
  await expect(button(operator, /^Stop 1: God makes the world.*Go here next/)).toBeVisible();

  await button(operator, /^Stop 1:/).click();
  await walk(operator, true);
  const done = operator.getByTestId("journey-done");
  await expect(done).toContainText("Tell someone what you learned");
  await expect(done).toContainText("God made everything, and he made you with love.");
  await button(operator, "Back to the map").last().click();
  await expect(button(operator, /^Stop 1.* of 3 stars/)).toBeVisible();
  await expect(button(operator, /^Stop 2.*Go here next/)).toBeVisible();

  // The second story is far enough for one day.
  await button(operator, /^Stop 2/).click();
  await walk(operator);
  await expect(done).toContainText("Time to rest");
  await button(operator, "Next child").click();
  await expect(button(operator, /^Lamb 2 of 10 stories/)).toBeVisible();
  await expect(output.getByTestId("slide")).toHaveCount(0);

  await stop(app.electron);
  const { operator: later } = await launch("stay");
  await openChildren(later);
  await button(later, /^Learn by myself/).click();
  await button(later, /^Lamb 2 of 10/).click();
  await expect(button(later, /^Stop 3.*Go here next/)).toBeVisible();
  // A child who knows the story can go straight to the questions.
  await button(later, /^Stop 1:/).click();
  await button(later, "I know this story").click();
  await expect(later.getByText(/^Question 1 of/)).toBeVisible();
  await button(later, "Back to the map").click();

  // Another animal has a way of its own, and a teacher can start one again.
  await button(later, "Someone else").click();
  await button(later, "Lion").click();
  await expect(button(later, /^Stop 1.*Go here next/)).toBeVisible();
  await button(later, "Someone else").click();
  await button(later, /^Lamb/).click();
  const again = button(later, "Teacher: hold to start this journey again");
  await again.click();
  await expect(button(later, /^Stop 3.*Go here next/)).toBeVisible();
  await expect(async () => {
    await again.click({ delay: 2000, timeout: 5000 });
    await expect(button(later, /^Stop 1.*Go here next/)).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test("children who cannot read yet walk with pictures, also on a small laptop", async ({
  launch,
}) => {
  test.slow();
  const { electron, operator } = await launch("stay");
  await electron.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]!.setContentSize(800, 500);
  });
  await openChildren(operator, "4 to 6");
  await button(operator, /^Learn by myself/).click();
  await looksRight(operator);
  await button(operator, "Fish").click();
  await looksRight(operator);
  // Every stop is there, and none lies over another.
  const stops = operator.locator(".journey-map li");
  await expect(stops).toHaveCount(10);
  const isCrowded = await stops.evaluateAll((all) => {
    const boxes = all.map((one) => one.getBoundingClientRect());
    return boxes.some((a, at) =>
      boxes
        .slice(at + 1)
        .some(
          (b) =>
            a.left < b.right - 1 &&
            b.left < a.right - 1 &&
            a.top < b.bottom - 1 &&
            b.top < a.bottom - 1,
        ),
    );
  });
  expect(isCrowded).toBe(false);
  // The names of the stories can be read on the map.
  const name = operator.locator(".journey-map b").first();
  const colours = await name.evaluate((element) => {
    const behind = getComputedStyle(element.closest("button")!).backgroundColor;
    return { behind, text: getComputedStyle(element).color };
  });
  expect(colours).toEqual({ behind: "rgba(0, 0, 0, 0)", text: "rgb(248, 250, 254)" });
  // A child may go anywhere.
  await button(operator, /^Stop 7/).click();
  await expect(playTop(operator)).toBeVisible();
  await expect(button(operator, "Next")).toBeInViewport({ ratio: 1 });
  await walk(operator, true);
  await expect(operator.getByTestId("journey-done")).toContainText("Well done!");
});
