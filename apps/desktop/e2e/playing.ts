import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { accessibilityProblems } from "./app";

export const playTop = (page: Page) => page.getByRole("button", { name: "Teacher: hold to leave" });

/** Nothing lies over something else, the way out is at the top, and the mouse hides no words. */
export async function looksRight(page: Page): Promise<void> {
  const top = (await playTop(page).boundingBox())!;
  expect(top.y).toBeLessThan(60);
  const covered = await page.locator(".play > section").evaluate((section) => {
    const boxes = [...section.children].map((part) => part.getBoundingClientRect());
    return boxes.some((box, index) => index > 0 && box.top < boxes[index - 1]!.bottom - 1);
  });
  expect(covered).toBe(false);
  const first = page.locator(".play > section button:enabled").first();
  await first.hover({ force: true });
  await page.waitForTimeout(250);
  expect(await accessibilityProblems(page)).toEqual([]);
}

/** Taps like a child who does not know it: one after the other, until it is right. */
export async function findAnswer(page: Page): Promise<void> {
  const options = page.getByRole("group", { name: "Which answer?" });
  const found = options.locator('[data-state="right"]');
  const tried = options.locator('[data-state="wrong"]');
  for (let tries = 1; tries <= 4 && (await found.count()) === 0; tries += 1) {
    await options.locator('[data-state="open"]').first().click({ force: true });
    await expect(found.or(tried.nth(tries - 1)).first()).toBeVisible();
  }
  await expect(found).toHaveCount(1);
}

/** Taps the pieces until they are in the right order. */
export async function putInOrder(page: Page): Promise<void> {
  const left = page.getByRole("group", { name: "Tap what comes next" }).locator("button:enabled");
  for (let count = await left.count(); count > 0; count = await left.count()) {
    for (let index = 0; index < count; index += 1) {
      await left.nth(index).click();
      if ((await left.count()) < count) break;
    }
  }
}
