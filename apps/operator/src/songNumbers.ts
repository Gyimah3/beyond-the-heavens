import type { SongNumber } from "@bth/core";
import { en } from "@bth/ui";
import type { Found } from "./mergeResults";

export const songNumbers = (numbers: SongNumber[]): string =>
  numbers.map(({ hymnal, number }) => `${hymnal} ${number}`).join(", ");

const clean = (number: string) =>
  number
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/^([a-z]*)0+(?=\d)/, "$1");

/**
 * The same number is another hymn in another hymnal, so this tells where the hymns are from, and
 * when the one from the church's own hymnal is missing. Null when no number was typed.
 */
export function numberNote(
  query: string,
  results: Found[],
  ownHymnal: string | undefined,
): { from: string[]; missing?: string } | null {
  const typed = clean(query);
  if (!/^(n|ng|ht)?\d+[a-z]?$/.test(typed)) return null;
  const numbers = results.flatMap((found) => (found.kind === "song" ? found.numbers : []));
  const from = [
    ...new Set(numbers.filter(({ number }) => clean(number) === typed).map((one) => one.hymnal)),
  ];
  if (ownHymnal && !from.includes(ownHymnal)) return { from, missing: ownHymnal };
  return from.length > 0 ? { from } : null;
}

export function sayNumberNote(
  query: string,
  results: Found[],
  ownHymnal: string | undefined,
): string | null {
  const note = numberNote(query, results, ownHymnal);
  if (!note) return null;
  if (note.missing)
    return en.numberMissing(`${note.missing} ${query.trim()}`, note.from.length > 0);
  return en.numbersFrom(new Intl.ListFormat("en").format(note.from.toSorted()));
}
