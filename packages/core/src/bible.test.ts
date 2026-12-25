import { expect, test } from "vitest";
import { chapterSlides } from "./bible";
import type { BibleChapter } from "./bible";
import { plainLook } from "./theme";

const chapter = (...texts: string[]): BibleChapter => ({
  bible: "kjv",
  short: "KJV",
  book: "JHN",
  chapter: 3,
  title: "John 3",
  verses: texts.map((text, index) => ({ verse: index + 1, last: index + 1, text })),
  previous: null,
  next: null,
});

test("every verse is a slide that says where it is from", () => {
  expect(chapterSlides(chapter("First.", "Second."), plainLook)).toEqual([
    { id: "1.1", text: "First.", look: plainLook, verse: "1", reference: "John 3:1 · KJV" },
    { id: "2.1", text: "Second.", look: plainLook, verse: "2", reference: "John 3:2 · KJV" },
  ]);
});

test("verses that were joined keep both numbers", () => {
  const joined = { ...chapter(), verses: [{ verse: 22, last: 23, text: "Both." }] };
  expect(chapterSlides(joined, plainLook)[0]).toMatchObject({
    id: "22.1",
    verse: "22–23",
    reference: "John 3:22–23 · KJV",
  });
});

test("a long verse is divided where a reader would breathe, and loses nothing", () => {
  const long =
    "Then were the king's scribes called at that time in the third month, that is, the month Sivan, on the three and twentieth day thereof; and it was written according to all that Mordecai commanded unto the Jews, and to the lieutenants, and the deputies and rulers of the provinces which are from India unto Ethiopia, an hundred twenty and seven provinces.";
  const slides = chapterSlides(chapter(long), plainLook);
  expect(slides.map(({ id }) => id)).toEqual(["1.1", "1.2"]);
  expect(slides.map(({ text }) => text).join(" ")).toBe(long);
  expect(slides[0]!.text).toMatch(/[,;.]$/);
  for (const { text } of slides) expect(text.length).toBeLessThanOrEqual(220);
});

test("words without any pause are still divided", () => {
  const slides = chapterSlides(chapter("word ".repeat(100).trim()), plainLook);
  expect(slides.length).toBeGreaterThan(1);
  for (const { text } of slides) expect(text.length).toBeLessThanOrEqual(220);
});
