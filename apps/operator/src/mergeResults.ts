import { fold } from "@bth/core";
import type { BibleResult, PresentationResult } from "@bth/core";
import type { SongResult } from "@bth/protocol";
import { en } from "@bth/ui/en";

export type Found =
  | ({ kind: "song" } & SongResult)
  | ({ kind: "slides" } & PresentationResult)
  | ({ kind: "verse"; id: string } & BibleResult);

export const verseId = ({
  book,
  chapter,
  verse,
}: Pick<BibleResult, "book" | "chapter" | "verse">) => `${book}.${chapter}.${verse}`;

/** How many of each kind come before the rest, so that neither hides the other. */
const FIRST = 6;

/** Puts songs, verses and slides in one list, the most likely one first. */
export function mergeResults(
  query: string,
  songs: SongResult[],
  verses: BibleResult[],
  slides: PresentationResult[] = [],
): Found[] {
  const typed = plain(query);
  const allSongs = songs.map((song): Found => ({ kind: "song", ...song }));
  const allVerses = verses.map((verse) => ({
    kind: "verse" as const,
    id: verseId(verse),
    ...verse,
  }));
  const allSlides = slides.map((one): Found => ({
    kind: "slides",
    ...one,
    title: one.title.trim() || one.line || en.newSlides,
  }));
  const isExact = typed.split(" ").length >= 3;
  const places = allVerses.filter(({ match }) => match === "place");
  const phrases = allVerses.filter(({ match }) => isExact && match === "phrase");
  // Up to the last title that starts with the typed words. The songs are in the best order already.
  const isStart = ({ title }: Found) => typed !== "" && plain(title).startsWith(typed);
  const startCount =
    songs
      .slice(0, FIRST)
      .findLastIndex(({ title, knownAs }) =>
        [title, knownAs ?? ""].some((name) => typed !== "" && plain(name).startsWith(typed)),
      ) + 1;
  const starting = allSongs.slice(0, startCount);
  const ordered = [
    // The church made these itself, so their name is what it looks for.
    ...allSlides.filter(isStart),
    // "john 3" can only be a place. "john" alone may also begin the name of a song.
    ...(/\d/.test(typed) ? [...places, ...starting] : [...starting, ...places]),
    ...phrases.slice(0, FIRST),
    ...allSongs.slice(0, FIRST),
    ...allVerses.slice(0, FIRST),
    ...allSlides,
    ...allSongs,
    ...allVerses,
  ];
  return [...new Set(ordered)];
}

/** Only the words, because titles have commas that nobody types. */
const plain = (text: string) =>
  fold(text)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
