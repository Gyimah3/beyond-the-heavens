import type { Paragraph, ParagraphStyle, RunStyle, TextRun } from "./model";
import { DEEPEST_LEVEL } from "./model";

/** A place between two letters. */
export interface Place {
  paragraph: number;
  offset: number;
}

/** From where the selection began to where it is now, so `to` may come first. */
export interface Selection {
  from: Place;
  to: Place;
}

export interface Edited {
  words: Paragraph[];
  /** Where the next letter goes. */
  at: Place;
}

export const emptyParagraph = (style: Omit<Paragraph, "runs"> = {}): Paragraph => ({
  ...style,
  runs: [{ text: "" }],
});

export const paragraphsOf = (text: string): Paragraph[] =>
  text.split("\n").map((line) => ({ runs: [{ text: line }] }));

export const textOf = ({ runs }: Paragraph) => runs.map(({ text }) => text).join("");
export const plainText = (words: Paragraph[]) => words.map(textOf).join("\n");
export const isEmpty = (words: Paragraph[]) => words.every((one) => textOf(one).trim() === "");

const before = (a: Place, b: Place) =>
  a.paragraph < b.paragraph || (a.paragraph === b.paragraph && a.offset < b.offset);

export const isCaret = ({ from, to }: Selection) =>
  from.paragraph === to.paragraph && from.offset === to.offset;

/** The same places in the order of reading. */
export const inOrder = ({ from, to }: Selection): Selection =>
  before(to, from) ? { from: to, to: from } : { from, to };

export const everything = (words: Paragraph[]): Selection => ({
  from: { paragraph: 0, offset: 0 },
  to: endOf(words),
});

export function endOf(words: Paragraph[]): Place {
  const paragraph = Math.max(words.length - 1, 0);
  return { paragraph, offset: words[paragraph] ? textOf(words[paragraph]).length : 0 };
}

/** The words may have changed since the place was noted. */
export function keepInside(words: Paragraph[], { paragraph, offset }: Place): Place {
  const row = Math.min(Math.max(paragraph, 0), words.length - 1);
  return { paragraph: row, offset: Math.min(Math.max(offset, 0), textOf(words[row]!).length) };
}

const keepSelection = (words: Paragraph[], selection: Selection): Selection => {
  const { from, to } = inOrder(selection);
  return { from: keepInside(words, from), to: keepInside(words, to) };
};

const styleOf = ({ text: _text, ...style }: TextRun): RunStyle => style;

const isSameStyle = (a: RunStyle, b: RunStyle) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof RunStyle>;
  keys.delete("text" as keyof RunStyle);
  return [...keys].every((key) => a[key] === b[key]);
};

/** Joins neighbours that look the same, so the data stays as small as the words. */
function tidy(runs: TextRun[]): TextRun[] {
  const kept: TextRun[] = [];
  for (const run of runs) {
    const last = kept.at(-1);
    if (run.text === "") continue;
    if (last && isSameStyle(last, run)) {
      kept[kept.length - 1] = { ...last, text: last.text + run.text };
    } else {
      kept.push(run);
    }
  }
  return kept.length > 0 ? kept : [{ ...runs[0], text: "" }];
}

function cut(runs: TextRun[], start: number, end: number): TextRun[] {
  const parts: TextRun[] = [];
  let at = 0;
  for (const run of runs) {
    const text = run.text.slice(Math.max(start - at, 0), Math.max(end - at, 0));
    if (text !== "") parts.push({ ...run, text });
    at += run.text.length;
  }
  if (parts.length > 0) return parts;
  return [{ ...styleOf(runAt(runs, start)), text: "" }];
}

/** The run that a letter typed here would belong to: the one before the place. */
function runAt(runs: TextRun[], offset: number): TextRun {
  let at = 0;
  for (const run of runs) {
    at += run.text.length;
    if (offset <= at && (run.text !== "" || runs.length === 1)) return run;
  }
  return runs.at(-1)!;
}

export function slice(words: Paragraph[], selection: Selection): Paragraph[] {
  const { from, to } = keepSelection(words, selection);
  return words.slice(from.paragraph, to.paragraph + 1).map((paragraph, index, all) => {
    const start = index === 0 ? from.offset : 0;
    const end = index === all.length - 1 ? to.offset : Infinity;
    return { ...paragraph, runs: cut(paragraph.runs, start, end) };
  });
}

export function remove(words: Paragraph[], selection: Selection): Edited {
  const { from, to } = keepSelection(words, selection);
  const first = words[from.paragraph]!;
  const last = words[to.paragraph]!;
  const runs = tidy([...cut(first.runs, 0, from.offset), ...cut(last.runs, to.offset, Infinity)]);
  const joined = { ...first, runs };
  return {
    words: words.toSpliced(from.paragraph, to.paragraph - from.paragraph + 1, joined),
    at: from,
  };
}

/** Types over the selection. A new line in the text starts a paragraph. */
export function insertText(
  words: Paragraph[],
  selection: Selection,
  text: string,
  style?: RunStyle,
): Edited {
  const { from } = keepSelection(words, selection);
  const { runs } = words[from.paragraph]!;
  const typed = { ...styleOf(runAt(runs, isCaret(selection) ? from.offset : from.offset + 1)) };
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  return insertParagraphs(
    words,
    selection,
    lines.map((line) => ({ runs: [{ ...typed, ...style, text: line }] })),
  );
}

/** The first piece goes on in the line that is there. The others keep the style of that line. */
export function insertParagraphs(
  words: Paragraph[],
  selection: Selection,
  pieces: Paragraph[],
): Edited {
  const { words: rest, at } = remove(words, selection);
  if (pieces.length === 0) return { words: rest, at };
  const here = rest[at.paragraph]!;
  const { runs, ...style } = here;
  const start = cut(runs, 0, at.offset);
  const end = cut(runs, at.offset, Infinity);
  // Into an empty line, a piece may bring its own list and alignment.
  const own = textOf(here) === "" ? pieces[0]! : here;
  const lastPiece = pieces.length - 1;
  const made = pieces.map((piece, index) => ({
    ...style,
    ...(index === 0 ? own : piece),
    runs: tidy([...(index === 0 ? start : []), ...piece.runs, ...(index === lastPiece ? end : [])]),
  }));
  const typed = textOf(pieces[lastPiece]!).length;
  return {
    words: rest.toSpliced(at.paragraph, 1, ...made),
    at: {
      paragraph: at.paragraph + lastPiece,
      offset: lastPiece === 0 ? at.offset + typed : typed,
    },
  };
}

/** Enter. In an empty line of a list it leaves the list, as in other programs. */
export function split(words: Paragraph[], selection: Selection, isList: boolean): Edited {
  const { from } = keepSelection(words, selection);
  const here = words[from.paragraph]!;
  if (isCaret(selection) && textOf(here) === "" && isList) {
    const level = here.level ?? 0;
    const next: Paragraph = level > 0 ? { ...here, level: level - 1 } : { ...here, list: "none" };
    return { words: words.with(from.paragraph, next), at: from };
  }
  const { words: rest, at } = remove(words, selection);
  const { runs, ...style } = rest[at.paragraph]!;
  const last = styleOf(runAt(runs, at.offset));
  const after = cut(runs, at.offset, Infinity);
  const isEnd = textOf({ runs: after }) === "";
  return {
    words: rest.toSpliced(
      at.paragraph,
      1,
      { ...style, runs: tidy(cut(runs, 0, at.offset)) },
      { ...style, runs: isEnd ? [{ ...last, text: "" }] : tidy(after) },
    ),
    at: { paragraph: at.paragraph + 1, offset: 0 },
  };
}

/** Undefined takes a style away, so that the theme decides again. */
export type RunChange = { [Key in keyof RunStyle]: RunStyle[Key] | undefined };
export type ParagraphChange = { [Key in keyof ParagraphStyle]: ParagraphStyle[Key] | undefined };

export function changed<Style extends object>(style: Style, change: object): Style {
  const entries = Object.entries({ ...style, ...change }).filter(
    ([, value]) => value !== undefined,
  );
  return Object.fromEntries(entries) as Style;
}

export function styleText(
  words: Paragraph[],
  selection: Selection,
  change: RunChange,
): Paragraph[] {
  const { from, to } = keepSelection(words, selection);
  return words.map((paragraph, index) => {
    if (index < from.paragraph || index > to.paragraph) return paragraph;
    const start = index === from.paragraph ? from.offset : 0;
    const end = index === to.paragraph ? to.offset : textOf(paragraph).length;
    const isWhole = start === 0 && end === textOf(paragraph).length;
    if (start === end && !isWhole) return paragraph;
    const styled = cut(paragraph.runs, start, end).map((run) => changed(run, change));
    return {
      ...paragraph,
      runs: tidy([
        ...(isWhole ? [] : cut(paragraph.runs, 0, start)),
        ...styled,
        ...(isWhole ? [] : cut(paragraph.runs, end, Infinity)),
      ]),
    };
  });
}

export function styleParagraphs(
  words: Paragraph[],
  selection: Selection,
  change: ParagraphChange | ((paragraph: Paragraph) => ParagraphChange),
): Paragraph[] {
  const { from, to } = keepSelection(words, selection);
  return words.map((paragraph, index) =>
    index < from.paragraph || index > to.paragraph
      ? paragraph
      : changed(paragraph, typeof change === "function" ? change(paragraph) : change),
  );
}

export const indent = (words: Paragraph[], selection: Selection, by: 1 | -1) =>
  styleParagraphs(words, selection, ({ level = 0 }) => ({
    level: Math.min(Math.max(level + by, 0), DEEPEST_LEVEL) || undefined,
  }));

/** The runs that are selected, or the one that a new letter would belong to. */
export function selectedRuns(words: Paragraph[], selection: Selection): TextRun[] {
  const { from } = keepSelection(words, selection);
  if (isCaret(selection)) return [runAt(words[from.paragraph]!.runs, from.offset)];
  const runs = slice(words, selection).flatMap((one) => one.runs);
  const filled = runs.filter(({ text }) => text !== "");
  return filled.length > 0 ? filled : runs;
}

export function selectedParagraphs(words: Paragraph[], selection: Selection): Paragraph[] {
  const { from, to } = keepSelection(words, selection);
  return words.slice(from.paragraph, to.paragraph + 1);
}
