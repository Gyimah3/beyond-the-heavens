import { changed, endOf, everything, isEmpty, styleParagraphs, styleText } from "@bth/core";
import type {
  Paragraph,
  ParagraphChange,
  Presentation,
  PresentationSlide,
  RunChange,
  Selection,
  SlideObject,
} from "@bth/core";

/** Someone types into the words of an object, or into one cell of a table. */
export interface Typing {
  object: string;
  cell?: [number, number];
  selection: Selection;
}

/** Everything that Undo brings back: the slides, and where the person was. */
export interface EditorState {
  doc: Presentation;
  /** The slide on the canvas. */
  slide: string;
  /** The slides that are marked in the list. */
  slides: string[];
  objects: string[];
  typing: Typing | null;
}

export const slideOf = ({ doc, slide }: EditorState): PresentationSlide | undefined =>
  doc.slides.find(({ id }) => id === slide);

export function wordsIn(object: SlideObject | undefined, cell?: [number, number]): Paragraph[] {
  if (object?.kind === "box") return object.words.length > 0 ? object.words : [emptyLine];
  if (object?.kind !== "table" || !cell) return [];
  return object.rows[cell[0]]?.[cell[1]]?.words ?? [];
}

const emptyLine: Paragraph = { runs: [{ text: "" }] };

export function withWords(
  object: SlideObject,
  words: Paragraph[],
  cell?: [number, number],
): SlideObject {
  if (object.kind === "box") return { ...object, words };
  if (object.kind !== "table" || !cell) return object;
  const [row, column] = cell;
  const rows = object.rows.map((cells, r) =>
    r === row ? cells.map((one, c) => (one && c === column ? { ...one, words } : one)) : cells,
  );
  return { ...object, rows };
}

/** Changes all words of an object: those of a box, or of every cell. */
export function mapWords(
  object: SlideObject,
  change: (words: Paragraph[]) => Paragraph[],
): SlideObject {
  if (object.kind === "box") return { ...object, words: change(wordsIn(object)) };
  if (object.kind !== "table") return object;
  const rows = object.rows.map((cells) =>
    cells.map((cell) => cell && { ...cell, words: change(cell.words) }),
  );
  return { ...object, rows };
}

export const styleAllText = (change: RunChange) => (object: SlideObject) =>
  mapWords(object, (words) => styleText(words, everything(words), change));

export const styleAllParagraphs =
  (change: ParagraphChange | ((paragraph: Paragraph) => ParagraphChange)) =>
  (object: SlideObject) =>
    mapWords(object, (words) => styleParagraphs(words, everything(words), change));

/** Undefined takes a property away, so that the layout or the design decides again. */
export const changeObject =
  (change: Record<string, unknown>) =>
  (object: SlideObject): SlideObject =>
    changed(object, change);

/** A text box that nobody typed into would only be in the way later. */
export const isLeftEmpty = (object: SlideObject) =>
  object.kind === "box" &&
  object.slot === undefined &&
  !object.fill &&
  !object.stroke &&
  isEmpty(object.words);

export const caretAtEnd = (words: Paragraph[]): Selection => ({
  from: endOf(words),
  to: endOf(words),
});

/** The sizes that a list of sizes usually has. */
export const letterSizes = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 96];

export function nextSize(size: number, by: 1 | -1): number {
  if (by > 0) return letterSizes.find((one) => one > size) ?? Math.min(size + 12, 400);
  return letterSizes.findLast((one) => one < size) ?? Math.max(size - 1, 1);
}

interface DrawnLetters {
  runs: { text: string; size: number }[];
}

/** Every part of the words goes one size up or down, so that a heading stays larger than the rest. */
export function growText(
  words: Paragraph[],
  drawn: DrawnLetters[],
  { from, to }: Selection,
  by: 1 | -1,
): Paragraph[] {
  let next = words;
  for (const [paragraph, { runs }] of drawn.entries()) {
    if (paragraph < from.paragraph || paragraph > to.paragraph) continue;
    const first = paragraph === from.paragraph ? from.offset : 0;
    const last = paragraph === to.paragraph ? to.offset : Infinity;
    let at = 0;
    for (const { text, size } of runs) {
      const [start, end] = [Math.max(at, first), Math.min(at + text.length, last)];
      at += text.length;
      if (start > end || (start === end && text !== "")) continue;
      const range = { from: { paragraph, offset: start }, to: { paragraph, offset: end } };
      next = styleText(next, range, { size: nextSize(size, by) });
    }
  }
  return next;
}
