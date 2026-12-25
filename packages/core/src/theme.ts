export const alignments = ["left", "center", "right"] as const;
export const places = ["top", "middle", "bottom"] as const;

/** How a slide looks. Colours are CSS hex colours, such as #000000. */
export interface Look {
  background: string;
  /** Light that rises from the bottom of the screen. Not seen behind a picture. */
  glow?: string;
  /** The id of a picture, a video or a moving scene. The background colour shows until it is there, or when it is lost. */
  picture?: string;
  /** From 0 to 90: how much of the picture is covered, so that words stand out. */
  dim: number;
  color: string;
  /** One of ours (clear, serif or wide), or the name of a font on this computer. */
  font: string;
  /** 100 is the usual size. Long words still get smaller until they fit. */
  size: number;
  bold: boolean;
  capitals: boolean;
  align: (typeof alignments)[number];
  place: (typeof places)[number];
  shadow: boolean;
  outline: boolean;
  /** A still picture moves very slowly, as if one walks towards it. */
  drift: boolean;
  /** Slides melt into each other. Without it they change at once. */
  fade: boolean;
}

export interface Theme {
  id: string;
  name: string;
  look: Look;
}

/** The darkest and brightest parts of a picture, as luminance from 0 to 1. */
export interface Brightness {
  darkest: number;
  brightest: number;
}

export interface Picture extends Brightness {
  id: string;
  name: string;
}

export const plainLook: Look = {
  background: "#0a1632",
  dim: 0,
  color: "#f8fafe",
  font: "clear",
  size: 100,
  bold: true,
  capitals: false,
  align: "center",
  place: "middle",
  shadow: false,
  outline: false,
  drift: false,
  fade: true,
};

/** Scenes are drawn by packages/ui/src/scenes.ts, pictures by scripts/backgrounds/draw.py. */
export const starterPictures: Picture[] = [
  { id: "scene:river", name: "River", darkest: 0.004, brightest: 0.294 },
  { id: "scene:sea", name: "Sea", darkest: 0.007, brightest: 0.422 },
  { id: "scene:heavens", name: "Heavens", darkest: 0.002, brightest: 0.057 },
  { id: "scene:aurora", name: "Aurora", darkest: 0.001, brightest: 0.267 },
  { id: "scene:rays", name: "Light", darkest: 0.005, brightest: 0.165 },
  { id: "scene:candlelight", name: "Candlelight", darkest: 0.003, brightest: 0.14 },
  { id: "starter:sunrise", name: "Sunrise", darkest: 0.012, brightest: 0.462 },
  { id: "starter:mountains", name: "Mountains", darkest: 0.011, brightest: 0.203 },
  { id: "starter:parchment", name: "Parchment", darkest: 0.466, brightest: 0.733 },
];

export function isMoving(picture: string): boolean {
  return picture.startsWith("scene:") || /\.(mp4|webm|gif)$/.test(picture);
}

/** Contrast that WCAG asks for normal text. Words on a wall are large, but halls are bright. */
const READABLE = 4.5;
const MOST_DIM = 90;

const make = (id: string, name: string, part: Partial<Look>): Theme => {
  const look = { ...plainLook, ...part };
  const picture = starterPictures.find((one) => one.id === look.picture);
  return { id, name, look: picture ? { ...look, dim: dimFor(look, picture), shadow: true } : look };
};

/** The first one is ours, and the one a new church starts with. */
export const builtInThemes: Theme[] = [
  make("sapphire", "Sapphire", { glow: "#2653b8" }),
  make("river", "River", { background: "#2b2350", picture: "scene:river" }),
  make("rays", "Light", { background: "#13224d", picture: "scene:rays" }),
  make("heavens", "Heavens", { background: "#070f2c", picture: "scene:heavens" }),
  make("sea", "Sea", { background: "#123f59", picture: "scene:sea" }),
  make("aurora", "Aurora", { background: "#08202f", picture: "scene:aurora" }),
  make("candlelight", "Candlelight", {
    background: "#3a1a0d",
    picture: "scene:candlelight",
    font: "serif",
  }),
  make("sunrise", "Sunrise", { background: "#2b2350", picture: "starter:sunrise", drift: true }),
  make("mountains", "Mountains", {
    background: "#1d3a63",
    picture: "starter:mountains",
    drift: true,
  }),
  {
    id: "parchment",
    name: "Parchment",
    look: {
      ...plainLook,
      background: "#e9d9bb",
      picture: "starter:parchment",
      color: "#33200d",
      font: "serif",
    },
  },
  make("black", "Plain black", { background: "#000000", color: "#ffffff" }),
  make("forest", "Forest", { background: "#0b2a20", color: "#f6fbf7", glow: "#1d6148" }),
  make("wine", "Wine", { background: "#2a0c17", color: "#fff7f5", glow: "#7a2340" }),
  make("light", "White", { background: "#f8fafe", color: "#0d1c40", glow: "#cfdcf8" }),
];

/** A theme that was deleted does not stop a song: the church's theme takes its place. */
export function findTheme(themes: Theme[], songTheme: string | undefined, church: string): Theme {
  const find = (id: string | undefined) => themes.find((theme) => theme.id === id);
  return find(songTheme) ?? find(church) ?? builtInThemes[0]!;
}

/** The colour that covers a picture and outlines words: the opposite of the words. */
export function veil(color: string): string {
  return luminance(color) > 0.18 ? "#000000" : "#ffffff";
}

/** The least cover, in steps of 5, that makes words readable on every part of the picture. */
export function dimFor({ color }: Pick<Look, "color">, picture: Brightness): number {
  for (let dim = 0; dim < MOST_DIM; dim += 5) {
    if (contrastOn(color, picture, dim) >= READABLE) return dim;
  }
  return MOST_DIM;
}

export function isReadable(look: Look, picture?: Brightness): boolean {
  if (look.picture && picture) return contrastOn(look.color, picture, look.dim) >= READABLE;
  return [look.background, look.glow ?? look.background].every(
    (behind) => contrast(behind, look.color) >= READABLE,
  );
}

/** From 1, unreadable, to 21, black on white. The WCAG formula. */
export function contrast(a: string, b: string): number {
  return ratio(luminance(a), luminance(b));
}

/** Browsers mix colours before they become light, so mix them the same way. */
function contrastOn(color: string, { darkest, brightest }: Brightness, dim: number): number {
  const cover = veil(color) === "#ffffff" ? 1 : 0;
  const part = dim / 100;
  const covered = (light: number) => toLight(toValue(light) * (1 - part) + cover * part);
  const words = luminance(color);
  return Math.min(ratio(covered(darkest), words), ratio(covered(brightest), words));
}

function ratio(a: number, b: number): number {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function toLight(value: number): number {
  return value <= 0.040_45 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function toValue(light: number): number {
  return light <= 0.003_130_8 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055;
}

function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) =>
    toLight(parseInt(hex.slice(start, start + 2), 16) / 255),
  );
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}
