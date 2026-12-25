export const fontNames = ["clear", "serif", "wide"] as const;
export type FontName = (typeof fontNames)[number];

/** Colours are CSS hex colours, such as #000000. */
export interface Theme {
  background: string;
  color: string;
  font: FontName;
  /** Light that rises from the bottom of the screen. */
  glow?: string;
}

export const themes = {
  sapphire: { background: "#0a1632", color: "#f8fafe", font: "clear", glow: "#2653b8" },
  black: { background: "#000000", color: "#ffffff", font: "clear" },
  forest: { background: "#0b2a20", color: "#f6fbf7", font: "clear", glow: "#1d6148" },
  wine: { background: "#2a0c17", color: "#fff7f5", font: "clear", glow: "#7a2340" },
  light: { background: "#f8fafe", color: "#0d1c40", font: "clear", glow: "#cfdcf8" },
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof themes;

/** From 1, unreadable, to 21, black on white. The WCAG formula. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}
