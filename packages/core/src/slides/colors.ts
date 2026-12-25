import type { Look } from "../theme";
import { contrast } from "../theme";
import type { Color, Palette, ThemeColor } from "./model";
import { themeColors } from "./model";

const THEME_COLOR = /^([a-z]+[1-6]?)(?::(-?\d{1,2}))?$/;

/** Every colour as hex. A colour that the theme does not know becomes the colour of its words. */
export function hexColor(color: Color, palette: Palette): string {
  if (color.startsWith("#")) return color;
  const [, name, change] = THEME_COLOR.exec(color) ?? [];
  const base = palette[name as ThemeColor] ?? palette.text;
  return change ? shade(base, Number(change)) : base;
}

export function isThemeColor(color: Color): boolean {
  const name = THEME_COLOR.exec(color)?.[1];
  return themeColors.some((one) => one === name);
}

/** 40 makes a colour 40% lighter, -25 makes it 25% darker. */
export function shade(hex: string, percent: number): string {
  const [hue, saturation, light] = toHsl(hex);
  const part = Math.abs(percent) / 100;
  return fromHsl([hue, saturation, light * (1 - part) + (percent > 0 ? part : 0)]);
}

/** How much of the second colour, from 0 to 1. */
export function mix(a: string, b: string, part: number): string {
  const other = channels(b);
  return toHex(channels(a).map((value, index) => value + (other[index]! - value) * part));
}

export const channels = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

export function toHex(values: number[]): string {
  const part = (value: number) =>
    Math.min(Math.max(Math.round(value), 0), 255)
      .toString(16)
      .padStart(2, "0");
  return `#${values.map(part).join("")}`;
}

export function toHsl(hex: string): [number, number, number] {
  const [red, green, blue] = channels(hex).map((value) => value / 255) as [number, number, number];
  const high = Math.max(red, green, blue);
  const low = Math.min(red, green, blue);
  const light = (high + low) / 2;
  const range = high - low;
  if (range === 0) return [0, 0, light];
  const saturation = range / (1 - Math.abs(2 * light - 1));
  const hue =
    high === red
      ? ((green - blue) / range) % 6
      : high === green
        ? (blue - red) / range + 2
        : (red - green) / range + 4;
  return [(hue * 60 + 360) % 360, saturation, light];
}

export function fromHsl([hue, saturation, light]: [number, number, number]): string {
  const strength = saturation * Math.min(light, 1 - light);
  const channel = (offset: number) => {
    const at = (offset + hue / 30) % 12;
    return 255 * (light - strength * Math.max(-1, Math.min(at - 3, 9 - at, 1)));
  };
  return toHex([channel(0), channel(8), channel(4)]);
}

const onDark = ["#f4bd3f", "#8fb4ff", "#7fd6b0", "#f49a86", "#c9a8f7", "#73d3ea"] as const;
const onLight = ["#1b45a8", "#a84a0b", "#0f6e62", "#ad1f38", "#6a35c2", "#0b6a86"] as const;

/** Colours that go with a look of the church, which has only a background and words. */
export function paletteOf({ background, color }: Pick<Look, "background" | "color">): Palette {
  const accents = contrast(color, "#000000") > contrast(color, "#ffffff") ? onDark : onLight;
  const [accent1, accent2, accent3, accent4, accent5, accent6] = accents;
  return {
    back: background,
    text: color,
    panel: mix(background, color, 0.12),
    soft: mix(color, background, 0.25),
    accent1,
    accent2,
    accent3,
    accent4,
    accent5,
    accent6,
  };
}
