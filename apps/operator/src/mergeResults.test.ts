import type { BibleResult, PresentationResult } from "@bth/core";
import type { SongResult } from "@bth/protocol";
import { expect, test } from "vitest";
import { mergeResults } from "./mergeResults";

const song = (title: string): SongResult => ({
  id: title,
  title,
  author: "",
  numbers: [],
  line: "",
});
const verse = (title: string, match: BibleResult["match"]): BibleResult => ({
  book: "JHN",
  chapter: 3,
  verse: 16,
  title,
  line: "",
  match,
});
const merge = (query: string, songs: SongResult[], verses: BibleResult[]) =>
  mergeResults(query, songs, verses).map((found) => found.title);

test("a place in the Bible comes before songs", () => {
  expect(merge("john 3 16", [song("St John")], [verse("John 3:16", "place")])).toEqual([
    "John 3:16",
    "St John",
  ]);
});

test("a song that starts with the typed words comes before the Bible", () => {
  expect(
    merge(
      "the lord is my shepherd",
      [song("The Lord Is My Shepherd"), song("Other")],
      [verse("Psalm 23:1", "phrase")],
    ),
  ).toEqual(["The Lord Is My Shepherd", "Psalm 23:1", "Other"]);
});

test("a hymn is also found by the title that other churches know", () => {
  expect(
    merge(
      "holy holy holy",
      [{ ...song("Holy, Holy"), knownAs: "Holy, Holy, Holy" }],
      [verse("Isaiah 6:3", "phrase")],
    ),
  ).toEqual(["Holy, Holy", "Isaiah 6:3"]);
});

test("the exact words of a verse come before songs with some of the words", () => {
  expect(
    merge(
      "for god so loved",
      [song("Loved")],
      [verse("John 3:16", "phrase"), verse("1 John 4:10", "words")],
    ),
  ).toEqual(["John 3:16", "Loved", "1 John 4:10"]);
});

test("one or two common words mean a song first", () => {
  expect(merge("grace", [song("Amazing Grace")], [verse("John 1:14", "phrase")])).toEqual([
    "Amazing Grace",
    "John 1:14",
  ]);
});

test("a long list of songs does not hide the verses", () => {
  const songs = Array.from({ length: 60 }, (_, index) => song(`Song ${index}`));
  expect(merge("lord", songs, [verse("Psalm 23:1", "words")]).indexOf("Psalm 23:1")).toBeLessThan(
    10,
  );
});

test("nothing typed shows only songs", () => {
  expect(merge("", [song("A")], [])).toEqual(["A"]);
});

test("commas in a title do not matter", () => {
  expect(
    merge("holy holy holy", [song("Holy, Holy, Holy")], [verse("Isaiah 6:3", "phrase")]),
  ).toEqual(["Holy, Holy, Holy", "Isaiah 6:3"]);
});

test("the order of the songs stays, because the church's own hymnal comes first there", () => {
  expect(
    merge(
      "holy holy holy",
      [song("Lord God Almighty"), song("Holy, Holy, Holy"), song("Other")],
      [verse("Isaiah 6:3", "phrase")],
    ),
  ).toEqual(["Lord God Almighty", "Holy, Holy, Holy", "Isaiah 6:3", "Other"]);
});

test("slides whose name was typed come first, and others after the best songs", () => {
  const slides = (title: string): PresentationResult => ({ id: title, title, count: 1, line: "" });
  const titles = (query: string, name: string) =>
    mergeResults(query, [song("Hope of Glory")], [], [slides(name)]).map(({ title }) => title);
  expect(titles("hope", "Hope for today")).toEqual(["Hope for today", "Hope of Glory"]);
  expect(titles("hope", "Announcements")).toEqual(["Hope of Glory", "Announcements"]);
});
