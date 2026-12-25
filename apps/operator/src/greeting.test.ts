import { expect, test } from "vitest";
import { greeting } from "./greeting";

test("greets by the time of day, and by name when there is one", () => {
  expect([0, 4, 5, 11, 12, 16, 17, 23].map((hour) => greeting(hour, ""))).toEqual([
    "Good evening",
    "Good evening",
    "Good morning",
    "Good morning",
    "Good afternoon",
    "Good afternoon",
    "Good evening",
    "Good evening",
  ]);
  expect(greeting(9, " Grace Church ")).toBe("Good morning, Grace Church");
});
