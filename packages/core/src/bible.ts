import type { Slide } from "./live";
import type { Look } from "./theme";

export interface BibleInfo {
  id: string;
  name: string;
  /** What stands beside a verse on the screen, such as KJV. */
  short: string;
  language: string;
  /** Who made it and why it may be shared. */
  credit: string;
}

export interface BibleResult {
  book: string;
  chapter: number;
  verse: number;
  title: string;
  /** The words of the verse. */
  line: string;
  /** Whether the place was typed, the exact words, or only some words. */
  match: "place" | "phrase" | "words";
}

export interface BibleVerse {
  verse: number;
  /** Differs from `verse` when the translators joined some verses. */
  last: number;
  text: string;
}

export interface ChapterPlace {
  book: string;
  chapter: number;
}

export interface BibleChapter extends ChapterPlace {
  bible: string;
  short: string;
  title: string;
  verses: BibleVerse[];
  previous: ChapterPlace | null;
  next: ChapterPlace | null;
}

/** More letters than this are too small for the last row. */
const MOST_LETTERS = 220;

/** A slide for each verse, so that the screen keeps up with whoever reads. */
export function chapterSlides({ title, short, verses }: BibleChapter, look: Look): Slide[] {
  return verses.flatMap(({ verse, last, text }) => {
    const numbers = last === verse ? `${verse}` : `${verse}–${last}`;
    return divide(text).map((part, index) => ({
      id: `${verse}.${index + 1}`,
      text: part,
      look,
      verse: numbers,
      reference: `${title}:${numbers} · ${short}`,
    }));
  });
}

/** Parts of about the same length that end, where possible, with a pause. */
function divide(text: string): string[] {
  const parts: string[] = [];
  let rest = text;
  while (rest.length > MOST_LETTERS) {
    const count = Math.ceil(rest.length / MOST_LETTERS);
    const ideal = rest.length / count;
    let best = MOST_LETTERS;
    let least = Infinity;
    for (const { index } of rest.slice(0, MOST_LETTERS + 1).matchAll(/ /g)) {
      const before = rest.slice(0, index);
      const roughness = /[.;:?!][”’"')]*$/.test(before) ? 0 : /,[”’"')]*$/.test(before) ? 15 : 60;
      const cost = Math.abs(index - ideal) + roughness;
      if (cost < least) [best, least] = [index, cost];
    }
    parts.push(rest.slice(0, best).trim());
    rest = rest.slice(best).trim();
  }
  return [...parts, rest];
}
