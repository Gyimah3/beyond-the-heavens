import { expect, test } from "vitest";
import { bibleBooks, formatReference, readReference } from "./reference";

const read = (typed: string) => readReference(typed).map((found) => formatReference(found));

test("knows the 66 books and their 1189 chapters", () => {
  expect(bibleBooks).toHaveLength(66);
  expect(new Set(bibleBooks.map(({ id }) => id)).size).toBe(66);
  expect(bibleBooks.reduce((sum, { chapters }) => sum + chapters, 0)).toBe(1189);
});

test.each([
  ["john 3 16", "John 3:16"],
  ["John 3:16", "John 3:16"],
  ["jn 3:16-18", "John 3:16–18"],
  ["jn 3.16 – 18", "John 3:16–18"],
  ["john 3v16", "John 3:16"],
  ["john chapter 3 verse 16", "John 3:16"],
  ["john 3 verses 16 to 18", "John 3:16–18"],
  ["john3:16", "John 3:16"],
  ["1 cor 13", "1 Corinthians 13"],
  ["1cor13", "1 Corinthians 13"],
  ["I Cor 13:4", "1 Corinthians 13:4"],
  ["first corinthians 13", "1 Corinthians 13"],
  ["2nd tim 3 16", "2 Timothy 3:16"],
  ["ps 23", "Psalm 23"],
  ["psalms 119 105", "Psalm 119:105"],
  ["song of songs 2", "Song of Solomon 2"],
  ["revelations 14:12", "Revelation 14:12"],
  ["isaiah 40 31", "Isaiah 40:31"],
  ["isa 40", "Isaiah 40"],
  ["mt 28 19", "Matthew 28:19"],
  ["phil 4 13", "Philippians 4:13"],
])("%s is %s", (typed, wanted) => {
  expect(read(typed)[0]).toBe(wanted);
});

test("a book alone opens at its first chapter", () => {
  expect(read("genesis")).toEqual(["Genesis 1"]);
});

test("a book with one chapter needs only the verse", () => {
  expect(read("jude 3")).toEqual(["Jude 1:3"]);
  expect(read("jude 1")).toEqual(["Jude 1"]);
  expect(read("jude 1 3")).toEqual(["Jude 1:3"]);
});

test("works while someone is still typing", () => {
  expect(read("john 3:")).toEqual(["John 3"]);
  expect(read("john 3:16-")).toEqual(["John 3:16"]);
  expect(read("john 3:16-1")).toEqual(["John 3:16"]);
});

test("offers every book it could be", () => {
  expect(read("cor 13")).toEqual(["1 Corinthians 13", "2 Corinthians 13"]);
  expect(read("ma 5")).toEqual(["Matthew 5", "Mark 5"]);
});

test.each([
  ["jhon 3 16", "John 3:16"],
  ["corintians 13", "1 Corinthians 13"],
  ["1 thesalonians 5", "1 Thessalonians 5"],
  ["revalation 1", "Revelation 1"],
])("forgives the spelling of %s", (typed, wanted) => {
  expect(read(typed)[0]).toBe(wanted);
});

test.each([
  "",
  "295",
  "amazing grace",
  "john 99",
  "john 0",
  "3 john 5 16",
  "4 john 1",
  "for god so loved",
])("%j is no reference", (typed) => {
  expect(read(typed)).toEqual([]);
});

test("knows the names that a translation uses", () => {
  const twi = [
    { id: "JHN", name: "Yohane" },
    { id: "1CO", name: "1 Korintofoɔ" },
  ];
  const ewe = [
    { id: "JHN", name: "Yohanes" },
    { id: "1CO", name: "Korintotɔwo 1" },
    { id: "3JN", name: "Yohanes 3" },
  ];
  expect(readReference("yohane 3 16", twi)).toEqual(readReference("john 3 16"));
  expect(readReference("1 korintofoo 13", twi)).toEqual(readReference("1 cor 13"));
  expect(readReference("korintotowo 1 13", ewe)).toEqual(readReference("1 cor 13"));
  // The gospel comes first, but it could also be the third letter.
  expect(readReference("yohanes 3 1", ewe).map((found) => formatReference(found))).toEqual([
    "John 3:1",
    "3 John 1",
  ]);
  expect(readReference("john 3 16", twi)).toEqual(readReference("john 3 16"));
  expect(formatReference({ book: "JHN", chapter: 3, from: 16 }, "Yohane")).toBe("Yohane 3:16");
});
