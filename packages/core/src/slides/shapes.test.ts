import { expect, test } from "vitest";
import { shapes } from "./model";
import { insideOf, outlinePath } from "./shapes";

const numbers = (path: string) => [...path.matchAll(/-?\d+(\.\d+)?/g)].map(([one]) => Number(one));

test.each(shapes)("%s stays inside its frame and leaves room for words", (shape) => {
  for (const size of [
    { width: 200, height: 100 },
    { width: 20, height: 300 },
  ]) {
    const path = outlinePath({ shape }, size);
    expect(path).toMatch(/^M.*Z$/);
    for (const value of numbers(path)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(Math.max(size.width, size.height));
    }
    const [left, top, right, bottom] = insideOf({ shape, inset: [0, 0, 0, 0] }, size);
    expect(left + right).toBeLessThan(size.width);
    expect(top + bottom).toBeLessThan(size.height);
  }
});

test("a path of its own takes the place of the shape", () => {
  const path = [["M", 0, 0], ["L", 1, 0.5], ["C", 0, 0, 1, 1, 0.5, 0.5], ["Z"]] as never;
  expect(outlinePath({ shape: "star", path }, { width: 10, height: 20 })).toBe(
    "M0 0L10 10C0 0 10 20 5 10Z",
  );
  expect(insideOf({ shape: "star", path }, { width: 10, height: 20 })).toEqual([
    7.2, 3.6, 7.2, 3.6,
  ]);
});

test("corners are as round as asked", () => {
  const size = { width: 100, height: 40 };
  expect(outlinePath({ shape: "rounded", round: 0.5 }, size)).toContain("A20 20");
});
