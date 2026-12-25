import { channels, fromHsl, mix, toHex, toHsl } from "../slides/colors";
import type { Color, Fill, Palette, Stroke, ThemeColor } from "../slides/model";
import type { Xml } from "./xml";
import { all, child, find } from "./xml";

/** Colours, fonts and styles that a file brings, for one of its masters. */
export interface FileTheme {
  /** dk1, lt1, dk2, lt2, accent1 to accent6, hlink and folHlink, as hex. */
  colors: Record<string, string>;
  /** What the master calls bg1, tx1, bg2 and tx2. */
  map: Record<string, string>;
  /** Only the first master becomes the design. Colours of the others are written out as hex. */
  isMain: boolean;
  fonts: { heading: string; body: string };
  fills: Xml[];
  backgrounds: Xml[];
  lines: Xml[];
  effects: Xml[];
}

export interface Paint {
  color: Color;
  /** From 0 to 100. */
  opacity: number;
}

const names: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  lime: "#00ff00",
  blue: "#0000ff",
  yellow: "#ffff00",
  orange: "#ffa500",
  purple: "#800080",
  gray: "#808080",
  grey: "#808080",
  ltGray: "#d3d3d3",
  dkGray: "#a9a9a9",
  silver: "#c0c0c0",
  navy: "#000080",
  maroon: "#800000",
  teal: "#008080",
  olive: "#808000",
  cyan: "#00ffff",
  magenta: "#ff00ff",
  brown: "#a52a2a",
  gold: "#ffd700",
  pink: "#ffc0cb",
};
const usualMap: Record<string, string> = { bg1: "lt1", tx1: "dk1", bg2: "lt2", tx2: "dk2" };
const ours: Record<string, ThemeColor> = { bg1: "back", tx1: "text", bg2: "panel", tx2: "soft" };

/** Percentages are written in thousandths, and by some programs as 40%. */
export const percentOf = (value: string | undefined, usual = 0): number => {
  if (value === undefined) return usual;
  const number = value.endsWith("%") ? parseFloat(value) * 1000 : Number(value);
  return Number.isFinite(number) ? number / 100_000 : usual;
};
export const numberOf = (value: string | undefined, usual = 0): number => {
  const number = Number(value ?? usual);
  return Number.isFinite(number) ? number : usual;
};

const hex6 = /^[\da-f]{6}$/i;

export function themeHex({ colors, map }: FileTheme, name: string): string {
  return colors[map[name] ?? usualMap[name] ?? name] ?? "#000000";
}

export const paletteOfFile = (theme: FileTheme): Palette => {
  const accent = (index: number) => themeHex(theme, `accent${index}`);
  return {
    back: themeHex(theme, "bg1"),
    text: themeHex(theme, "tx1"),
    panel: themeHex(theme, "bg2"),
    soft: themeHex(theme, "tx2"),
    accent1: accent(1),
    accent2: accent(2),
    accent3: accent(3),
    accent4: accent(4),
    accent5: accent(5),
    accent6: accent(6),
  };
};

/** Our own name for a colour of the theme, so that it changes with the design. */
function ownName({ isMain, map }: FileTheme, name: string): string | undefined {
  if (!isMain) return undefined;
  if (/^accent[1-6]$/.test(name)) return name;
  if (ours[name]) return ours[name];
  const mapped = Object.keys(ours).find((one) => (map[one] ?? usualMap[one]) === name);
  return mapped && ours[mapped];
}

/** Reads the colour inside an element such as solidFill. Around is the colour that a style takes. */
export function readColor(holder: Xml | undefined, theme: FileTheme, around?: Paint): Paint | null {
  for (const node of holder?.children ?? []) {
    const base = readBase(node, theme, around);
    if (base) return change(node, base);
  }
  return null;
}

interface Base {
  hex: string;
  name?: string | undefined;
  opacity: number;
}

function readBase(node: Xml, theme: FileTheme, around?: Paint): Base | null {
  const { val = "", lastClr = "" } = node.attributes;
  switch (node.name) {
    case "srgbClr":
      return { hex: hex6.test(val) ? `#${val.toLowerCase()}` : "#000000", opacity: 100 };
    case "sysClr":
      return {
        hex: hex6.test(lastClr)
          ? `#${lastClr.toLowerCase()}`
          : /window$/i.test(val)
            ? "#ffffff"
            : "#000000",
        opacity: 100,
      };
    case "schemeClr": {
      if (val !== "phClr") {
        return { hex: themeHex(theme, val), name: ownName(theme, val), opacity: 100 };
      }
      if (!around) return { hex: "#000000", opacity: 100 };
      const { color, opacity } = around;
      if (color.startsWith("#")) return { hex: color, opacity };
      const own = color.split(":")[0]!;
      const palette = paletteOfFile(theme) as Record<string, string>;
      return { hex: palette[own] ?? "#000000", name: own === color ? own : undefined, opacity };
    }
    case "prstClr":
      return { hex: names[val] ?? readShade(val), opacity: 100 };
    case "scrgbClr": {
      const { r, g, b } = node.attributes;
      const part = (value: string | undefined) => fromLinear(percentOf(value)) * 255;
      return { hex: toHex([part(r), part(g), part(b)]), opacity: 100 };
    }
    case "hslClr": {
      const { hue, sat, lum } = node.attributes;
      return {
        hex: fromHsl([(numberOf(hue) / 60_000) % 360, percentOf(sat), percentOf(lum)]),
        opacity: 100,
      };
    }
    default:
      return null;
  }
}

const fromLinear = (value: number) =>
  value <= 0.003_130_8 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
/** Such as dkBlue and ltGreen. */
function readShade(name: string): string {
  const [, how, rest = ""] = /^(dk|dark|lt|light|med|medium)(.+)$/.exec(name) ?? [];
  const base = names[rest.toLowerCase()];
  if (!base) return "#808080";
  return how!.startsWith("l") ? mix(base, "#ffffff", 0.5) : mix(base, "#000000", 0.4);
}

function change(node: Xml, base: Base): Paint {
  let { hex, name, opacity } = base;
  const value = (key: string) => {
    const found = child(node, key);
    return found && percentOf(found.attributes["val"]);
  };
  const [mod, off] = [value("lumMod"), value("lumOff")];
  const others = node.children.filter(
    ({ name: key }) => !["lumMod", "lumOff", "alpha", "alphaOff", "alphaMod"].includes(key),
  );
  const alpha = value("alpha");
  if (alpha !== undefined) opacity = Math.round(alpha * 100);
  opacity = Math.min(Math.max(opacity, 0), 100);
  if (name && others.length === 0) {
    if (mod === undefined && off === undefined) return { color: name, opacity };
    const [darker, lighter] = [Math.round((mod ?? 1) * 100), Math.round((off ?? 0) * 100)];
    const isLighter = lighter > 0 && lighter < 100 && Math.abs(darker + lighter - 100) <= 1;
    const isDarker = lighter === 0 && darker > 0 && darker < 100;
    if (isLighter || isDarker) {
      return { color: `${name}:${isLighter ? lighter : darker - 100}`, opacity };
    }
  }
  for (const { name: key, attributes } of node.children) {
    const part = percentOf(attributes["val"], 1);
    // PowerPoint mixes light and not numbers: black with a tint of 75% is a middle grey.
    if (key === "tint") hex = byLight(hex, (light) => light * part + 1 - part);
    else if (key === "shade") hex = byLight(hex, (light) => light * part);
    else if (key === "gray") hex = fromHsl([0, 0, toHsl(hex)[2]]);
    else if (key === "inv") hex = toHex(channels(hex).map((one) => 255 - one));
    else {
      const [hue, saturation, light] = toHsl(hex);
      if (key === "lumMod") hex = fromHsl([hue, saturation, clamp(light * part)]);
      if (key === "lumOff") hex = fromHsl([hue, saturation, clamp(light + part)]);
      if (key === "lum") hex = fromHsl([hue, saturation, clamp(part)]);
      if (key === "satMod") hex = fromHsl([hue, clamp(saturation * part), light]);
      if (key === "satOff") hex = fromHsl([hue, clamp(saturation + part), light]);
      if (key === "hueOff") {
        const turn = numberOf(attributes["val"]) / 60_000;
        hex = fromHsl([(((hue + turn) % 360) + 360) % 360, saturation, light]);
      }
    }
  }
  return { color: hex, opacity };
}

const toLinear = (value: number) =>
  value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const byLight = (hex: string, how: (light: number) => number) =>
  toHex(channels(hex).map((value) => fromLinear(clamp(how(toLinear(value / 255)))) * 255));

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/** What fills a shape. Null is nothing at all, and undefined means that nobody said. */
export type FilePaint = { fill: Fill } | { picture: Xml } | null;

const paints = ["noFill", "solidFill", "gradFill", "blipFill", "pattFill", "grpFill"];

export function readPaint(
  properties: Xml | undefined,
  theme: FileTheme,
  group: FilePaint | undefined,
  around?: Paint,
): FilePaint | undefined {
  const node = properties?.children.find(({ name }) => paints.includes(name));
  return node && paintOf(node, theme, group, around);
}

const fillOf = ({ color, opacity }: Paint): Fill => ({
  color,
  ...(opacity < 100 && { opacity }),
});

function paintOf(
  node: Xml,
  theme: FileTheme,
  group: FilePaint | undefined,
  around?: Paint,
): FilePaint {
  switch (node.name) {
    case "solidFill": {
      const paint = readColor(node, theme, around);
      return paint && { fill: fillOf(paint) };
    }
    case "gradFill": {
      const stops = all(child(node, "gsLst"), "gs")
        .map((stop) => ({
          at: percentOf(stop.attributes["pos"]),
          paint: readColor(stop, theme, around),
        }))
        .toSorted((a, b) => a.at - b.at);
      const [first, last] = [stops[0]?.paint, stops.at(-1)?.paint];
      if (!first || !last) return null;
      const angle = Math.round(numberOf(child(node, "lin")?.attributes["ang"], 5_400_000) / 60_000);
      const opacity = Math.round((first.opacity + last.opacity) / 2);
      return {
        fill: {
          color: first.color,
          to: last.color,
          angle: angle % 360,
          ...(opacity < 100 && { opacity }),
        },
      };
    }
    case "pattFill": {
      // From the last row, a pattern is one colour between its two.
      const paint = readColor(child(node, "fgClr"), theme, around);
      const back = readColor(child(node, "bgClr"), theme, around);
      const chosen = back ?? paint;
      return chosen && { fill: fillOf(chosen) };
    }
    case "blipFill":
      return { picture: node };
    case "grpFill":
      return group ?? null;
    default:
      return null;
  }
}

/** The fill or line that a style of the theme gives, by its number. */
export function styled(list: Xml[], reference: Xml | undefined): Xml | undefined {
  const index = numberOf(reference?.attributes["idx"]);
  return index > 0 ? list[(index - 1) % 1000] : undefined;
}

const dashes: Record<string, "dash" | "dot"> = { sysDot: "dot", dot: "dot" };
const POINT = 12_700;

/** The line around a shape. Later ones only say what the ones before left open. */
export function readStroke(
  lines: (Xml | undefined)[],
  theme: FileTheme,
  around?: Paint,
): Stroke | null {
  const known = lines.filter((one) => one !== undefined);
  const painted = known.find((one) =>
    one.children.some(({ name }) => ["noFill", "solidFill", "gradFill", "pattFill"].includes(name)),
  );
  const paint = readPaint(painted, theme, undefined, around);
  if (!paint || !("fill" in paint) || paint.fill.opacity === 0) return null;
  const width = known.find(({ attributes }) => attributes["w"] !== undefined)?.attributes["w"];
  const dash = known.map((one) => child(one, "prstDash")?.attributes["val"]).find(Boolean);
  return {
    color: paint.fill.color,
    width: Math.min(Math.max(numberOf(width, 9525) / POINT, 0.25), 200),
    ...(dash && dash !== "solid" && { dash: dashes[dash] ?? "dash" }),
  };
}

export function readTheme(
  root: Xml | null,
  map: Record<string, string>,
  isMain: boolean,
): FileTheme {
  const elements = child(root ?? undefined, "themeElements");
  const colors: Record<string, string> = {};
  const plain: FileTheme = {
    colors,
    map,
    isMain,
    fonts: { heading: "clear", body: "clear" },
    fills: [],
    backgrounds: [],
    lines: [],
    effects: [],
  };
  for (const one of child(elements, "clrScheme")?.children ?? []) {
    const paint = readColor(one, plain);
    if (paint) colors[one.name] = paint.color;
  }
  const format = child(elements, "fmtScheme");
  const list = (name: string) => child(format, name)?.children ?? [];
  const font = (name: string) =>
    cleanFont(find(elements, "fontScheme", name, "latin")?.attributes["typeface"]) ?? "clear";
  return {
    ...plain,
    fonts: { heading: font("majorFont"), body: font("minorFont") },
    fills: list("fillStyleLst"),
    backgrounds: list("bgFillStyleLst"),
    lines: list("lnStyleLst"),
    effects: list("effectStyleLst"),
  };
}

/** The name of a font goes into a style, so anything strange is left out. */
export function cleanFont(name: string | undefined): string | undefined {
  const clean = name
    ?.replace(/["'\\;{}<>\n]/g, "")
    .trim()
    .slice(0, 100);
  return clean || undefined;
}
