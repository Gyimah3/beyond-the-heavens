import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ages, childrenLook, isReadable, lessonSteps } from "@bth/core";
import { expect, test } from "vitest";
import { childrenHymns, lessons } from "./lessons";
import { books, profiles } from "./library";

const folder = join(import.meta.dirname, "..");
const words = { start: "", remember: "", today: "", verse: "", prayer: "", week: "" };

/** Such as 14:29 of Matthew, in the World English Bible. */
function bibleVerse(book: string, place: string): string | undefined {
  const text = readFileSync(join(folder, "bibles/web.txt"), "utf8");
  const part = text.split(/^@ /m).find((one) => one.startsWith(book));
  return part
    ?.split("\n")
    .find((line) => line.startsWith(`${place} `))
    ?.slice(place.length + 1);
}

test("every picture of a lesson comes with the app", () => {
  for (const lesson of lessons) {
    const { slides } = lessonSteps(lesson, "middle", words).deck;
    const pictures = [
      ...slides.flatMap(({ image }) => image ?? []),
      ...lesson.questions.flatMap((one) => (one.kind === "picture" ? one.picture : [])),
    ];
    expect(pictures.length).toBeGreaterThan(5);
    for (const picture of pictures) {
      expect(picture).toMatch(/^lesson:[a-z0-9-]+$/);
      expect(existsSync(join(folder, "lessons", `${picture.slice(7)}.webp`))).toBe(true);
    }
  }
});

test.each(ages)("every lesson has a quiz for %s children that fits the screen", (age) => {
  for (const { questions } of lessons) {
    const asked = questions.filter((question) => question.ages.includes(age));
    expect(asked.length).toBeGreaterThanOrEqual(6);
    expect(new Set(questions.map(({ id }) => id)).size).toBe(questions.length);
    for (const question of asked) {
      expect(question.ask.length).toBeLessThanOrEqual(90);
      expect(question.why.length).toBeLessThanOrEqual(90);
      const options =
        question.kind === "truth"
          ? []
          : question.kind === "order"
            ? question.events
            : question.options;
      expect(new Set(options).size).toBe(options.length);
      expect(options.length).toBeLessThanOrEqual(4);
      for (const option of options) expect(option.length).toBeLessThanOrEqual(34);
    }
  }
});

test("a memory verse has the exact words of the Bible", () => {
  for (const { verse } of lessons) {
    const [, name, place] = /^(.+) (\d+:\d+)$/.exec(verse.reference)!;
    const code = { Psalm: "PSA" }[name!]!;
    expect(bibleVerse(code, place!)).toBe(verse.text.replaceAll("\n", " "));
  }
});

test("what a lesson adds for a church belongs to a profile, and fits", () => {
  const known = profiles.map(({ id }) => id);
  for (const { church } of lessons) {
    expect(Object.keys(church)).toContain("seventh-day-adventist");
    for (const [id, { words: told }] of Object.entries(church)) {
      expect(known).toContain(id);
      for (const age of ages) expect(told[age].split("\n")).toHaveLength(3);
    }
  }
});

test("children can read the words", () => {
  expect(isReadable(childrenLook)).toBe(true);
});

test("every hymn for children is in the book", () => {
  const { songs } = books.find(({ id }) => id === "christ-in-song-1908")!;
  const numbers = songs.map(({ number }) => Number(number));
  for (const number of childrenHymns) expect(numbers).toContain(number);
});
