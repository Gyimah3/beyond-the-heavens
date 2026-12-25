import { distanceToPrefix, fold } from "./text";

export interface BibleBook {
  /** The three letters that Bible files use for it. */
  id: string;
  name: string;
  chapters: number;
}

/** A chapter, a verse, or some verses that follow each other. */
export interface Reference {
  book: string;
  chapter: number;
  from?: number;
  to?: number;
}

/** After the chapters come short names that are not simply the start of the name. */
const BOOKS: [id: string, name: string, chapters: number, ...short: string[]][] = [
  ["GEN", "Genesis", 50, "gn"],
  ["EXO", "Exodus", 40, "exod"],
  ["LEV", "Leviticus", 27, "lv"],
  ["NUM", "Numbers", 36, "nm", "nb"],
  ["DEU", "Deuteronomy", 34, "dt"],
  ["JOS", "Joshua", 24, "jsh"],
  ["JDG", "Judges", 21, "jdgs", "jg"],
  ["RUT", "Ruth", 4, "rth"],
  ["1SA", "1 Samuel", 31, "sm"],
  ["2SA", "2 Samuel", 24, "sm"],
  ["1KI", "1 Kings", 22, "kgs"],
  ["2KI", "2 Kings", 25, "kgs"],
  ["1CH", "1 Chronicles", 29, "chr"],
  ["2CH", "2 Chronicles", 36, "chr"],
  ["EZR", "Ezra", 10],
  ["NEH", "Nehemiah", 13],
  ["EST", "Esther", 10],
  ["JOB", "Job", 42, "jb"],
  ["PSA", "Psalm", 150, "psalms", "pslm", "pss"],
  ["PRO", "Proverbs", 31, "prv"],
  ["ECC", "Ecclesiastes", 12, "qoheleth"],
  ["SNG", "Song of Solomon", 8, "songofsongs", "songs", "sos", "canticles"],
  ["ISA", "Isaiah", 66],
  ["JER", "Jeremiah", 52],
  ["LAM", "Lamentations", 5],
  ["EZK", "Ezekiel", 48, "ezk"],
  ["DAN", "Daniel", 12, "dn"],
  ["HOS", "Hosea", 14],
  ["JOL", "Joel", 3, "jl"],
  ["AMO", "Amos", 9],
  ["OBA", "Obadiah", 1],
  ["JON", "Jonah", 4, "jnh"],
  ["MIC", "Micah", 7],
  ["NAM", "Nahum", 3, "nah"],
  ["HAB", "Habakkuk", 3, "hbk"],
  ["ZEP", "Zephaniah", 3],
  ["HAG", "Haggai", 2],
  ["ZEC", "Zechariah", 14],
  ["MAL", "Malachi", 4],
  ["MAT", "Matthew", 28, "mt"],
  ["MRK", "Mark", 16, "mk", "mrk"],
  ["LUK", "Luke", 24, "lk"],
  ["JHN", "John", 21, "jo", "joh", "jn", "jhn"],
  ["ACT", "Acts", 28],
  ["ROM", "Romans", 16, "rm"],
  ["1CO", "1 Corinthians", 16],
  ["2CO", "2 Corinthians", 13],
  ["GAL", "Galatians", 6],
  ["EPH", "Ephesians", 6],
  ["PHP", "Philippians", 4, "phil", "php"],
  ["COL", "Colossians", 4],
  ["1TH", "1 Thessalonians", 5],
  ["2TH", "2 Thessalonians", 3],
  ["1TI", "1 Timothy", 6, "tm"],
  ["2TI", "2 Timothy", 4, "tm"],
  ["TIT", "Titus", 3],
  ["PHM", "Philemon", 1, "phlm", "phm"],
  ["HEB", "Hebrews", 13],
  ["JAS", "James", 5, "jas", "jm"],
  ["1PE", "1 Peter", 5, "pt"],
  ["2PE", "2 Peter", 3, "pt"],
  ["1JN", "1 John", 5, "jn", "jhn"],
  ["2JN", "2 John", 1, "jn", "jhn"],
  ["3JN", "3 John", 1, "jn", "jhn"],
  ["JUD", "Jude", 1],
  ["REV", "Revelation", 22, "revelations", "rv", "apocalypse"],
];

export const bibleBooks: BibleBook[] = BOOKS.map(([id, name, chapters]) => ({
  id,
  name,
  chapters,
}));
const bookById = new Map(bibleBooks.map((book) => [book.id, book]));

interface KnownName {
  book: BibleBook;
  number: string;
  word: string;
  short: string[];
  /** Whether the number stands behind the name, as in "Korintotɔwo 1". */
  isBehind: boolean;
}

function toKnown(book: BibleBook, name: string, short: string[] = []): KnownName {
  const number = /^[123]|[123]$/.exec(name)?.[0] ?? "";
  return { book, number, word: squeeze(name), short, isBehind: /\D[123]$/.test(name) };
}

const known = BOOKS.map(([, name, , ...short], index) => toKnown(bibleBooks[index]!, name, short));

const NUMBERS: Record<string, string> = {
  i: "1",
  ii: "2",
  iii: "3",
  first: "1",
  second: "2",
  third: "3",
};

const REFERENCE = new RegExp(
  [
    /^(?:([123])(?:st|nd|rd)?[\s.]*|(iii|ii|i|first|second|third)\s+)?/,
    /([a-z][a-z\s.]*?)[\s.]*/,
    /(?:(\d{1,3})(?:[\s:.,]+(\d{1,3})(?:\s*(?:-|to|\s)\s*(\d{1,3}))?)?)?$/,
  ]
    .map(({ source }) => source)
    .join(""),
);

/**
 * Reads what people type, such as "jn 3 16-18". Gives every place it could mean, the likeliest
 * first. A translation may add the names it uses itself.
 */
export function readReference(
  text: string,
  names: { id: string; name: string }[] = [],
): Reference[] {
  const typed = fold(text)
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/(\d)\s*(?:verses|verse|vs|vv|v)[\s.]*(?=\d)/g, "$1:")
    .replace(/\s(?:chapter|chap|ch)[\s.]*(?=\d)/g, " ")
    .replace(/[\s:.,-]+$/, "")
    .trim();
  const parts = REFERENCE.exec(typed);
  if (!parts) return [];
  const [, digit, word, name, ...places] = parts;
  const numbers = places.map((place) => (place ? Number(place) : undefined));
  const bookNumber = digit ?? NUMBERS[word ?? ""] ?? "";
  const typedName = squeeze(name!);
  const own = names.flatMap(({ id, name: ownName }) => {
    const book = bookById.get(id);
    return book ? [toKnown(book, ownName)] : [];
  });
  const all = [...known, ...own];
  const usual = () =>
    findBooks(bookNumber, typedName, all).flatMap((book) => toReference(book, numbers));

  // "Korintotɔwo 1 13" is chapter 13 of the first letter.
  const behind = `${numbers[0] ?? ""}`;
  const numbered = own.filter(
    (book) => book.isBehind && book.word.startsWith(typedName) && book.number === behind,
  );
  if (bookNumber !== "" || numbered.length === 0) return usual();
  const isAlsoBook = all.some((book) => book.number === "" && book.word === typedName);
  return [
    ...(isAlsoBook ? usual() : []),
    ...numbered.flatMap(({ book }) => toReference(book, numbers.slice(1))),
  ];
}

function toReference(book: BibleBook, numbers: (number | undefined)[]): Reference[] {
  let [chapter = 1, from, to] = numbers;
  if (book.chapters === 1 && from === undefined && chapter > 1) [chapter, from] = [1, chapter];
  if (chapter < 1 || chapter > book.chapters || from === 0) return [];
  // An end before the start is usually a number that is still being typed.
  if (from === undefined || to === undefined || to <= from) to = undefined;
  return [
    {
      book: book.id,
      chapter,
      ...(from === undefined ? {} : { from }),
      ...(to === undefined ? {} : { to }),
    },
  ];
}

export function formatReference({ book, chapter, from, to }: Reference, name?: string): string {
  const place = `${name ?? bookById.get(book)?.name ?? book} ${chapter}`;
  if (from === undefined) return place;
  return `${place}:${from}${to === undefined ? "" : `–${to}`}`;
}

function findBooks(number: string, typed: string, names: KnownName[]): BibleBook[] {
  const possible = names.filter((book) => number === "" || book.number === number);
  const once = (found: { book: BibleBook }[]) => [...new Set(found.map(({ book }) => book))];
  const pick = (fits: (book: KnownName) => boolean) => once(possible.filter(fits));

  // "John" is the gospel, unless a number says that it is a letter.
  const exact = pick(
    (book) => book.number === number && (book.word === typed || book.short.includes(typed)),
  );
  if (exact.length > 0) return exact;
  const started = pick(({ word, short }) => word.startsWith(typed) || short.includes(typed));
  if (started.length > 0) return started;
  if (typed.length < 4) return [];

  const allowed = typed.length < 7 ? 1 : 2;
  // Measured both ways, so "jhon" is nearer to John than to Jonah.
  const distance = (word: string) =>
    Math.max(distanceToPrefix(typed, word), distanceToPrefix(word, typed));
  return once(
    possible
      .map(({ book, word }) => ({ book, far: distance(word) }))
      .filter(({ far }) => far <= allowed)
      .toSorted((a, b) => a.far - b.far),
  );
}

function squeeze(name: string): string {
  return fold(name).replace(/[^a-z]/g, "");
}
