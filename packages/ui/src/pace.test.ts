import { expect, test } from "vitest";
import { createPace } from "./pace";

/** Plays for some seconds on a computer that needs `cost` milliseconds for a full-size frame. */
function play(cost: (width: number) => number, seconds: number) {
  const pace = createPace(1280);
  let now = 0;
  let drawn = 0;
  while (now < seconds * 1000 && pace.width > 0) {
    if (pace.isDue(now)) {
      drawn += 1;
      now += cost(pace.width);
    }
    now += 1000 / 60;
  }
  return { width: pace.width, perSecond: drawn / (now / 1000) };
}

test("a good computer draws about 30 times a second at full size", () => {
  const { width, perSecond } = play(() => 1, 10);
  expect(width).toBe(1280);
  expect(perSecond).toBeGreaterThan(25);
  expect(perSecond).toBeLessThan(31);
});

test("a weak computer gets a smaller picture until it keeps up", () => {
  const { width } = play((size) => (size / 1280) ** 2 * 110, 20);
  expect(width).toBe(640);
});

test("a computer that never keeps up gets a picture that stands still", () => {
  expect(play(() => 300, 6).width).toBe(0);
});

test("a very slow computer is noticed within seconds", () => {
  expect(play(() => 1000, 13).width).toBe(0);
});

test("one short pause changes nothing", () => {
  const pace = createPace(1280);
  for (let now = 0; now < 5000; now += 34) pace.isDue(now);
  pace.isDue(9000);
  for (let now = 9034; now < 14_000; now += 34) pace.isDue(now);
  expect(pace.width).toBe(1280);
});
