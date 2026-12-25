import { expect, test } from "vitest";
import { lessonSteps } from "./lesson";
import type { Lesson } from "./lesson";

const each = (word: string) => ({
  young: `${word} young`,
  middle: `${word} middle`,
  older: `${word} older`,
});
const lesson: Lesson = {
  id: "water",
  title: "On the water",
  picture: "lesson:water-1",
  passage: "Matthew 14",
  remember: "Call to Jesus",
  opening: each("Afraid?"),
  pages: [{ picture: "lesson:water-1", words: each("Wind"), teacher: "Row together" }],
  today: { ...each("- School"), picture: "lesson:water-1" },
  talk: ["Why?", "How?"],
  verse: { text: "I will trust", reference: "Psalm 56:3" },
  prayer: "Dear Jesus",
  week: each("Draw"),
  church: { sda: { heading: "Grace", words: each("Mission"), teacher: "Our way" } },
  questions: [],
};
const words = {
  start: "Begin",
  remember: "Remember",
  today: "Today",
  verse: "Say it",
  prayer: "Pray",
  week: "This week",
};

test("a lesson tells the story in the words of one age", () => {
  const { deck, notes } = lessonSteps(lesson, "young", words);
  expect(deck).toMatchObject({ itemId: "lesson:water", kind: "lesson", title: "On the water" });
  expect(deck.slides.map(({ heading, text }) => heading ?? text)).toEqual([
    "On the water",
    "Afraid? young",
    "Wind young",
    "Call to Jesus",
    "Today",
    "I will trust",
    "Pray",
    "This week",
  ]);
  expect(deck.slides[2]).toMatchObject({ layout: "story", image: "lesson:water-1" });
  expect(new Set(deck.slides.map(({ id }) => id)).size).toBe(8);
  expect(notes).toHaveLength(8);
  expect(notes[2]).toBe("Row together");
});

test("a church can have a step of its own", () => {
  const headings = (church?: string) =>
    lessonSteps(lesson, "older", words, church).deck.slides.map(({ heading }) => heading);
  expect(headings("sda")).toContain("Grace");
  expect(headings("other")).toEqual(headings());
  expect(headings()).not.toContain("Grace");
});

test("what is for the teacher never reaches the screen", () => {
  const shown = JSON.stringify(lessonSteps(lesson, "middle", words).deck);
  for (const secret of ["Row together", "Why?", "How?"]) expect(shown).not.toContain(secret);
});
