import type { Slide } from "./live";
import type { Look } from "./theme";

export interface SongSection {
  /** As in OpenLyrics: v1 for verse 1, c for chorus, then p, b, i, e and o. */
  name: string;
  text: string;
}

export interface SongNumber {
  hymnal: string;
  number: string;
}

export interface Song {
  id: string;
  title: string;
  author: string;
  copyright: string;
  ccli: string;
  language: string;
  sections: SongSection[];
  /** Section names in the order they are sung. Empty means the usual order. */
  order: string[];
  numbers: SongNumber[];
  /** The id of its own theme. Without one it follows the church's theme. */
  theme?: string;
}

/** The first word is the one we write. */
const KINDS: Record<string, string[]> = {
  v: ["Verse"],
  c: ["Chorus", "Refrain"],
  p: ["Pre-Chorus", "Prechorus"],
  b: ["Bridge"],
  i: ["Intro"],
  e: ["Ending", "Outro", "Tag", "Coda"],
  o: ["Other"],
};
const kindOf = new Map(
  Object.entries(KINDS).flatMap(([kind, words]) => words.map((word) => [word.toLowerCase(), kind])),
);
const LONG_HEADING = new RegExp(
  `^\\[?(${[...kindOf.keys()].join("|")})\\s*(\\d+[a-z]?)?\\]?:?$`,
  "i",
);
const SHORT_HEADING = /^(?:\[([vcpbieo])(\d+[a-z]?)?\]|([vcpbieo])(\d+[a-z]?)):?$/i;
const PUBLIC_DOMAIN = /^public domain\b/i;

/** Reads pasted words. Blank lines divide the parts, and the usual headings name them. */
export function parseLyrics(text: string): Pick<Song, "sections" | "order"> {
  const sections: SongSection[] = [];
  const sung: string[] = [];
  let waiting: string | null = null;

  for (const block of text.split(/\r?\n[^\S\n]*(?:\r?\n[^\S\n]*)+/)) {
    const lines = block
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== "");
    if (lines.length === 0) continue;

    let wanted = readHeading(lines[0]!);
    if (wanted) lines.shift();
    else {
      wanted = waiting;
      const numbered: RegExpExecArray | null =
        wanted === null ? /^(\d{1,3})[.)]\s+(\S.*)$/.exec(lines[0]!) : null;
      if (numbered) {
        wanted = `v${numbered[1]}`;
        lines[0] = numbered[2]!;
      }
    }
    waiting = null;

    if (lines.length === 0) {
      // Only a heading: sing that part again, or name the words that come next.
      if (sections.some(({ name }) => name === wanted)) sung.push(wanted!);
      else waiting = wanted;
      continue;
    }
    const words = lines.join("\n");
    const same = sections.find(
      ({ name, text: known }) => known === words && (wanted === null || name[0] === wanted[0]),
    );
    const name = same?.name ?? freeName(wanted ?? "v", sections);
    if (!same) sections.push({ name, text: words });
    sung.push(name);
  }
  return { sections, order: sung.length > sections.length ? sung : [] };
}

/** The opposite of parseLyrics, for editing. */
export function lyricsToText(sections: SongSection[]): string {
  return sections.map(({ name, text }) => `${sectionHeading(name)}\n${text}`).join("\n\n");
}

export function sectionHeading(name: string): string {
  return [KINDS[name[0] ?? ""]?.[0] ?? name, name.slice(1)].filter(Boolean).join(" ");
}

function readHeading(line: string): string | null {
  const long = LONG_HEADING.exec(line);
  if (long) return `${kindOf.get(long[1]!.toLowerCase())}${long[2]?.toLowerCase() ?? ""}`;
  const short = SHORT_HEADING.exec(line);
  if (short) return `${short[1] ?? short[3]}${short[2] ?? short[4] ?? ""}`.toLowerCase();
  return /^\d{1,3}$/.test(line) ? `v${line}` : null;
}

/** The wanted name, or the next one of its kind that is free. Verses always have a number. */
export function freeName(wanted: string, sections: SongSection[]): string {
  const taken = new Set(sections.map(({ name }) => name));
  if (wanted !== "v" && !taken.has(wanted)) return wanted;
  const kind = wanted[0]!;
  let number = kind === "v" ? 1 : 2;
  while (taken.has(`${kind}${number}`)) number += 1;
  return `${kind}${number}`;
}

/** What people type as a play order, such as "v1 c v2 c". */
export function parseOrder(
  text: string,
  sections: SongSection[],
): { order: string[]; unknown: string[] } {
  const typed = text
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  const exists = (name: string) => sections.some((section) => section.name === name);
  return { order: typed.filter(exists), unknown: typed.filter((name) => !exists(name)) };
}

/** Section names as they are sung. Without a chosen order, the chorus follows every verse. */
export function playOrder({ sections, order }: Pick<Song, "sections" | "order">): string[] {
  const names = sections.map(({ name }) => name);
  const chosen = order.filter((name) => names.includes(name));
  if (chosen.length > 0) return chosen;

  const pre = names.includes("p") ? ["p"] : [];
  if (!names.includes("c")) return names;
  const samePart = (a: string, b = "") =>
    /^v\d+[a-z]$/.test(a) && b.slice(0, -1) === a.slice(0, -1);
  return names.flatMap((name, index) => {
    if (name === "p") return [];
    if (name === "c") return index === 0 ? ["c"] : [];
    if (name[0] === "v") return samePart(name, names[index + 1]) ? [name] : [name, ...pre, "c"];
    return name[0] === "b" ? [name, "c"] : [name];
  });
}

export function songSlides(song: Song, options: { look: Look; lines: number }): Slide[] {
  const { look, lines } = options;
  const slides = playOrder(song).flatMap((name, position) => {
    const text = song.sections.find((section) => section.name === name)?.text ?? "";
    return splitEvenly(text.split("\n"), Math.max(1, lines)).map((part, index): Slide => ({
      id: `${position + 1}.${index + 1}`,
      section: name,
      text: part.join("\n"),
      look,
    }));
  });
  const footer = rights(song);
  if (slides[0] && footer) slides[0].footer = footer;
  return slides;
}

function splitEvenly(lines: string[], most: number): string[][] {
  const count = Math.ceil(lines.length / most);
  const parts: string[][] = [];
  for (let start = 0, left = count; left > 0; left -= 1) {
    const size = Math.ceil((lines.length - start) / left);
    parts.push(lines.slice(start, start + size));
    start += size;
  }
  return parts;
}

/** Song licences ask for this line on the screen. Songs that are free to use need none. */
function rights({ title, author, copyright, ccli }: Song): string {
  const free = copyright.trim() === "" || PUBLIC_DOMAIN.test(copyright.trim());
  if (free && ccli === "") return "";
  const name = [title, author].filter(Boolean).join(", ");
  return [name, copyright, ccli && `CCLI ${ccli}`].filter(Boolean).join(". ");
}
