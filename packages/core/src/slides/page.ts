import type { Slide } from "../live";
import { contrast, veil } from "../theme";
import type { Look } from "../theme";
import { hexColor } from "./colors";
import type { Slot } from "./layouts";
import { findSlot, rescale } from "./layouts";
import type {
  Anchor,
  BoxObject,
  Color,
  Crop,
  Design,
  Fill,
  Frame,
  LineEnd,
  Paragraph,
  PathStep,
  PictureObject,
  Point,
  Presentation,
  PresentationSlide,
  Shape,
  Size,
  SlideObject,
  SlotAlign,
  Stroke,
  TableCell,
  TextAlign,
  TextFit,
  TextRun,
  Transition,
} from "./model";
import { sizeOf, wideSize } from "./model";
import { insideOf } from "./shapes";
import { isEmpty, textOf } from "./words";

/** The size of words in a box that is not part of a layout. */
export const USUAL_SIZE = 28;
const TABLE_SIZE = 22;
/** Every level is a little smaller than the one above it. */
const LEVEL_SIZES = [1, 0.88, 0.8, 0.74, 0.7];
const BULLETS = ["•", "–", "•", "–", "•"];
/** From this weight on, letters count as bold. */
const [PLAIN, STRONG, BOLD] = [400, 600, 700];

export interface DrawnFill {
  color: string;
  to?: string;
  angle?: number;
  opacity?: number;
}

export interface DrawnRun {
  text: string;
  font: string;
  size: number;
  color: string;
  weight: number;
  italic?: true;
  underline?: true;
  strike?: true;
  capitals?: true;
  raised?: "up" | "down";
}

export interface DrawnParagraph {
  runs: DrawnRun[];
  align: TextAlign;
  /** The bullet or the number in front of it. */
  marker?: string;
  level: number;
  spacing: number;
  before: number;
  /** When it appears, if not at once. */
  step?: number;
}

export interface DrawnText {
  paragraphs: DrawnParagraph[];
  anchor: Anchor;
  /** Room between the frame and the words: left, top, right, bottom. */
  inset: [number, number, number, number];
  fit: TextFit;
  /** Makes the words this much smaller after they fit. For looks with small words. */
  after?: number;
  shadow?: true;
  /** The colour of a line around each letter. */
  outline?: string;
  shadowColor?: string;
  /** Only while editing: this is what to do here, not words of the slide. */
  isPrompt?: true;
}

interface DrawnBase {
  id: string;
  frame: Frame;
  rotation: number;
  step?: number;
  effect?: "appear" | "fade";
}

export interface DrawnBox extends DrawnBase {
  kind: "box";
  shape: Shape;
  path?: PathStep[];
  round?: number;
  flip?: "x" | "y" | "both";
  fill?: DrawnFill;
  stroke?: Stroke;
  shadow?: true;
  text?: DrawnText;
}

export interface DrawnPicture extends DrawnBase {
  kind: "picture";
  picture?: string;
  about?: string;
  fit: PictureObject["fit"];
  focus?: Point;
  crop?: Crop;
  shape?: Shape;
  path?: PathStep[];
  round?: number;
  stroke?: Stroke;
  shadow?: true;
  opacity?: number;
  /** Only while editing, for a place that waits for a picture. */
  prompt?: DrawnText;
}

export interface DrawnLine extends DrawnBase {
  kind: "line";
  rising?: true;
  stroke: Stroke;
  start?: LineEnd;
  end?: LineEnd;
}

export interface DrawnCell {
  text: DrawnText;
  fill?: DrawnFill;
  across?: number;
  down?: number;
}

export interface DrawnTable extends DrawnBase {
  kind: "table";
  columns: number[];
  heights?: number[];
  rows: (DrawnCell | null)[][];
  line: string;
}

export type DrawnObject = DrawnBox | DrawnPicture | DrawnLine | DrawnTable;

/** A slide in which everything is decided. It holds nothing that the church may not see. */
export interface Page extends Size {
  objects: DrawnObject[];
  /** How many times Next shows something more before the next slide comes. */
  steps: number;
  transition?: Transition;
}

export interface DrawOptions {
  /** What an empty placeholder asks for. Only for the person who edits. */
  prompt?: (object: SlideObject, slot: Slot) => string | undefined;
  /** Someone types here, so what it asks for makes room. */
  editing?: string | undefined;
}

interface Context extends DrawOptions {
  design: Design;
}

const alignOf = (align: SlotAlign, look: Look): TextAlign => {
  if (align === "look") return look.align;
  if (align !== "start") return align;
  return look.align === "center" ? "left" : look.align;
};

const drawFill = ({ color, to, ...rest }: Fill, { colors }: Design): DrawnFill => ({
  ...rest,
  color: hexColor(color, colors),
  ...(to && { to: hexColor(to, colors) }),
});

const drawStroke = (stroke: Stroke, { colors }: Design): Stroke => ({
  ...stroke,
  color: hexColor(stroke.color, colors),
});

/** Words on a shape must be readable, whatever colour someone gives the shape. */
function readableOn(fill: Fill, { colors }: Design): Color {
  if ((fill.opacity ?? 100) < 50) return "text";
  const behind = hexColor(fill.color, colors);
  return contrast(behind, colors.text) >= contrast(behind, colors.back) ? "text" : "back";
}

interface TextDefaults {
  size: number;
  color: Color;
  weight: number;
  font: string;
  capitals: boolean;
  align: TextAlign;
  list?: "bullet";
}

function drawRun(run: TextRun, defaults: TextDefaults, level: number, design: Design): DrawnRun {
  const { text, bold, italic, underline, strike, color, size, font, raised } = run;
  return {
    text,
    font: font ?? defaults.font,
    size: size ?? (level === 0 ? defaults.size : Math.round(defaults.size * LEVEL_SIZES[level]!)),
    color: hexColor(color ?? defaults.color, design.colors),
    weight: bold === undefined ? defaults.weight : bold ? BOLD : PLAIN,
    ...(italic && { italic }),
    ...(underline && { underline }),
    ...(strike && { strike }),
    ...(defaults.capitals && { capitals: true as const }),
    ...(raised && { raised }),
  };
}

function drawParagraphs(
  words: Paragraph[],
  defaults: TextDefaults,
  design: Design,
): DrawnParagraph[] {
  const counts: number[] = [];
  return words.map((paragraph) => {
    const { runs, align, list = defaults.list, level = 0, spacing = 1, before = 0 } = paragraph;
    // An empty point shows no bullet, but the one who types there should see that it is a list.
    let marker = "";
    if (list === "number") {
      counts.length = level + 1;
      counts[level] = (counts[level] ?? 0) + 1;
      marker = `${level % 2 ? String.fromCharCode(96 + ((counts[level] - 1) % 26) + 1) : counts[level]}.`;
    } else {
      counts.length = Math.min(counts.length, level);
      if (list === "bullet") marker = BULLETS[level]!;
    }
    return {
      runs: runs.map((run) => drawRun(run, defaults, level, design)),
      align: align ?? defaults.align,
      ...(marker !== "" && { marker }),
      level,
      spacing,
      before,
    };
  });
}

function drawWords(
  object: Pick<BoxObject, "words" | "anchor" | "align" | "size" | "fit"> & {
    fill?: Fill | undefined;
  },
  inset: DrawnText["inset"],
  slot: Slot | null,
  { design }: Context,
): DrawnText {
  const { look, fonts, heading } = design;
  const isTitle = slot?.kind === "title";
  const { words, anchor = slot?.anchor ?? "top", fit = slot?.fit ?? "none", fill } = object;
  const { align = slot?.align ?? "left", size = slot?.size ?? USUAL_SIZE } = object;
  const scale = slot ? look.size / 100 : 1;
  const isNeat = fit === "neat";
  const plain = look.bold ? STRONG : PLAIN;
  const strong = isTitle ? (heading?.bold ?? look.bold) : slot?.bold;
  // A design may put the title of one layout on a dark area. That place then knows better.
  const slotColor = slot?.color ?? (isTitle ? heading?.color : undefined);
  const defaults: TextDefaults = {
    size: size * (isNeat ? Math.max(scale, 1) : scale),
    color: fill ? readableOn(fill, design) : (slotColor ?? "text"),
    weight: strong === undefined ? plain : strong ? (heading?.bold ? BOLD : STRONG) : PLAIN,
    font: isTitle ? fonts.heading : fonts.body,
    capitals: look.capitals || (isTitle && heading?.capitals === true),
    align: alignOf(align, look),
    ...(slot?.list && { list: slot.list }),
  };
  return {
    paragraphs: drawParagraphs(words, defaults, design),
    anchor: anchor === "look" ? look.place : anchor,
    inset,
    fit,
    ...(isNeat && scale < 1 && { after: scale }),
    // On a shape the words need no help.
    ...(look.shadow && !fill && { shadow: true as const, shadowColor: veil(look.color) }),
    ...(look.outline && !fill && { outline: veil(look.color) }),
  };
}

function drawPrompt(object: SlideObject, slot: Slot, context: Context): DrawnText | undefined {
  const text = context.prompt?.(object, slot);
  if (!text) return undefined;
  const box = object.kind === "box" ? object : { words: [], anchor: "middle" as const };
  // The style that someone already chose for this place counts for what it asks, too.
  const [first = { runs: [{ text: "" }] }] = box.words;
  const words = text.split("\n").map((line) => {
    return { ...first, runs: [{ ...first.runs[0], text: line }] };
  });
  const inset: DrawnText["inset"] = [7.2, 3.6, 7.2, 3.6];
  const isPicture = slot.kind === "picture";
  return {
    ...drawWords(
      { ...box, words },
      object.kind === "box" ? insideOf(object, slot.frame) : inset,
      isPicture ? { ...slot, align: "center", anchor: "middle" } : slot,
      context,
    ),
    isPrompt: true,
  };
}

function drawCell(cell: TableCell, row: number, header: boolean, bands: boolean, context: Context) {
  const { design } = context;
  const isHead = header && row === 0;
  const own: Fill | undefined = isHead
    ? { color: "accent1" }
    : bands && row % 2 === (header ? 0 : 1)
      ? { color: "text", opacity: 8 }
      : undefined;
  const fill = cell.fill ?? own;
  const slot: Slot = {
    kind: "words",
    frame: { x: 0, y: 0, width: 0, height: 0 },
    size: TABLE_SIZE,
    align: "left",
    anchor: "middle",
    fit: "none",
    ...(isHead && { bold: true }),
  };
  const text = drawWords({ ...cell, fill }, [9, 5, 9, 5], slot, {
    ...context,
    design: { ...design, look: { ...design.look, size: 100 } },
  });
  return {
    text,
    ...(fill && { fill: drawFill(fill, design) }),
    ...(cell.across && { across: cell.across }),
    ...(cell.down && { down: cell.down }),
  };
}

const outlineOf = ({ path, round }: Pick<BoxObject, "path" | "round">) => ({
  ...(path && { path }),
  ...(round !== undefined && { round }),
});

/** Null when there is nothing to see. */
function drawObject(object: SlideObject, slot: Slot | null, context: Context): DrawnObject | null {
  const { design } = context;
  const frame = object.frame ?? slot?.frame;
  if (!frame || object.hidden) return null;
  const base = { id: object.id, frame, rotation: object.rotation ?? 0 };
  switch (object.kind) {
    case "line":
      return {
        ...base,
        kind: "line",
        stroke: drawStroke(object.stroke, design),
        ...(object.rising && { rising: true }),
        ...(object.start && { start: object.start }),
        ...(object.end && { end: object.end }),
      };
    case "table":
      return {
        ...base,
        kind: "table",
        columns: object.columns,
        ...(object.heights && { heights: object.heights }),
        line: hexColor("soft", design.colors),
        rows: object.rows.map((cells, row) =>
          cells.map(
            (cell) =>
              cell && drawCell(cell, row, object.header === true, object.bands === true, context),
          ),
        ),
      };
    case "picture": {
      const { picture, about, focus, crop, shape, stroke, shadow, opacity } = object;
      const prompt = !picture && slot && drawPrompt(object, slot, context);
      if (!picture && !prompt) return null;
      return {
        ...base,
        kind: "picture",
        fit: object.fit,
        ...(picture && { picture }),
        ...(about && { about }),
        ...(focus && { focus }),
        ...(crop && { crop }),
        ...(shape && { shape }),
        ...outlineOf(object),
        ...(stroke && { stroke: drawStroke(stroke, design) }),
        ...(shadow && { shadow }),
        ...(opacity !== undefined && { opacity }),
        ...(prompt && { prompt }),
      };
    }
    case "box": {
      const { shape, fill, stroke, shadow, flip, words } = object;
      const empty = isEmpty(words) && object.id !== context.editing;
      const text = empty
        ? slot && drawPrompt(object, slot, context)
        : drawWords(object, insideOf(object, frame), slot, context);
      if (!text && !fill && !stroke && !context.prompt) return null;
      return {
        ...base,
        kind: "box",
        shape,
        ...outlineOf(object),
        ...(flip && { flip }),
        ...(fill && { fill: drawFill(fill, design) }),
        ...(stroke && { stroke: drawStroke(stroke, design) }),
        ...(shadow && { shadow }),
        ...(text && { text }),
      };
    }
  }
}

/** Counts the steps, and notes at which one each object and point appears. */
function addSteps(objects: DrawnObject[], { builds = [] }: PresentationSlide) {
  const steps = new Map<string, Pick<DrawnBase, "step" | "effect">>();
  const points = new Map<string, (number | undefined)[]>();
  let count = 0;
  for (const { object: id, effect, byPoint, together } of builds) {
    const object = objects.find((one) => one.id === id);
    // An empty placeholder or a hidden object would be a press of Next that does nothing.
    if (!object || steps.has(id)) continue;
    if (!together || count === 0) count += 1;
    steps.set(id, { step: count, effect });
    if (!byPoint || object.kind !== "box" || !object.text) continue;
    let isFirst = true;
    points.set(
      id,
      object.text.paragraphs.map(({ level, runs }) => {
        // Smaller points come with the one that they belong to.
        const isNew = !isFirst && level === 0 && runs.some(({ text }) => text.trim() !== "");
        if (isNew) count += 1;
        isFirst = false;
        return count;
      }),
    );
  }
  const drawn = objects.map((object) => {
    const own = steps.get(object.id);
    if (!own) return object;
    const each = points.get(object.id);
    if (!each || object.kind !== "box" || !object.text) return { ...object, ...own };
    const paragraphs = object.text.paragraphs.map((paragraph, index) => {
      return { ...paragraph, step: each[index]! };
    });
    return { ...object, ...own, text: { ...object.text, paragraphs } };
  });
  return { objects: drawn, steps: count };
}

function scaleObject(object: SlideObject, from: Size, to: Size): SlideObject {
  if (from.width === to.width && from.height === to.height) return object;
  return object.frame ? { ...object, frame: rescale(object.frame, from, to) } : object;
}

/** Belongs to the design, so it cannot be chosen on a slide. */
export const isDecor = ({ id }: Pick<DrawnObject, "id">): boolean => id.startsWith("decor ");

export function decorOf(slide: PresentationSlide, design: Design, size: Size): SlideObject[] {
  const { decor = {} } = design;
  const objects = decor[slide.decor ?? slide.layout] ?? (slide.decor ? undefined : decor["all"]);
  return (objects ?? []).map((object) => scaleObject(object, design.size ?? wideSize, size));
}

export function drawPage(
  slide: PresentationSlide,
  design: Design,
  size: Size,
  options: DrawOptions = {},
): Page {
  const context = { design, ...options };
  const draw = (object: SlideObject) =>
    drawObject(object, findSlot(slide.layout, object.slot, design, size), context) ?? [];
  const behind = decorOf(slide, design, size).flatMap(draw);
  const { objects, steps } = addSteps(slide.objects.flatMap(draw), slide);
  return {
    ...size,
    objects: [...behind.map((object) => ({ ...object, id: `decor ${object.id}` })), ...objects],
    steps,
    ...(slide.transition && { transition: slide.transition }),
  };
}

/** The look behind a slide, which may have a background of its own. */
export function backgroundOf({ background }: PresentationSlide, { look, colors }: Design): Look {
  if (!background) return look;
  const { glow: _glow, picture: _picture, ...plain } = look;
  const { color, glow, picture, dim = 0 } = background;
  return {
    ...plain,
    background: hexColor(color, colors),
    ...(glow && { glow: hexColor(glow, colors) }),
    ...(picture && { picture }),
    dim,
  };
}

const objectWords = (object: SlideObject): Paragraph[] => {
  if (object.hidden) return [];
  if (object.kind === "box") return object.words;
  if (object.kind !== "table") return [];
  return object.rows.flat().flatMap((cell) => cell?.words ?? []);
};

/** Every line that the church can read on it. */
export const slideLines = ({ objects }: PresentationSlide): string[] =>
  objects
    .flatMap(objectWords)
    .map((paragraph) => textOf(paragraph).replace(/\s+/g, " ").trim())
    .filter(Boolean);

export const titleOf = ({ objects }: PresentationSlide): string => {
  const title = objects.find(({ slot }) => slot === "title");
  return title ? objectWords(title).map(textOf).join(" ").replace(/\s+/g, " ").trim() : "";
};

/** How a person would call it: its title, or its first words. */
export const slideName = (slide: PresentationSlide): string =>
  titleOf(slide) || (slideLines(slide)[0] ?? "");

/** More than this is not needed to find a slide or to read it aloud. */
const LONGEST_TEXT = 5000;

/** One for each, also when it is empty, so that both lists have the same places. */
export function presentationSlides(presentation: Presentation, design: Design): Slide[] {
  const size = sizeOf(presentation);
  return presentation.slides.map((slide) => {
    const heading = titleOf(slide);
    return {
      id: slide.id,
      text: slideLines(slide).join("\n").slice(0, LONGEST_TEXT),
      look: backgroundOf(slide, design),
      ...(heading && { heading: heading.slice(0, 1000) }),
      ...(slide.hidden && { skipped: true as const }),
      page: drawPage(slide, design, size),
    };
  });
}
