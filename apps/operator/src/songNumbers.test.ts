import { expect, test } from "vitest";
import type { Found } from "./mergeResults";
import { numberNote } from "./songNumbers";

const song = (id: string, ...numbers: [string, string][]) =>
  ({
    kind: "song",
    id,
    title: id,
    author: "",
    line: "",
    numbers: numbers.map(([hymnal, number]) => ({ hymnal, number })),
  }) as Found;

test("a typed number says which hymnals it is from", () => {
  const found = [song("a", ["Blue", "3"]), song("b", ["Red", "3"], ["Blue", "9"])];
  expect(numberNote("3", found, "Blue")).toEqual({ from: ["Blue", "Red"] });
  expect(numberNote(" 03 ", found, "Blue")).toEqual({ from: ["Blue", "Red"] });
  expect(numberNote("grace", found, "Blue")).toBeNull();
  expect(numberNote("3", [], undefined)).toBeNull();
});

test("a hymn that the church's own hymnal has, but the app does not, is named", () => {
  const found = [song("b", ["Red", "3"], ["Blue", "9"])];
  expect(numberNote("3", found, "Blue")).toEqual({ missing: "Blue", from: ["Red"] });
  expect(numberNote("3", [], "Blue")).toEqual({ missing: "Blue", from: [] });
  expect(numberNote("NG 3", [song("c", ["Blue", "NG 3"])], "Blue")).toEqual({ from: ["Blue"] });
});
