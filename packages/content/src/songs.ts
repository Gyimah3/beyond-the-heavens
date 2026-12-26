import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { distanceToPrefix, fold, playOrder, spellOut } from "@bth/core";
import type { Song, SongNumber, SongSection } from "@bth/core";
import { books as bundled } from "./library";
import type { Book, Numbering } from "./library";

export interface SongResult {
  id: string;
  title: string;
  author: string;
  numbers: SongNumber[];
  /** The title in other books, when this one has another. */
  knownAs?: string;
  /** The line that matches best, or the first one. */
  line: string;
}

export interface Songs {
  /** The best matches first. An empty query gives the songs used last, then all by title. */
  search: (query: string, hymnals: string[]) => SongResult[];
  /** Only songs that were used, the last one first. */
  recent: (most: number) => SongResult[];
  get: (id: string) => Song | null;
  all: () => Song[];
  save: (song: Song) => void;
  /** Deleted songs are kept, so a mistake can be undone. */
  remove: (id: string) => void;
  restore: (id: string) => void;
  markUsed: (id: string) => void;
  /** Adds the songs that are not here yet, and tells how many. */
  add: (songs: Song[]) => number;
  /** Adds each book once. */
  addBooks: (books: Book[]) => void;
  /** Adds the numbers of each hymnal once, to songs that are here. */
  addNumbers: (numberings: Numbering[]) => void;
}

const MOST_RESULTS = 60;
type Row = Record<string, SQLOutputValue>;

export function createSongs(db: DatabaseSync): Songs {
  const one = db.prepare("SELECT * FROM songs WHERE id = ? AND deleted_at IS NULL");
  const every = db.prepare("SELECT * FROM songs WHERE deleted_at IS NULL ORDER BY number");
  const recent = db.prepare(
    `SELECT * FROM songs WHERE deleted_at IS NULL
     ORDER BY last_used_at DESC NULLS LAST, sort_title, number LIMIT ${MOST_RESULTS}`,
  );
  const used = db.prepare(
    `SELECT * FROM songs WHERE deleted_at IS NULL AND last_used_at IS NOT NULL
     ORDER BY last_used_at DESC LIMIT ?`,
  );
  const byNumber = db.prepare(
    `SELECT songs.*, song_numbers.hymnal AS found_in FROM song_numbers
     JOIN songs ON songs.number = song_numbers.song
     WHERE song_numbers.number = ? AND deleted_at IS NULL ORDER BY sort_title`,
  );
  const byWords = db.prepare(
    `SELECT songs.* FROM song_search JOIN songs ON songs.number = song_search.rowid
     WHERE song_search MATCH $match
     ORDER BY sort_title = $phrase DESC,
       substr(sort_title, 1, length($phrase)) = $phrase DESC,
       instr(sort_title, $phrase) > 0 DESC,
       instr(song_search.words, $phrase) > 0 DESC,
       bm25(song_search, 10, 3, 1)
     LIMIT ${MOST_RESULTS}`,
  );
  const byAnyWord = db.prepare(
    `SELECT songs.* FROM (
       SELECT rowid FROM song_search WHERE song_search MATCH ? ORDER BY rank LIMIT ${MOST_RESULTS}
     ) AS found JOIN songs ON songs.number = found.rowid`,
  );
  const wordExists = db.prepare("SELECT 1 FROM song_words WHERE term >= ? AND term < ? LIMIT 1");
  const vocabulary = db.prepare("SELECT term FROM song_words WHERE length(term) >= ?");
  const write = db.prepare(
    `INSERT INTO songs (id, title, author, copyright, ccli, language, sections, play_order,
       hymnal_numbers, sort_title, updated_at, theme)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET title = excluded.title, author = excluded.author,
       copyright = excluded.copyright, ccli = excluded.ccli, language = excluded.language,
       sections = excluded.sections, play_order = excluded.play_order,
       hymnal_numbers = excluded.hymnal_numbers, sort_title = excluded.sort_title,
       updated_at = excluded.updated_at, theme = excluded.theme, deleted_at = NULL
     RETURNING number`,
  );
  const removeWords = db.prepare("DELETE FROM song_search WHERE rowid = ?");
  const addWords = db.prepare(
    "INSERT INTO song_search (rowid, title, author, words) VALUES (?, ?, ?, ?)",
  );
  const removeNumbers = db.prepare("DELETE FROM song_numbers WHERE song = ?");
  const addNumber = db.prepare("INSERT INTO song_numbers (song, hymnal, number) VALUES (?, ?, ?)");
  const setDeleted = db.prepare("UPDATE songs SET deleted_at = ? WHERE id = ? RETURNING number");
  const setUsed = db.prepare("UPDATE songs SET last_used_at = ? WHERE id = ?");
  const hasBook = db.prepare("SELECT 1 FROM books_added WHERE id = ?");
  const addBook = db.prepare("INSERT INTO books_added (id) VALUES (?)");

  const together = (run: () => void) => {
    db.exec("BEGIN");
    try {
      run();
      db.exec("COMMIT");
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    }
  };

  const save = (song: Song) => {
    const now = new Date().toISOString();
    const number = write.get(
      song.id,
      song.title,
      song.author,
      song.copyright,
      song.ccli,
      song.language,
      JSON.stringify(song.sections),
      JSON.stringify(song.order),
      JSON.stringify(song.numbers),
      plain(song.title),
      now,
      song.theme ?? null,
    )!["number"]!;
    removeWords.run(number);
    const text = song.sections.map((section) => section.text).join("\n");
    addWords.run(
      number,
      bothSpellings(song.title),
      bothSpellings(song.author),
      bothSpellings(text),
    );
    removeNumbers.run(number);
    for (const entry of song.numbers) {
      addNumber.run(number, fold(entry.hymnal), cleanNumber(entry.number));
    }
  };

  const get = (id: string) => {
    const row = one.get(id);
    return row ? toSong(row) : null;
  };
  const all = () => every.all().map(toSong);

  const findNumber = (typed: string, hymnals: string[]): Row[] => {
    const order = hymnals.map(fold);
    const place = (row: Row) => {
      const index = order.indexOf(`${row["found_in"]}`);
      return index < 0 ? order.length : index;
    };
    // Some hymnals have parts that count for themselves, such as NG 5.
    const ways = [/^(.*?)\s*([a-z]{1,3}\s*\d+[a-z]?)$/, /^(.*?)\s*(\d+[a-z]?)$/];
    return ways.flatMap((way) => {
      const parts = way.exec(typed);
      if (!parts) return [];
      const wanted = parts[1]!;
      return byNumber
        .all(cleanNumber(parts[2]!))
        .filter((row) => {
          const hymnal = `${row["found_in"]}`;
          const initials = hymnal
            .split(/\s+/)
            .map((word) => word[0])
            .join("");
          const isNamed =
            hymnal.startsWith(wanted) || hymnal.replaceAll(" ", "").startsWith(wanted);
          return isNamed || initials === wanted;
        })
        .toSorted((a, b) => place(a) - place(b));
    });
  };

  /** The typed word when some song has it, or else the words that look most like it. */
  const likeliest = (word: string): string[] => {
    const canBeWrong = word.length >= 3 && !/\d/.test(word);
    if (!canBeWrong || wordExists.get(word, `${word}\u{10FFFF}`)) return [word];
    let allowed = word.length < 6 ? 1 : 2;
    let best: string[] = [];
    for (const { term } of vocabulary.iterate(word.length - allowed)) {
      const distance = distanceToPrefix(word, `${term}`.slice(0, word.length + allowed));
      if (distance > allowed) continue;
      if (distance < allowed) best = [];
      allowed = distance;
      best.push(`${term}`);
    }
    return best.length > 0 ? best.slice(0, 20) : [word];
  };

  const findWords = (typed: string): { rows: Row[]; words: string[][] } => {
    const words = typed.split(" ").map(likeliest);
    const phrase = words.map((choices) => choices[0]).join(" ");
    const groups = words.map((choices) => `(${choices.map((word) => `"${word}"*`).join(" OR ")})`);
    let rows = byWords.all({ match: groups.join(" AND "), phrase });
    if (rows.length === 0 && groups.length > 2) {
      // Words that are remembered a little wrong. Most of them must still be there.
      const known = words.filter(([word]) => wordExists.get(word!, `${word}\u{10FFFF}`));
      if (known.length * 2 > words.length) {
        const wanted = Math.ceil(words.length / 2) + 1;
        rows = byAnyWord
          .all(groups.join(" OR "))
          .filter((row) => countWords(`${row["title"]} ${row["sections"]}`, words) >= wanted);
      }
    }
    return { rows, words };
  };

  return {
    recent: (most) => used.all(most).map((row) => toResult(row, [])),
    get,
    all,
    save: (song) => together(() => save(song)),
    remove: (id) =>
      together(() => {
        const row = setDeleted.get(new Date().toISOString(), id);
        if (row) removeWords.run(row["number"]!);
      }),
    restore: (id) =>
      together(() => {
        if (!setDeleted.get(null, id)) return;
        save(get(id)!);
      }),
    markUsed: (id) => {
      setUsed.run(new Date().toISOString(), id);
    },
    add: (songs) => {
      const known = new Set(all().map(sameSong));
      const missing = songs.filter((song) => {
        const key = sameSong(song);
        if (known.has(key)) return false;
        known.add(key);
        return true;
      });
      together(() => missing.forEach(save));
      return missing.length;
    },
    addBooks: (books) => {
      for (const book of books) {
        if (hasBook.get(book.id)) continue;
        together(() => {
          for (const song of toSongs(book)) save(song);
          addBook.run(book.id);
        });
      }
    },
    addNumbers: (numberings) => {
      for (const { id: list, hymnal, songs } of numberings) {
        if (hasBook.get(list)) continue;
        const numbers = new Map<string, SongNumber[]>();
        for (const [number, id] of Object.entries(songs)) {
          numbers.set(id, [...(numbers.get(id) ?? []), { hymnal, number }]);
        }
        together(() => {
          for (const [id, more] of numbers) {
            const song = get(id);
            const isNew = song?.numbers.every((entry) => entry.hymnal !== hymnal);
            if (song && isNew) save({ ...song, numbers: [...song.numbers, ...more] });
          }
          addBook.run(list);
        });
      }
    },
    search: (query, hymnals) => {
      const typed = plain(query);
      if (typed === "") return recent.all().map((row) => toResult(row, []));
      const { rows, words } = findWords(typed);
      const own = hymnals.map(fold);
      // Two hymnals may have the same title. Show the one this church sings from first.
      const isOwn = (row: Row) => {
        const numbers = toNumbers(row);
        return own.length === 0
          ? numbers.length === 0 || untouched.has(`${row["id"]}`)
          : numbers.some(({ hymnal }) => own.includes(fold(hymnal)));
      };
      // Its title there may be shorter than the words people know, so look at the first line too.
      const startsWithTyped = (row: Row) => {
        const firstLine =
          own.length > 0 ? (toSong(row).sections[0]?.text.split("\n")[0] ?? "") : "";
        return `${row["sort_title"]}`.startsWith(typed) || plain(firstLine).startsWith(typed);
      };
      const best = rows.filter((row) => isOwn(row) && startsWithTyped(row));
      // The church has this hymn in its own book, so the copy for every church is one too many.
      const ownStarts = new Set(own.length > 0 ? rows.filter(isOwn).map(startOf) : []);
      const isSpare = (row: Row) =>
        !isOwn(row) &&
        untouched.get(`${row["id"]}`) === row["sections"] &&
        ownStarts.has(startOf(row));
      const otherTitles = new Map(
        rows.filter(isSpare).map((row) => [startOf(row), `${row["title"]}`]),
      );
      const ordered = [
        ...findNumber(typed, hymnals),
        ...best,
        ...rows.filter((row) => !isSpare(row)),
      ];
      const seen = new Set<SQLOutputValue>();
      return ordered
        .filter(({ id }) => !seen.has(id!) && seen.add(id!))
        .slice(0, MOST_RESULTS)
        .map((row) => {
          const knownAs = isOwn(row) ? otherTitles.get(startOf(row)) : undefined;
          const result = toResult(row, words);
          const place = ({ hymnal }: SongNumber) => {
            const index = own.indexOf(fold(hymnal));
            return index < 0 ? own.length : index;
          };
          const numbers = result.numbers.toSorted((a, b) => place(a) - place(b));
          return { ...result, numbers, ...(knownAs ? { knownAs } : {}) };
        });
    },
  };
}

/** The hymns for every church, just as they came with the app. */
const untouched = new Map(
  bundled
    .filter(({ hymnal }) => hymnal === null)
    .flatMap(toSongs)
    .map(({ id, sections }) => [id, JSON.stringify(sections)]),
);

/** Enough words to know a hymn by, also when two books differ a little. */
const startOf = (row: Row) =>
  plain(toSong(row).sections[0]?.text ?? "")
    .replaceAll(" ", "")
    .slice(0, 25);

/** Folded words with single spaces, which is also safe inside a search. */
function plain(text: string): string {
  return fold(text)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Hymnals print heav'n. People type heaven, or heavn. */
function bothSpellings(text: string): string {
  // Many keyboards do not have ŋ, and people type n or ng.
  const ways = [text, spellOut(text), text.replace(/ŋ/gi, "ng")];
  return [...new Set(ways.map(plain))].join(" | ");
}

const cleanNumber = (number: string) =>
  fold(number)
    .replace(/\s+/g, "")
    .replace(/^([a-z]*)0+(?=\d)/, "$1");

const sameSong = ({ title, sections }: Song) =>
  plain(`${title} ${sections.map(({ text }) => text).join(" ")}`);

function countWords(text: string, words: string[][]): number {
  const present = ` ${bothSpellings(text)}`;
  return words.filter((choices) => choices.some((word) => present.includes(` ${word}`))).length;
}

function toSongs({ id, hymnal, copyright, language, songs }: Book): Song[] {
  return songs.map((song) => {
    const usual = playOrder({ sections: song.sections, order: [] }).join(" ");
    return {
      id: `${id}:${song.id}`,
      title: song.title,
      author: song.author,
      copyright,
      ccli: "",
      language,
      sections: song.sections,
      order: song.order.join(" ") === usual ? [] : song.order,
      numbers: hymnal && song.number ? [{ hymnal, number: song.number }] : [],
    };
  });
}

const toNumbers = (row: Row) => JSON.parse(`${row["hymnal_numbers"]}`) as SongNumber[];

function toSong(row: Row): Song {
  return {
    id: `${row["id"]}`,
    title: `${row["title"]}`,
    author: `${row["author"]}`,
    copyright: `${row["copyright"]}`,
    ccli: `${row["ccli"]}`,
    language: `${row["language"]}`,
    sections: JSON.parse(`${row["sections"]}`) as SongSection[],
    order: JSON.parse(`${row["play_order"]}`) as string[],
    numbers: toNumbers(row),
    ...(row["theme"] === null ? {} : { theme: `${row["theme"]}` }),
  };
}

function toResult(row: Row, words: string[][]): SongResult {
  const { id, title, author, numbers, sections } = toSong(row);
  const lines = sections.flatMap(({ text }) => text.split("\n"));
  let line = lines[0] ?? "";
  let most = 0;
  for (const candidate of words.length > 0 ? lines : []) {
    const count = countWords(candidate, words);
    if (count > most) [line, most] = [candidate, count];
  }
  return { id, title, author, numbers, line };
}
