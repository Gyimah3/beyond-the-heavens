import type {
  Anchor,
  BoxObject,
  Color,
  Paragraph,
  RunStyle,
  TextAlign,
  TextRun,
} from "../slides/model";
import { DEEPEST_LEVEL } from "../slides/model";
import type { FileTheme, Paint } from "./paint";
import { cleanFont, numberOf, percentOf, readColor } from "./paint";
import type { Relations } from "./parts";
import type { Xml } from "./xml";
import { all, child, textOfXml } from "./xml";

const POINT = 12_700;
const USUAL_SIZE = 18;
const LONGEST_RUN = 20_000;
const MOST_PARAGRAPHS = 1000;

/** Where the style of words can come from, the strongest first. */
export interface TextStyles {
  /** What this shape says itself about each level. */
  own: Xml | undefined;
  /** The colour that the style of the shape gives. It is stronger than what the master says. */
  reference: Paint | null;
  /** The same places on the layout and the master, and what the file says about all text. */
  inherited: (Xml | undefined)[];
}

export interface TextContext {
  theme: FileTheme;
  relations: Relations;
  slideNumber: number;
  /** The font that these words have in our own design. */
  usualFont: string;
  /** What could not be read. */
  onMissing: (what: "formula" | "media") => void;
}

const levelOf = (list: Xml | undefined, level: number) =>
  child(list, `lvl${level + 1}pPr`) ?? child(list, "defPPr");

const aligns: Record<string, TextAlign> = {
  l: "left",
  ctr: "center",
  r: "right",
  just: "justify",
  dist: "justify",
};

interface Read {
  words: Paragraph[];
  size: number;
}

const emptyLine: Xml = { name: "p", attributes: {}, children: [], text: "" };

export function readWords(body: Xml | undefined, styles: TextStyles, context: TextContext): Read {
  const found = all(body, "p").slice(0, MOST_PARAGRAPHS);
  // An empty place on a layout still says how large words will be there.
  const paragraphs = found.length > 0 ? found : [emptyLine];
  let after = 0;
  let base: number | undefined;
  const words = paragraphs.map((node): Paragraph => {
    const own = child(node, "pPr");
    const level = Math.min(Math.max(numberOf(own?.attributes["lvl"]), 0), 8);
    const levels = [
      own,
      levelOf(styles.own, level),
      ...styles.inherited.map((list) => levelOf(list, level)),
    ];
    const attribute = (name: string) =>
      levels.find((one) => one?.attributes[name] !== undefined)?.attributes[name];
    const part = (name: string) => levels.map((one) => child(one, name)).find(Boolean);
    const runs = readRuns(node, levels.slice(1), styles, context);
    const size = Math.max(...runs.map((run) => run.size ?? USUAL_SIZE));
    base ??= runs[0]!.size;
    const space = (name: string) => {
      const holder = part(name);
      const points = child(holder, "spcPts")?.attributes["val"];
      if (points !== undefined) return numberOf(points) / 100;
      return percentOf(child(holder, "spcPct")?.attributes["val"]) * size * 1.2;
    };
    const before = Math.min(Math.max(Math.round((space("spcBef") + after) * 10) / 10, 0), 2000);
    after = space("spcAft");
    const lines = part("lnSpc");
    const exact = child(lines, "spcPts")?.attributes["val"];
    const spacing =
      exact === undefined
        ? percentOf(child(lines, "spcPct")?.attributes["val"], 1)
        : numberOf(exact) / 100 / (size * 1.2);
    const align = aligns[attribute("algn") ?? "l"] ?? "left";
    return {
      align,
      list: listOf(levels),
      ...(level > 0 && { level: Math.min(level, DEEPEST_LEVEL) }),
      ...(spacing !== 1 && { spacing: Math.min(Math.max(spacing, 0.1), 10) }),
      ...(before > 0 && { before }),
      runs,
    };
  });
  const size = base ?? USUAL_SIZE;
  return { words: words.map((paragraph) => withoutUsual(paragraph, size)), size };
}

/** Nobody needs to see the size again on every word when all have the same. */
function withoutUsual(paragraph: Paragraph, usual: number): Paragraph {
  if (paragraph.level) return paragraph;
  const runs = paragraph.runs.map((run): TextRun => {
    if (run.size !== usual) return run;
    const { size: _size, ...rest } = run;
    return rest;
  });
  return { ...paragraph, runs };
}

function listOf(levels: (Xml | undefined)[]): "none" | "bullet" | "number" {
  for (const one of levels) {
    for (const { name } of one?.children ?? []) {
      if (name === "buNone") return "none";
      if (name === "buAutoNum") return "number";
      if (name === "buChar" || name === "buBlip") return "bullet";
    }
  }
  return "none";
}

function readRuns(
  node: Xml,
  levels: (Xml | undefined)[],
  styles: TextStyles,
  context: TextContext,
): TextRun[] {
  const runs: TextRun[] = [];
  const add = (text: string, properties: Xml | undefined) => {
    const [style, isCapital] = readStyle(properties, levels, styles, context);
    const shown = (isCapital ? text.toUpperCase() : text).slice(0, LONGEST_RUN);
    const last = runs.at(-1);
    const { text: _text, ...before } = last ?? { text: "" };
    if (last && JSON.stringify(before) === JSON.stringify(style)) last.text += shown;
    else runs.push({ text: shown, ...style });
  };
  for (const part of node.children) {
    const properties = child(part, "rPr");
    if (part.name === "r") add(clean(textOfXml(child(part, "t"))), properties);
    else if (part.name === "br") add("\n", properties);
    else if (part.name === "fld") {
      const isNumber = part.attributes["type"] === "slidenum";
      const text = isNumber ? `${context.slideNumber}` : clean(textOfXml(child(part, "t")));
      add(text, properties);
    } else if (part.name === "m" || part.name === "oMath" || part.name === "oMathPara") {
      context.onMissing("formula");
    }
  }
  const filled = runs.filter(({ text }) => text !== "");
  if (filled.length > 0) return filled.slice(0, 2000);
  return [{ text: "", ...readStyle(child(node, "endParaRPr"), levels, styles, context)[0] }];
}

// Two spaces and tabs stay. Line ends inside a run mean nothing in the file.
const clean = (text: string) => text.replace(/[\r\n]+/g, " ").replaceAll("\u000B", "\n");

const isOn = (value: string | undefined) => value === "1" || value === "true";

/** The style, and whether all letters are capitals. */
function readStyle(
  properties: Xml | undefined,
  levels: (Xml | undefined)[],
  { reference }: TextStyles,
  { theme, relations, usualFont }: TextContext,
): [RunStyle, boolean] {
  const sources = [properties, ...levels.map((one) => child(one, "defRPr"))];
  const attribute = (name: string) =>
    sources.find((one) => one?.attributes[name] !== undefined)?.attributes[name];
  const size = Math.min(Math.max(numberOf(attribute("sz"), 1800) / 100, 1), 1000);
  const link = child(properties, "hlinkClick");
  const isLink = link !== undefined && relations.has(link.attributes["r:id"] ?? "");
  const color: Color = isLink
    ? readColorOf([properties], theme, null, true)
    : readColorOf(sources, theme, reference, false);
  const typeface = sources.map((one) => child(one, "latin")?.attributes["typeface"]).find(Boolean);
  const font = fontOf(typeface, theme);
  const raised = percentOf(attribute("baseline"));
  const underline = attribute("u");
  const strike = attribute("strike");
  const style: RunStyle = {
    size,
    color,
    bold: isOn(attribute("b")),
    ...(isOn(attribute("i")) && { italic: true }),
    ...((isLink || (underline && underline !== "none")) && { underline: true }),
    ...(strike && strike !== "noStrike" && { strike: true }),
    ...(font !== usualFont && { font }),
    ...(raised !== 0 && { raised: raised > 0 ? "up" : "down" }),
  };
  return [style, attribute("cap") === "all"];
}

function readColorOf(
  sources: (Xml | undefined)[],
  theme: FileTheme,
  reference: Paint | null,
  isLink: boolean,
): Color {
  // The first two are the words and the shape themselves. A style of the shape comes after them.
  for (const [index, source] of sources.entries()) {
    if (index === 2 && reference) return reference.color;
    const gradient = child(child(child(source, "gradFill"), "gsLst"), "gs");
    const paint = readColor(child(source, "solidFill") ?? gradient, theme);
    if (paint) return paint.color;
  }
  if (isLink) return theme.colors["hlink"] ?? "#0563c1";
  return reference?.color ?? (theme.isMain ? "text" : (theme.colors["dk1"] ?? "#000000"));
}

function fontOf(typeface: string | undefined, { fonts }: FileTheme): string {
  if (!typeface || typeface.startsWith("+mn")) return fonts.body;
  if (typeface.startsWith("+mj")) return fonts.heading;
  return cleanFont(typeface) ?? fonts.body;
}

export interface BodyStyle extends Pick<BoxObject, "fit" | "inset"> {
  anchor: Anchor;
  /** Degrees that the words are turned inside the shape. */
  turned: number;
  wraps: boolean;
}

const anchorOf: Record<string, Anchor> = { t: "top", ctr: "middle", b: "bottom" };
const turns: Record<string, number> = { vert: 90, eaVert: 90, vert270: 270 };

/** Where words are in their shape. The first ones are stronger. */
export function readBody(bodies: (Xml | undefined)[]): BodyStyle {
  const properties = bodies.map((one) => child(one, "bodyPr"));
  const attribute = (name: string) =>
    properties.find((one) => one?.attributes[name] !== undefined)?.attributes[name];
  const space = (name: string, usual: number) =>
    Math.min(Math.max(numberOf(attribute(name), usual) / POINT, 0), 2000);
  const fitting = properties
    .flatMap((one) => one?.children ?? [])
    .find(({ name }) => ["normAutofit", "spAutoFit", "noAutofit"].includes(name));
  return {
    anchor: anchorOf[attribute("anchor") ?? "t"] ?? "top",
    turned: turns[attribute("vert") ?? ""] ?? 0,
    wraps: attribute("wrap") !== "none",
    fit: fitting?.name === "normAutofit" ? "shrink" : "none",
    inset: [
      space("lIns", 91_440),
      space("tIns", 45_720),
      space("rIns", 91_440),
      space("bIns", 45_720),
    ],
  };
}
