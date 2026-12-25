import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fold, formatReference, readReference } from "@bth/core";
import type {
  BibleChapter,
  BibleInfo,
  BibleResult,
  BibleVerse,
  ChapterPlace,
  Reference,
} from "@bth/core";

export interface Bibles {
  list: () => BibleInfo[];
  /** The best matches first. */
  search: (bible: string, query: string) => BibleResult[];
  chapter: (bible: string, book: string, chapter: number) => BibleChapter | null;
  close: () => void;
}

const MOST_RESULTS = 30;
const ENGLISH = "English";

/** Opens every Bible in the folder. They are never written to, so they need no backup. */
export function openBibles(folder: string): Bibles {
  const names = existsSync(folder) ? readdirSync(folder) : [];
  const open = new Map<string, ReturnType<typeof openBible>>();
  for (const name of names.filter((file) => file.endsWith(".db")).toSorted()) {
    const id = name.slice(0, -".db".length);
    try {
      open.set(id, openBible(id, join(folder, name)));
    } catch (error) {
      console.error(`Could not open the Bible ${name}`, error);
    }
  }
  return {
    list: () => [...open.values()].map(({ info }) => info),
    search: (bible, query) => open.get(bible)?.search(query) ?? [],
    chapter: (bible, book, chapter) => open.get(bible)?.chapter(book, chapter) ?? null,
    close: () => {
      for (const { close } of open.values()) close();
      open.clear();
    },
  };
}

function openBible(id: string, file: string) {
  const db = new DatabaseSync(file, { readOnly: true });
  const prepare = () => {
    const about = db.prepare("SELECT name, short, language, credit FROM about").get()!;
    return {
      info: {
        id,
        name: `${about["name"]}`,
        short: `${about["short"]}`,
        language: `${about["language"]}`,
        credit: `${about["credit"]}`,
      } satisfies BibleInfo,
      books: db
        .prepare("SELECT id, name FROM books ORDER BY place")
        .all()
        .map((row) => ({ id: `${row["id"]}`, name: `${row["name"]}` })),
      byPlace: db.prepare(
        `SELECT * FROM verses WHERE book = $book AND chapter = $chapter
         AND last >= $from AND verse <= $to ORDER BY verse`,
      ),
      byWords: db.prepare(
        `SELECT verses.* FROM verse_search JOIN verses ON verses.number = verse_search.rowid
         WHERE verse_search MATCH ? ORDER BY rank LIMIT ${MOST_RESULTS}`,
      ),
      before: db.prepare(
        `SELECT book, chapter FROM verses WHERE number <
         (SELECT min(number) FROM verses WHERE book = ? AND chapter = ?)
         ORDER BY number DESC LIMIT 1`,
      ),
      after: db.prepare(
        `SELECT book, chapter FROM verses WHERE number >
         (SELECT max(number) FROM verses WHERE book = ? AND chapter = ?)
         ORDER BY number LIMIT 1`,
      ),
    };
  };
  let ready: ReturnType<typeof prepare>;
  try {
    ready = prepare();
  } catch (error) {
    db.close();
    throw error;
  }
  const { info, books, byPlace, byWords, before, after } = ready;
  const ownName = new Map(books.map((book) => [book.id, book.name]));
  const title = (place: Reference) =>
    formatReference(place, info.language === ENGLISH ? undefined : ownName.get(place.book));

  const toPlace = (row: Record<string, unknown> | undefined): ChapterPlace | null =>
    row ? { book: `${row["book"]}`, chapter: Number(row["chapter"]) } : null;
  const toVerse = (row: Record<string, unknown>): BibleVerse => ({
    verse: Number(row["verse"]),
    last: Number(row["last"]),
    text: `${row["text"]}`,
  });
  const versesAt = ({ book, chapter, from = 1, to }: Reference): BibleVerse[] =>
    byPlace.all({ book, chapter, from, to: to ?? from }).map(toVerse);

  const findPlaces = (query: string): BibleResult[] =>
    readReference(query, books).flatMap((wanted) => {
      const verses = versesAt(wanted);
      const [first] = verses;
      if (!first) return [];
      const { book, chapter } = wanted;
      const last = verses.at(-1)!.last;
      const place =
        wanted.from === undefined
          ? { book, chapter }
          : {
              book,
              chapter,
              from: first.verse,
              ...(last > first.verse ? { to: last } : {}),
            };
      return {
        book,
        chapter,
        verse: first.verse,
        title: title(place),
        line: first.text,
        match: "place" as const,
      };
    });

  const findWords = (query: string): BibleResult[] => {
    const typed = plain(query);
    if (typed.length < 2) return [];
    const parts = typed.split(" ");
    const toResults = (match: BibleResult["match"], rows: Record<string, unknown>[]) =>
      rows.map((row): BibleResult => {
        const { verse, last, text } = toVerse(row);
        const { book, chapter } = toPlace(row)!;
        const place = { book, chapter, from: verse, ...(last > verse ? { to: last } : {}) };
        return { book, chapter, verse, title: title(place), line: text, match };
      });

    const phrase = toResults("phrase", byWords.all(`"${typed}" *`));
    const all = toResults("words", byWords.all(parts.map((part) => `"${part}"*`).join(" ")));
    if (phrase.length > 0 || all.length > 0 || parts.length < 3) return [...phrase, ...all];

    // Words that are remembered a little wrong. Most of them must still be there.
    const wanted = Math.ceil(parts.length / 2) + 1;
    const any = byWords.all(parts.map((part) => `"${part}"`).join(" OR "));
    return toResults("words", any).filter(({ line }) => {
      const present = new Set(plain(line).split(" "));
      return parts.filter((part) => present.has(part)).length >= wanted;
    });
  };

  return {
    info,
    search: (query: string): BibleResult[] => {
      const seen = new Set<string>();
      return [...findPlaces(query), ...findWords(query)]
        .filter(({ book, chapter, verse }) => {
          // "Jonah 1" and "Jonah 1:1" open at the same verse, so only the first is offered.
          const place = `${book}.${chapter}.${verse}`;
          return !seen.has(place) && seen.add(place);
        })
        .slice(0, MOST_RESULTS);
    },
    chapter: (book: string, chapter: number): BibleChapter | null => {
      const verses = versesAt({ book, chapter, from: 1, to: Number.MAX_SAFE_INTEGER });
      if (verses.length === 0) return null;
      return {
        bible: id,
        short: info.short,
        book,
        chapter,
        title: title({ book, chapter }),
        verses,
        previous: toPlace(before.get(book, chapter)),
        next: toPlace(after.get(book, chapter)),
      };
    },
    close: () => db.close(),
  };
}

/** Makes the file that the app reads from one of the texts in packages/content/bibles. */
export function writeBible(file: string, text: string): void {
  rmSync(file, { force: true });
  const db = new DatabaseSync(file);
  try {
    db.exec(`
      PRAGMA journal_mode = OFF;
      BEGIN;
      CREATE TABLE about (name TEXT, short TEXT, language TEXT, credit TEXT) STRICT;
      CREATE TABLE books (place INTEGER PRIMARY KEY, id TEXT, name TEXT) STRICT;
      CREATE TABLE verses (
        number INTEGER PRIMARY KEY, book TEXT, chapter INTEGER, verse INTEGER, last INTEGER, text TEXT
      ) STRICT;
      CREATE VIRTUAL TABLE verse_search USING fts5 (words, content = '', prefix = '2 3');
    `);
    const about = new Map<string, string>();
    const addBook = db.prepare("INSERT INTO books (id, name) VALUES (?, ?)");
    const addVerse = db.prepare(
      "INSERT INTO verses (book, chapter, verse, last, text) VALUES (?, ?, ?, ?, ?)",
    );
    const addWords = db.prepare("INSERT INTO verse_search (rowid, words) VALUES (?, ?)");
    let book = "";
    for (const line of text.split(/\r?\n/)) {
      const [, key, value] = /^# (\w+): (.*)$/.exec(line) ?? [];
      const [, id, name] = /^@ (\w{3}) (.*)$/.exec(line) ?? [];
      const [, chapter, verse, last, words] = /^(\d+):(\d+)(?:-(\d+))? (.*)$/.exec(line) ?? [];
      if (key) about.set(key, value!);
      else if (id) {
        book = id;
        addBook.run(id, name!);
      } else if (words) {
        const { lastInsertRowid } = addVerse.run(
          book,
          Number(chapter),
          Number(verse),
          Number(last ?? verse),
          words,
        );
        addWords.run(lastInsertRowid, plain(words));
      } else if (line !== "") throw new Error(`Not a line of a Bible: ${line.slice(0, 80)}`);
    }
    db.prepare("INSERT INTO about VALUES (?, ?, ?, ?)").run(
      ...["name", "short", "language", "credit"].map((key) => about.get(key) ?? ""),
    );
    db.exec(`
      CREATE INDEX verses_by_place ON verses (book, chapter, verse);
      INSERT INTO verse_search (verse_search) VALUES ('optimize');
      COMMIT;
    `);
  } finally {
    db.close();
  }
}

/** Folded words with single spaces, which is also safe inside a search. */
function plain(text: string): string {
  return fold(text)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
