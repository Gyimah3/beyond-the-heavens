import { expect, test } from "vitest";
import { largestFittingSize } from "./fitText";

test("finds the largest size that fits", () => {
  expect(largestFittingSize(12, 200, (size) => size <= 73)).toBe(73);
});

test("uses the maximum when everything fits", () => {
  expect(largestFittingSize(12, 200, () => true)).toBe(200);
});

test("falls back to the minimum", () => {
  expect(largestFittingSize(12, 200, () => false)).toBe(12);
});
