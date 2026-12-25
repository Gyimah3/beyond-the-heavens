import { expect, test } from "vitest";
import { fontFamily } from "./fontFamily";

test("a font that is missing here is replaced by one that takes as much room", () => {
  expect(fontFamily("clear")).toMatch(/^Inter,/);
  expect(fontFamily("Calibri Light")).toMatch(/^"Calibri Light", "Inter Small", Inter/);
  expect(fontFamily("Cambria")).toMatch(/^"Cambria", "Times New Roman", Georgia/);
  expect(fontFamily("Century Gothic")).toMatch(/^"Century Gothic", Inter/);
});
