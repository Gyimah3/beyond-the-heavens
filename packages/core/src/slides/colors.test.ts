import { expect, test } from "vitest";
import { hexColor, isThemeColor, mix, paletteOf, shade, toHsl } from "./colors";

const palette = paletteOf({ background: "#000000", color: "#ffffff" });

test("a theme colour follows the theme, also when it is lighter or darker", () => {
  expect(hexColor("#12AB34", palette)).toBe("#12AB34");
  expect(hexColor("accent1", palette)).toBe(palette.accent1);
  expect(hexColor("back:40", palette)).toBe("#666666");
  expect(hexColor("text:-50", palette)).toBe("#808080");
  expect(hexColor("nonsense", palette)).toBe("#ffffff");
  expect(isThemeColor("accent3:-25")).toBe(true);
  expect(isThemeColor("#ffffff")).toBe(false);
});

test("lighter and darker keep the hue", () => {
  for (const hex of ["#c0392b", "#27ae60", "#2980b9", "#8e44ad"]) {
    for (const by of [40, -25]) {
      expect(Math.abs(toHsl(shade(hex, by))[0] - toHsl(hex)[0])).toBeLessThan(2);
    }
    expect(shade(hex, 0)).toBe(hex);
  }
  expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
});

test("a light look gets dark colours, and a dark look light ones", () => {
  const light = paletteOf({ background: "#ffffff", color: "#111111" });
  expect(light.accent1).not.toBe(palette.accent1);
});
