import { expect, test } from "vitest";
import { contrast, themes } from "./theme";
import type { Theme } from "./theme";

test("words are easy to read in every theme", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
  for (const theme of Object.values<Theme>(themes)) {
    expect(contrast(theme.background, theme.color)).toBeGreaterThan(10);
    expect(contrast(theme.glow ?? theme.background, theme.color)).toBeGreaterThan(4.5);
  }
});
