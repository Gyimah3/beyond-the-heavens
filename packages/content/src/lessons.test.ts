import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ages,
  childrenLook,
  isReadable,
  lessonSteps,
  lessonTemplates,
  pageLayouts,
} from "@bth/core";
import { expect, test } from "vitest";
import { childrenHymns, lessons } from "./lessons";
import { books, profiles } from "./library";

const folder = join(import.meta.dirname, "..");
const bible = readFileSync(join(folder, "bibles/web.txt"), "utf8").split(/^@ /m);
const words = { start: "", remember: "", today: "", verse: "", prayer: "", week: "" };

const codes: Record<string, string> = {
  Genesis: "GEN",
  Exodus: "EXO",
  Psalm: "PSA",
  Matthew: "MAT",
  Mark: "MRK",
  Luke: "LUK",
  John: "JHN",
  Romans: "ROM",
  Ephesians: "EPH",
  Philippians: "PHP",
};

/** Such as 14:29 of Matthew, in the World English Bible. */
function bibleVerse(book: string, place: string): string | undefined {
  const part = bible.find((one) => one.startsWith(book));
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

test("the words of a story are short enough for the age and for the screen", () => {
  const longest = { young: 85, middle: 130, older: 140 };
  for (const { pages } of lessons) {
    expect(pages).toHaveLength(8);
    for (const page of pages) {
      for (const age of ages) expect(page.words[age].length).toBeLessThanOrEqual(longest[age]);
    }
  }
});

test("every quiz answer names a verse that exists", () => {
  for (const { questions } of lessons) {
    for (const { verse } of questions) {
      const [, name, chapter, first = "1"] = /^(\w+) (\d+)(?::(\d+))?/.exec(verse)!;
      expect(bibleVerse(codes[name!]!, `${chapter}:${first}`)).toBeTruthy();
    }
  }
});

test("a memory verse has the exact words of the Bible", () => {
  for (const { verse } of lessons) {
    const [, name, place] = /^(.+) (\d+:\d+)$/.exec(verse.reference)!;
    const code = codes[name!]!;
    // Children may learn a part of a long verse. Only its first letter and last mark may differ.
    const learned = verse.text.replaceAll("\n", " ").replace(/[.,]$/, "").slice(1);
    expect(bibleVerse(code, place!)).toContain(learned);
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

test("a page that a church adds to templates has a place in them", () => {
  const added = profiles.flatMap(({ children }) => children.pages);
  expect(added.length).toBeGreaterThan(0);
  for (const { after, layout, hint } of added) {
    expect(pageLayouts).toContain(layout);
    expect(hint).not.toBe("");
    for (const [id, part] of Object.entries(after)) {
      expect(lessonTemplates.find((template) => template.id === id)?.pages).toContain(part);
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
