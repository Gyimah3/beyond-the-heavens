import type { Look } from "../theme";

/** Slides are measured in points, as in PowerPoint, so the size of letters means the same. */
export interface Size {
  width: number;
  height: number;
}

export const wideSize: Size = { width: 960, height: 540 };
export const classicSize: Size = { width: 720, height: 540 };

export interface Point {
  x: number;
  y: number;
}

export interface Frame extends Point, Size {}

export const themeColors = [
  "back",
  "text",
  "panel",
  "soft",
  "accent1",
  "accent2",
  "accent3",
  "accent4",
  "accent5",
  "accent6",
] as const;
export type ThemeColor = (typeof themeColors)[number];
export type Palette = Record<ThemeColor, string>;

/** A hex colour, or one of the theme such as accent1. accent1:40 is 40% lighter, accent1:-25 darker. */
export type Color = string;

export interface Fill {
  color: Color;
  /** The other end of a gradient. */
  to?: Color;
  /** Where the gradient goes, in degrees. 0 is to the right, 90 is down. */
  angle?: number;
  /** From 0 to 100. */
  opacity?: number;
}

export interface Stroke {
  color: Color;
  width: number;
  dash?: "dash" | "dot";
}

export const textAlignments = ["left", "center", "right", "justify"] as const;
export type TextAlign = (typeof textAlignments)[number];

export interface RunStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: Color;
  size?: number;
  font?: string;
  raised?: "up" | "down";
}

/** A piece of a line in which all letters look the same. A line break inside a paragraph is \n. */
export interface TextRun extends RunStyle {
  text: string;
}

export const DEEPEST_LEVEL = 4;

export interface ParagraphStyle {
  align?: TextAlign;
  /** Without it, the place on the layout decides. */
  list?: "none" | "bullet" | "number";
  /** 0 is the outermost. */
  level?: number;
  /** 1 is usual, 2 is double. */
  spacing?: number;
  /** Space above, in points. */
  before?: number;
}

export interface Paragraph extends ParagraphStyle {
  /** Never empty. An empty line keeps one run without text, for the style of what comes. */
  runs: TextRun[];
}

/** Look is the alignment that the church chose. Start is the same, but never centred. */
export type SlotAlign = TextAlign | "look" | "start";

export const anchors = ["top", "middle", "bottom"] as const;
export type Anchor = (typeof anchors)[number];

/** What happens to words that are too many. Neat also keeps lines equally long. */
export const fits = ["none", "shrink", "neat"] as const;
export type TextFit = (typeof fits)[number];

export const shapes = [
  "rectangle",
  "rounded",
  "ellipse",
  "triangle",
  "rightTriangle",
  "diamond",
  "parallelogram",
  "trapezoid",
  "pentagon",
  "hexagon",
  "octagon",
  "chevron",
  "arrowRight",
  "arrowLeft",
  "arrowUp",
  "arrowDown",
  "arrowBoth",
  "star",
  "cross",
  "heart",
  "speech",
  "ring",
  "arch",
] as const;
export type Shape = (typeof shapes)[number];

/** A drawing of its own, for example from PowerPoint. Places are parts of the frame, from 0 to 1. */
export type PathStep =
  | ["M", number, number]
  | ["L", number, number]
  | ["C", number, number, number, number, number, number]
  | ["Z"];

interface ObjectBase {
  id: string;
  /** Without it, the layout decides. */
  frame?: Frame;
  /** Degrees, clockwise. */
  rotation?: number;
  /** Objects with the same group move together. */
  group?: string;
  /** Not drawn anywhere. */
  hidden?: true;
  /** What it is called in the list of objects. */
  name?: string;
  /** The place on the layout that it fills, such as title. */
  slot?: string;
  /** What to do here, seen only while editing and only while it is empty. */
  prompt?: string;
}

export interface BoxObject extends ObjectBase {
  kind: "box";
  shape: Shape;
  /** Takes the place of the shape. */
  path?: PathStep[];
  /** How round the corners are, as a part of the shorter side: 0 to 0.5. */
  round?: number;
  flip?: "x" | "y" | "both";
  fill?: Fill;
  stroke?: Stroke;
  shadow?: true;
  words: Paragraph[];
  /** Instead of what the layout says. */
  anchor?: Anchor | "look";
  align?: SlotAlign;
  /** How large the letters are, unless some have a size of their own. */
  size?: number;
  fit?: TextFit;
  /** Space around the words: left, top, right, bottom. */
  inset?: [number, number, number, number];
}

export interface Crop {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PictureObject extends ObjectBase {
  kind: "picture";
  picture?: string;
  /** For people who cannot see it. */
  about?: string;
  /** Cover fills the frame and cuts what is outside. Contain shows all of it. */
  fit: "cover" | "contain" | "stretch";
  /** Which part stays in sight when a picture is cut, from 0 to 100. */
  focus?: Point;
  /** Parts to cut off, from 0 to 1. Only with stretch. */
  crop?: Crop;
  shape?: Shape;
  path?: PathStep[];
  round?: number;
  stroke?: Stroke;
  shadow?: true;
  opacity?: number;
}

export const lineEnds = ["none", "arrow", "dot"] as const;
export type LineEnd = (typeof lineEnds)[number];

export interface LineObject extends ObjectBase {
  kind: "line";
  /** From the bottom left to the top right, instead of from the top left to the bottom right. */
  rising?: true;
  stroke: Stroke;
  start?: LineEnd;
  end?: LineEnd;
}

export interface TableCell {
  words: Paragraph[];
  fill?: Fill;
  /** How many columns and rows it fills. The cells that it covers are null. */
  across?: number;
  down?: number;
  anchor?: Anchor;
}

export interface TableObject extends ObjectBase {
  kind: "table";
  /** How wide each column is, compared with the others. */
  columns: number[];
  /** The same for rows. Without it, all are as high as the others. Long words make a row higher. */
  heights?: number[];
  rows: (TableCell | null)[][];
  /** The first row stands out. */
  header?: true;
  /** Every second row has a slightly different colour. */
  bands?: true;
}

export type SlideObject = BoxObject | PictureObject | LineObject | TableObject;

export const transitions = ["none", "fade", "push", "wipe", "cover", "zoom"] as const;
export type TransitionKind = (typeof transitions)[number];

export interface Transition {
  kind: TransitionKind;
  /** Seconds. */
  time: number;
}

export interface Build {
  object: string;
  effect: "appear" | "fade";
  /** Comes together with the one before it. */
  together?: true;
  /** One point after the other, instead of all at once. */
  byPoint?: true;
}

export const slideLayouts = [
  "title",
  "content",
  "section",
  "two",
  "compare",
  "heading",
  "side",
  "picture",
  "statement",
  "blank",
] as const;
export type SlideLayout = (typeof slideLayouts)[number];

export interface SlideBackground {
  color: Color;
  glow?: Color;
  picture?: string;
  /** From 0 to 90: how much of the picture is covered. */
  dim?: number;
}

export interface PresentationSlide {
  id: string;
  layout: SlideLayout;
  /** From the back to the front. */
  objects: SlideObject[];
  /** Only for the person who speaks. */
  notes: string;
  /** Skipped during the slide show. */
  hidden?: true;
  /** Instead of the background of the design. */
  background?: SlideBackground;
  /** Which drawing of the design lies behind it. Without it, the one of the layout. "none" is none. */
  decor?: string;
  transition?: Transition;
  builds?: Build[];
}

/** How a whole presentation looks. */
export interface Design {
  id: string;
  name: string;
  /** The size of slide that its drawings are made for. Without it, a wide screen. */
  size?: Size;
  /** The background, and how words look unless something else says so. */
  look: Look;
  colors: Palette;
  fonts: { heading: string; body: string };
  heading?: { color?: Color; bold?: boolean; capitals?: boolean };
  /** What lies behind the objects of a slide, for each layout. "all" is for the others. */
  decor?: Record<string, SlideObject[]>;
  /** Places on a layout that this design puts elsewhere. */
  slots?: Partial<Record<SlideLayout, Record<string, SlotChange>>>;
}

export interface SlotChange {
  frame?: Frame;
  size?: number;
  align?: TextAlign;
  anchor?: Anchor;
  color?: Color;
}

/** Slides that a church makes itself, such as a sermon or the announcements. */
export interface Presentation {
  id: string;
  title: string;
  slides: PresentationSlide[];
  /** The id of a design or a look. Without it, the look of the church. */
  theme?: string;
  /** Without it, a wide screen. */
  size?: Size;
  /** A design that came with the file, instead of one from the app. */
  design?: Design;
}

export const sizeOf = ({ size }: Pick<Presentation, "size">): Size => size ?? wideSize;
