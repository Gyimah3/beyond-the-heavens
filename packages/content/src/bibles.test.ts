import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { openBibles, writeBible } from "./bibles";
import type { Bibles } from "./bibles";

const small = `# name: Small Test Bible
# short: STB
# language: English
# credit: Made for tests.
@ GEN Genesis
1:1 In the beginning God created the heaven and the earth.
1:2 And the earth was without form, and void.
@ PSA Psalms
23:1 The LORD is my shepherd; I shall not want.
23:2-3 He maketh me to lie down. He restoreth my soul.
@ JHN John
3:15 That whosoever believeth in him should not perish.
3:16 For God so loved the world, that he gave his only begotten Son.
3:17 For God sent not his Son into the world to condemn the world.
@ 1JN 1 John
4:9 In this was manifested the love of God toward us, because God sent his Son into the world.
`;
const twi = `# name: Twi
# short: Twi
# language: Twi
# credit: Made for tests.
@ JHN Yohane
3:16 Na sɛdeɛ Onyankopɔn dɔɔ ewiase nie.
`;

let folder: string;
let bibles: Bibles;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "bth-bibles-"));
  writeBible(join(folder, "small.db"), small);
  writeBible(join(folder, "twi.db"), twi);
  bibles = openBibles(folder);
});
afterEach(() => {
  bibles.close();
  rmSync(folder, { recursive: true });
});

const find = (query: string, id = "small") => bibles.search(id, query).map(({ title }) => title);

test("lists the Bibles with their credits", () => {
  expect(bibles.list()).toEqual([
    {
      id: "small",
      name: "Small Test Bible",
      short: "STB",
      language: "English",
      credit: "Made for tests.",
    },
    { id: "twi", name: "Twi", short: "Twi", language: "Twi", credit: "Made for tests." },
  ]);
});

test("finds a verse by its place", () => {
  expect(bibles.search("small", "jn 3 16")).toEqual([
    {
      book: "JHN",
      chapter: 3,
      verse: 16,
      title: "John 3:16",
      line: "For God so loved the world, that he gave his only begotten Son.",
      match: "place",
    },
  ]);
});

test("a chapter begins at its first verse, and some verses at the first of them", () => {
  expect(bibles.search("small", "psalm 23")[0]).toMatchObject({ title: "Psalm 23", verse: 1 });
  expect(bibles.search("small", "john 3 16-17")[0]).toMatchObject({
    title: "John 3:16–17",
    verse: 16,
  });
});

test("a place is offered once, also when its first verse has the same word", () => {
  const jonah = small.replace("@ JHN John", "@ JON Jonah\n1:1 Now the word came unto Jonah.\n$&");
  writeBible(join(folder, "jonah.db"), jonah);
  bibles.close();
  bibles = openBibles(folder);
  expect(find("jon", "jonah")).toEqual(["Jonah 1"]);
});

test("a verse inside verses that were joined is found", () => {
  expect(bibles.search("small", "ps 23 3")[0]).toMatchObject({ title: "Psalm 23:2–3", verse: 2 });
});

test("a place that this Bible does not have is not offered", () => {
  expect(find("john 3 99")).toEqual([]);
  expect(find("mark 1")).toEqual([]);
});

test("finds verses by their words, the exact words first", () => {
  expect(find("for god so loved")).toEqual(["John 3:16"]);
  expect(find("god sent his son")).toEqual(["1 John 4:9", "John 3:17"]);
  expect(bibles.search("small", "for god so lov")[0]).toMatchObject({ match: "phrase" });
  expect(bibles.search("small", "son world god")[0]).toMatchObject({ match: "words" });
});

test("finds a verse that is remembered a little wrong", () => {
  expect(find("the lord is my good shepherd i shall never want")[0]).toBe("Psalm 23:1");
  expect(find("elephants")).toEqual([]);
});

test("finds words in letters that a keyboard may not have", () => {
  expect(find("onyankopon doo ewiase", "twi")).toEqual(["Yohane 3:16"]);
  expect(find("yohane 3 16", "twi")).toEqual(["Yohane 3:16"]);
  expect(find("john 3 16", "twi")).toEqual(["Yohane 3:16"]);
});

test.each(['"', "god* OR", "NEAR(god", "-", "'", "%", "  "])("survives %j", (query) => {
  expect(() => bibles.search("small", query)).not.toThrow();
});

test("gives a whole chapter, and its neighbours", () => {
  expect(bibles.chapter("small", "PSA", 23)).toEqual({
    bible: "small",
    short: "STB",
    book: "PSA",
    chapter: 23,
    title: "Psalm 23",
    verses: [
      { verse: 1, last: 1, text: "The LORD is my shepherd; I shall not want." },
      { verse: 2, last: 3, text: "He maketh me to lie down. He restoreth my soul." },
    ],
    previous: { book: "GEN", chapter: 1 },
    next: { book: "JHN", chapter: 3 },
  });
  expect(bibles.chapter("small", "GEN", 1)?.previous).toBeNull();
  expect(bibles.chapter("small", "GEN", 9)).toBeNull();
  expect(bibles.chapter("none", "GEN", 1)).toBeNull();
});

test("one damaged file does not take the other Bibles away", () => {
  bibles.close();
  writeFileSync(join(folder, "broken.db"), "not a database");
  bibles = openBibles(folder);
  expect(bibles.list().map(({ id }) => id)).toEqual(["small", "twi"]);
});

test("a missing folder gives no Bibles", () => {
  expect(openBibles(join(folder, "none")).list()).toEqual([]);
});
