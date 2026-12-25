import type { Song } from "@bth/core";
import { parseLyrics } from "@bth/core";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { books, numberings, profiles } from "./library";
import { openDatabase } from "./database";
import { createSongs } from "./songs";
import type { Songs } from "./songs";

const make = (id: string, title: string, lyrics: string, part: Partial<Song> = {}): Song => ({
  id,
  title,
  author: "",
  copyright: "",
  ccli: "",
  language: "",
  ...parseLyrics(lyrics),
  numbers: [],
  ...part,
});

function memorySongs(): Songs {
  const result = openDatabase(":memory:");
  if (!result.ok) throw new Error(result.reason);
  return createSongs(result.db);
}

let songs: Songs;
const find = (query: string, hymnals: string[] = []) =>
  songs.search(query, hymnals).map(({ id }) => id);

beforeEach(() => {
  songs = memorySongs();
});

describe("saving", () => {
  const song = make("a", "River of Light", "one\n\nChorus\ntwo", {
    author: "A. Writer",
    copyright: "© 2020",
    ccli: "7",
    language: "en",
    order: ["c", "v1"],
    numbers: [{ hymnal: "Blue Book", number: "48" }],
    theme: "sea",
  });

  test("keeps everything about a song", () => {
    songs.save(song);
    expect(songs.get("a")).toEqual(song);
    expect(songs.get("b")).toBeNull();
  });

  test("saving again replaces the song, also for search", () => {
    songs.save(song);
    songs.save({ ...song, title: "Stream", numbers: [] });
    expect(songs.get("a")?.title).toBe("Stream");
    expect(find("river")).toEqual([]);
    expect(find("48")).toEqual([]);
    expect(find("stream")).toEqual(["a"]);
  });

  test("a deleted song leaves the list and can come back", () => {
    songs.save(song);
    songs.remove("a");
    expect([find("river"), find(""), find("48"), songs.all()]).toEqual([[], [], [], []]);
    songs.restore("a");
    expect(find("river")).toEqual(["a"]);
  });
});

describe("search", () => {
  test("finds by the start of words in title, author and lyrics, in any order", () => {
    songs.save(make("a", "River of Light", "Morning breaks over the hills", { author: "Mensah" }));
    songs.save(make("b", "Evening", "Stars above"));
    for (const query of ["light riv", "RIVER", "mensah", "over the hil", "mor bre"]) {
      expect(find(query)).toEqual(["a"]);
    }
  });

  test("puts titles before words inside a song", () => {
    songs.save(make("words", "Another", "grace upon grace upon grace"));
    songs.save(make("inside", "The Day of Grace", "x"));
    songs.save(make("start", "Grace Abounds", "x"));
    songs.save(make("exact", "Grace", "x"));
    expect(find("grace")).toEqual(["exact", "start", "inside", "words"]);
  });

  test("shows the line that matched", () => {
    songs.save(make("a", "Title", "first line\nThe Hills are bright\nlast"));
    expect(songs.search("hills bright", [])[0]?.line).toBe("The Hills are bright");
    expect(songs.search("title", [])[0]?.line).toBe("first line");
  });

  test("accents, apostrophes and Ghanaian letters may be left out, or typed", () => {
    songs.save(make("a", "Ɔdɔ yɛ", "Heav’n's señor ev'ry"));
    for (const query of ["odo ye", "Ɔdɔ", "heavns", "heav'n", "senor", "every", "ev'ry"]) {
      expect([query, find(query)]).toEqual([query, ["a"]]);
    }
  });

  test("forgives typing mistakes, but prefers what was typed", () => {
    songs.save(make("a", "Amazing Light", "wonderful"));
    songs.save(make("b", "Amzi", "other"));
    expect(find("amazign light")).toEqual(["a"]);
    expect(find("wondreful")).toEqual(["a"]);
    expect(find("amzi")).toEqual(["b"]);
    expect(find("zzzzqqqq")).toEqual([]);
  });

  test("still finds a line that is remembered a little wrong", () => {
    songs.save(make("a", "One", "bright morning over quiet hills"));
    songs.save(make("b", "Two", "nothing here"));
    expect(find("bright evening over quiet hills")[0]).toBe("a");
  });

  test("a number finds that hymn, first in the hymnals this church uses", () => {
    const number = (hymnal: string) => ({ numbers: [{ hymnal, number: "48" }] });
    songs.save(make("a", "A", "x", number("Blue Book")));
    songs.save(make("b", "B", "x", number("Christ in Song")));
    songs.save(make("c", "48 Hours", "x"));
    songs.save(make("d", "D", "x", { numbers: [{ hymnal: "Blue Book", number: "480" }] }));
    expect(find("48", ["Christ in Song"])).toEqual(["b", "a", "c"]);
    expect(find("48", ["Blue Book"])).toEqual(["a", "b", "c"]);
    expect(find("cis 48")).toEqual(["b"]);
    expect(find("Blue 48")).toEqual(["a"]);
    expect(find("048")).toEqual(["a", "b"]);
  });

  test("an empty search shows what was used last, then the rest by title", () => {
    for (const title of ["Cedar", "Ash", "Birch"]) songs.save(make(title, title, "x"));
    songs.markUsed("Cedar");
    expect(find(" ")).toEqual(["Cedar", "Ash", "Birch"]);
  });

  test("recent songs are only the ones that were used, the last one first", () => {
    for (const title of ["Ash", "Birch", "Cedar"]) songs.save(make(title, title, "x"));
    expect(songs.recent(5)).toEqual([]);
    vi.useFakeTimers({ now: 1000 });
    songs.markUsed("Birch");
    vi.setSystemTime(2000);
    songs.markUsed("Cedar");
    vi.setSystemTime(3000);
    songs.markUsed("Ash");
    vi.useRealTimers();
    const recent = (most: number) => songs.recent(most).map(({ id }) => id);
    expect(recent(5)).toEqual(["Ash", "Cedar", "Birch"]);
    expect(recent(2)).toEqual(["Ash", "Cedar"]);
    songs.remove("Ash");
    expect(recent(1)).toEqual(["Cedar"]);
  });

  test("odd input is only text", () => {
    songs.save(make("a", "Plain", "x"));
    for (const query of ['"', "* OR", "title:plain", "-", "(", "NEAR(", "%", "'; DROP"]) {
      expect(() => find(query)).not.toThrow();
    }
  });
});

describe("importing", () => {
  test("skips songs that are already here, and keeps other versions", () => {
    const first = make("1", "River", "one\ntwo");
    expect(songs.add([first, { ...first, id: "2", title: "RIVER" }])).toBe(1);
    expect(songs.add([{ ...first, id: "3" }, make("4", "River", "one\nthree")])).toBe(1);
    expect(songs.all().map(({ id }) => id)).toEqual(["1", "4"]);
  });

  test("a song that was deleted can be imported again", () => {
    const song = make("1", "River", "one");
    songs.save(song);
    songs.remove("1");
    expect(songs.add([{ ...song, id: "2" }])).toBe(1);
  });
});

describe("bundled hymns", () => {
  test("are added once, so deleted ones stay away and changed ones stay changed", () => {
    songs.addBooks(books);
    songs.remove("christ-in-song-1908:205");
    songs.addBooks(books);
    expect(songs.get("christ-in-song-1908:205")).toBeNull();
    expect(songs.all()).toHaveLength(945 + 8 + 239 - 1);
  });

  test("each church sees its own version first", () => {
    songs.addBooks(books);
    const first = (query: string, id: string) =>
      find(query, profiles.find((profile) => profile.id === id)!.hymnals)[0];
    expect(first("holy holy holy", "general")).toBe("general:holy-holy-holy");
    expect(first("holy holy holy", "seventh-day-adventist")).toBe("christ-in-song-1908:327");
    expect(first("205", "seventh-day-adventist")).toBe("christ-in-song-1908:205");
    expect(first("a foretaste of glory divine", "seventh-day-adventist")).toBe(
      "christ-in-song-1908:205",
    );
  });

  test("a church with its own hymnal does not see the same hymn twice", () => {
    songs.addBooks(books);
    const own = profiles.find(({ id }) => id === "seventh-day-adventist")!.hymnals;
    for (const query of ["holy holy holy", "blessed assurance", "abide with me"]) {
      expect(find(query, own).filter((id) => id.startsWith("general:"))).toEqual([]);
    }
    expect(songs.search("holy holy holy", own)[0]).toMatchObject({
      id: "christ-in-song-1908:327",
      knownAs: "Holy, Holy, Holy",
    });
    expect(find("joy to the world", own)).toContain("general:joy-to-the-world");
    // What the church changed is its own, and stays in sight.
    const holy = songs.get("general:holy-holy-holy")!;
    songs.save({ ...holy, sections: holy.sections.slice(0, 2) });
    expect(find("holy holy holy", own)).toContain("general:holy-holy-holy");
  });

  test("are complete and clean", () => {
    songs.addBooks(books);
    for (const song of songs.all()) {
      const text = song.sections.map((section) => section.text).join("\n");
      expect(song.title).toMatch(/^[^_"|]*\p{L}[^_"|]*$/u);
      expect(song.title).not.toContain("--");
      expect(text).not.toMatch(/[[\]{}=_*<>#|�]|^\d|Chorus|Refrain| {2}|\n\n/m);
      expect(song.sections.every((section) => section.text.length > 10)).toBe(true);
      expect(song.copyright).toBe("Public domain");
    }
  });
});

test("every church profile is complete", () => {
  expect(profiles[0]?.id).toBe("general");
  expect(new Set(profiles.map(({ id }) => id)).size).toBe(profiles.length);
  const known = [...books, ...numberings].map(({ hymnal }) => hymnal);
  for (const { name, hymnals } of profiles) {
    expect(name).not.toBe("");
    for (const hymnal of hymnals) expect(known).toContain(hymnal);
  }
});

test("finds a song among 10,000 in less than a tenth of a second", () => {
  const letters = (n: number) =>
    `${n}`.replace(/\d/g, (digit) => "aeioubdfgk"[Number(digit)]!).padStart(4, "w");
  const line = (n: number) =>
    Array.from({ length: 8 }, (_, i) => letters((n * 7 + i * 13) % 5000)).join(" ");
  songs.add(
    Array.from({ length: 10_000 }, (_song, n) =>
      make(`${n}`, `Song ${n}`, Array.from({ length: 16 }, (_, i) => line(n + i)).join("\n")),
    ),
  );
  for (const query of [
    "song 77",
    "word12 word25",
    "s",
    "wrod4321",
    "",
    "song word1 wxrd2 nothing",
  ]) {
    songs.search(query, []);
    const times = Array.from({ length: 5 }, () => {
      const start = performance.now();
      songs.search(query, []);
      return performance.now() - start;
    });
    expect({ query, fast: Math.min(...times) < 100 }).toEqual({ query, fast: true });
  }
}, 60_000);

describe("numbers of other hymnals", () => {
  const list = { id: "blue-1990", hymnal: "Blue Book", songs: { "7": "a", "8": "a", "9": "gone" } };

  test("are added once, and keep what the church changed", () => {
    songs.save(make("a", "A", "x", { numbers: [{ hymnal: "Red Book", number: "1" }] }));
    songs.addNumbers([list]);
    expect(songs.get("a")!.numbers).toEqual([
      { hymnal: "Red Book", number: "1" },
      { hymnal: "Blue Book", number: "7" },
      { hymnal: "Blue Book", number: "8" },
    ]);
    expect(find("blue 7")).toEqual(["a"]);
    songs.save({ ...songs.get("a")!, numbers: [] });
    songs.addNumbers([list]);
    expect(songs.get("a")!.numbers).toEqual([]);
  });

  test("the number of the church's own hymnal is named first", () => {
    songs.save(make("a", "Light", "x", { numbers: [{ hymnal: "Red Book", number: "1" }] }));
    songs.addNumbers([list]);
    const numbers = songs.search("light", ["Blue Book"])[0]!.numbers;
    expect(numbers.map(({ hymnal }) => hymnal)).toEqual(["Blue Book", "Blue Book", "Red Book"]);
  });

  test("every number leads to a hymn that comes with the app", () => {
    songs.addBooks(books);
    for (const { songs: known } of numberings) {
      for (const id of Object.values(known)) expect([id, songs.get(id)?.id]).toEqual([id, id]);
    }
  });

  test.each([
    ["1", "Praise to the Lord"],
    ["sdah 73", "Holy, Holy"],
    ["93", "God Made Them"],
    ["462", "Blessed Assurance"],
  ])("an Adventist church finds %s", (typed, title) => {
    songs.addBooks(books);
    songs.addNumbers(numberings);
    const own = profiles.find(({ id }) => id === "seventh-day-adventist")!.hymnals;
    expect(songs.search(typed, own)[0]!.title).toContain(title);
  });
});

describe("numbers with letters", () => {
  test("the parts of a hymnal that count for themselves are found by letters and number", () => {
    const at = (number: string) => ({ numbers: [{ hymnal: "Twi Hymnal", number }] });
    songs.save(make("plain", "One", "x", at("5")));
    songs.save(make("n", "Two", "x", at("N 5")));
    songs.save(make("ng", "Three", "x", at("NG 5")));
    expect(find("ng 5")).toEqual(["ng"]);
    expect(find("NG05")).toEqual(["ng"]);
    expect(find("n5")).toEqual(["n"]);
    expect(find("5")).toEqual(["plain"]);
    expect(find("twi ng 5")).toEqual(["ng"]);
  });

  test("ng finds the letter that many keyboards do not have", () => {
    songs.save(make("a", "Ŋutifafa", "Ŋutifafa na mi"));
    expect(find("ngutifafa")).toEqual(["a"]);
    expect(find("nutifafa")).toEqual(["a"]);
    expect(find("ŋutifafa")).toEqual(["a"]);
  });
});
