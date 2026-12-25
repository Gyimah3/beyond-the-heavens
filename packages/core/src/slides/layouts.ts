import type {
  Anchor,
  Color,
  Design,
  Frame,
  PictureObject,
  Size,
  SlideLayout,
  SlotAlign,
  TextFit,
} from "./model";
import { wideSize } from "./model";

export interface Slot {
  /** Pictures go in a picture slot, words in the others. */
  kind: "title" | "words" | "picture";
  frame: Frame;
  size: number;
  align: SlotAlign;
  /** Look is where the church wants its words: top, middle or bottom. */
  anchor: Anchor | "look";
  fit: TextFit;
  list?: "bullet";
  bold?: boolean;
  color?: Color;
  picture?: PictureObject["fit"];
}

const at = (x: number, y: number, width: number, height: number): Frame => ({
  x,
  y,
  width,
  height,
});

const title = (frame: Frame, size: number, part: Partial<Slot> = {}): Slot => ({
  kind: "title",
  frame,
  size,
  align: "start",
  anchor: "middle",
  fit: "shrink",
  ...part,
});
const words = (frame: Frame, size: number, part: Partial<Slot> = {}): Slot => ({
  kind: "words",
  frame,
  size,
  align: "start",
  anchor: "top",
  fit: "shrink",
  ...part,
});
const picture = (frame: Frame, fit: PictureObject["fit"]): Slot => ({
  ...words(frame, 24),
  kind: "picture",
  picture: fit,
});

const bullet = { list: "bullet" } as const;
const centered = { align: "look" } as const;
const top = title(at(60, 34, 840, 88), 44);

/** Letters are larger than in an office, because the last row has to read them too. */
const layouts: Record<SlideLayout, Record<string, Slot>> = {
  title: {
    title: title(at(80, 110, 800, 190), 66, { ...centered, anchor: "bottom" }),
    subtitle: words(at(80, 314, 800, 96), 30, { ...centered, color: "soft" }),
  },
  content: { title: top, body: words(at(60, 136, 840, 364), 34, bullet) },
  section: {
    title: title(at(80, 150, 800, 150), 56, { ...centered, anchor: "bottom" }),
    subtitle: words(at(80, 314, 800, 90), 28, { ...centered, color: "soft" }),
  },
  two: {
    title: top,
    left: words(at(60, 136, 405, 364), 30, bullet),
    right: words(at(495, 136, 405, 364), 30, bullet),
  },
  compare: {
    title: top,
    leftHead: words(at(60, 132, 405, 50), 28, { bold: true, color: "accent1", anchor: "bottom" }),
    left: words(at(60, 188, 405, 312), 28, bullet),
    rightHead: words(at(495, 132, 405, 50), 28, { bold: true, color: "accent1", anchor: "bottom" }),
    right: words(at(495, 188, 405, 312), 28, bullet),
  },
  heading: { title: top },
  side: {
    picture: picture(at(0, 0, 432, 540), "cover"),
    title: title(at(476, 44, 430, 116), 40),
    body: words(at(476, 172, 430, 328), 28, bullet),
  },
  picture: {
    picture: picture(at(0, 0, 960, 450), "contain"),
    caption: words(at(60, 456, 840, 70), 28, { align: "center", anchor: "middle" }),
  },
  statement: {
    body: words(at(90, 76, 780, 320), 46, { align: "look", anchor: "middle", fit: "neat" }),
    source: words(at(90, 412, 780, 56), 28, { align: "look", color: "accent1", bold: true }),
  },
  blank: {},
};

export const slotsOf = (layout: SlideLayout): Record<string, Slot> => layouts[layout];

/** Fits a place that was drawn for one size of slide into another. */
export function rescale({ x, y, width, height }: Frame, from: Size, to: Size): Frame {
  const [across, down] = [to.width / from.width, to.height / from.height];
  return { x: x * across, y: y * down, width: width * across, height: height * down };
}

/** The place for one slot, as this design wants it. */
export function findSlot(
  layout: SlideLayout,
  slot: string | undefined,
  design: Pick<Design, "slots" | "size">,
  size: Size,
): Slot | null {
  const found = slot === undefined ? undefined : layouts[layout][slot];
  if (!found) return null;
  const { color, ...change } = design.slots?.[layout]?.[slot!] ?? {};
  const slotSize = change.frame ? (design.size ?? wideSize) : wideSize;
  const own = { ...found, ...change, ...(color && { color }) };
  return { ...own, frame: rescale(own.frame, slotSize, size) };
}
