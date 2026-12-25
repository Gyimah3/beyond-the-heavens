import * as fc from "fast-check";
import { expect, test } from "vitest";
import { ages, lessonSteps } from "./lesson";
import type { Lesson } from "./lesson";
import {
  copyOwnLesson,
  hideWords,
  isSameDeck,
  lessonTemplates,
  newOwnLesson,
  ownLessonOf,
  ownLessonSteps,
  pageLayouts,
  picturesOf,
} from "./ownLesson";
import type { LessonGuides, OwnLesson, OwnPage } from "./ownLesson";

const guide = (part: string, given = "") => ({
  name: `name of ${part}`,
  hint: `SECRET hint for ${part}`,
  given,
});
const guides: LessonGuides = {
  front: guide("front"),
  opening: guide("opening"),
  story: guide("story"),
  remember: guide("remember", "Remember"),
  today: guide("today", "Live it today"),
  verse: guide("verse"),
  learn: guide("learn"),
  meaning: guide("meaning", "What it means"),
  situation: guide("situation"),
  bible: guide("bible"),
  can: guide("can", "What we can do"),
  prayer: guide("prayer", "Let us pray"),
  week: guide("week", "This week"),
};
const counter = () => {
  let last = 0;
  return () => `id-${(last += 1)}`;
};

const page = (part: Partial<OwnPage>): OwnPage => ({
  id: "p",
  layout: "story",
  heading: "",
  text: "",
  teacher: "",
  reference: "",
  learn: false,
  ...part,
});
const lesson = (...pages: Partial<OwnPage>[]): OwnLesson => ({
  id: "mine",
  title: "Honest Abena",
  pages: pages.map((part, index) => page({ id: `p${index}`, ...part })),
  questions: [],
});
const slidesOf = (...pages: Partial<OwnPage>[]) =>
  ownLessonSteps(lesson(...pages), "middle").deck.slides;

test("a template that nobody filled shows nothing, and never its hints", () => {
  for (const template of lessonTemplates) {
    const made = newOwnLesson({ template, guides, church: [], nextId: counter() });
    expect(made.pages).toHaveLength(template.pages.length);
    for (const age of ages) expect(ownLessonSteps(made, age).deck.slides).toEqual([]);
  }
});

test("only what the teacher filled is told, and hints and notes stay with the teacher", () => {
  const template = lessonTemplates.find(({ id }) => id === "story")!;
  const made = newOwnLesson({ template, guides, church: [], nextId: counter() });
  const filled = {
    ...made,
    title: "Ruth stays",
    pages: made.pages.map((one) => {
      return one.guide?.name === "name of today"
        ? { ...one, text: "- Stay with a friend", teacher: "SECRET note" }
        : one;
    }),
  };
  const { deck, notes } = ownLessonSteps(filled, "middle");
  expect(deck).toMatchObject({ itemId: `lesson:${made.id}`, kind: "lesson", title: "Ruth stays" });
  expect(deck.slides.map(({ heading, text }) => [heading, text])).toEqual([
    ["Ruth stays", ""],
    ["Live it today", "- Stay with a friend"],
  ]);
  expect(notes).toEqual(["", "SECRET note"]);
  expect(JSON.stringify(deck)).not.toContain("SECRET");
});

test("whatever a teacher types, hints and notes never reach the class", () => {
  const words = fc.oneof(
    fc.string(),
    fc.record({ young: fc.string(), middle: fc.string(), older: fc.string() }),
  );
  const anyPage = fc.record({
    id: fc.uuid(),
    layout: fc.constantFrom(...pageLayouts),
    heading: words,
    text: words,
    teacher: fc.constant("SECRET note"),
    reference: fc.string(),
    learn: fc.boolean(),
    guide: fc.constant(guide("any", "Given")),
  });
  fc.assert(
    fc.property(fc.array(anyPage), fc.constantFrom(...ages), (pages, age) => {
      const { deck, notes } = ownLessonSteps({ ...lesson(), pages }, age);
      expect(JSON.stringify(deck)).not.toContain("SECRET");
      expect(notes).toHaveLength(deck.slides.length);
      expect(new Set(deck.slides.map(({ id }) => id)).size).toBe(deck.slides.length);
    }),
  );
});

test("a church adds its own page to a template, after the part it names", () => {
  const template = lessonTemplates.find(({ id }) => id === "topic")!;
  const extra = {
    after: { topic: "can" as const },
    layout: "points" as const,
    ...guide("pillars", "Grace, character, mission"),
  };
  const names = newOwnLesson({ template, guides, church: [extra], nextId: counter() }).pages.map(
    (one) => one.guide?.name,
  );
  expect(names[names.indexOf("name of can") + 1]).toBe("name of pillars");
  const other = lessonTemplates.find(({ id }) => id === "verse")!;
  const without = newOwnLesson({ template: other, guides, church: [extra], nextId: counter() });
  expect(without.pages.map((one) => one.guide?.name)).not.toContain("name of pillars");
});

test("words are the same for all ages, or each age has its own", () => {
  const { pages, ...rest } = lesson({ text: { young: "Hi", middle: "", older: "Hello" } });
  const textFor = (age: "young" | "middle" | "older") =>
    ownLessonSteps({ ...rest, pages }, age).deck.slides.map(({ heading, text }) => heading || text);
  expect(textFor("young")).toEqual(["Hi"]);
  expect(textFor("middle")).toEqual([]);
  expect(textFor("older")).toEqual(["Hello"]);
});

test("the front page has the name of the lesson, or its own words", () => {
  expect(slidesOf({ layout: "cover", picture: "lesson:water-1" })[0]).toMatchObject({
    layout: "cover",
    heading: "Honest Abena",
    image: "lesson:water-1",
  });
  expect(slidesOf({ layout: "cover", heading: "Welcome" })[0]).toMatchObject({
    layout: "title",
    heading: "Welcome",
  });
  expect(
    ownLessonSteps({ ...lesson({ layout: "cover" }), title: " " }, "young").deck.slides,
  ).toEqual([]);
});

test("a page without its picture still fills the screen with its words", () => {
  expect(slidesOf({ layout: "story", text: "Wind!" })[0]).toMatchObject({
    layout: "title",
    heading: "Wind!",
    text: "",
  });
  expect(slidesOf({ layout: "side", heading: "Now", text: "- One" })[0]).toMatchObject({
    layout: "points",
    heading: "Now",
    text: "- One",
  });
  // The words of a page with only a picture are kept, but not shown.
  expect(slidesOf({ layout: "picture", text: "hidden" })).toEqual([]);
  expect(slidesOf({ layout: "title", picture: "lesson:water-1" })).toEqual([]);
});

test("a video waits for the teacher, and is never a picture that moves by itself", () => {
  const video = `${"a".repeat(64)}.mp4`;
  const [slide] = slidesOf({ picture: video, text: "Look" });
  expect(slide).toMatchObject({ layout: "story", video, text: "Look" });
  expect(slide).not.toHaveProperty("image");
  const gif = `${"a".repeat(64)}.gif`;
  expect(slidesOf({ picture: gif })[0]).toMatchObject({ image: gif });
});

test("a sound belongs to a page, but not to one with a video", () => {
  const sound = { id: `${"b".repeat(64)}.mp3`, name: "Rain" };
  expect(slidesOf({ layout: "title", sound })[0]).toMatchObject({ sound: sound.id });
  const picture = `${"a".repeat(64)}.webm`;
  expect(slidesOf({ picture, sound })[0]).not.toHaveProperty("sound");
});

test("a verse is learned with more words hidden each time", () => {
  const verse = { layout: "verse" as const, text: "Jesus wept, today!", reference: "John 11:35" };
  expect(slidesOf(verse).map(({ text }) => text)).toEqual(["Jesus wept, today!"]);
  expect(slidesOf({ ...verse, learn: true })).toMatchObject([
    { text: "Jesus wept, today!", reference: "John 11:35" },
    { text: "Jesus ____, today!", reference: "John 11:35" },
    { text: "Jesus ____, _____!", reference: "John 11:35" },
    { text: "J____ w___, t____!", reference: "John 11:35" },
  ]);
  // Nothing to learn when one word is all there is to hide.
  expect(slidesOf({ ...verse, text: "", learn: true })).toEqual([]);
});

test("hiding words keeps marks, lines and letters with accents, and only ever hides more", () => {
  expect(hideWords("God’s love,\nɔdɔ na", 3)).toBe("G____ l___,\nɔ__ n_");
  expect(hideWords("I am", 3)).toBe("I a_");
  fc.assert(
    fc.property(fc.array(fc.stringMatching(/^[a-z]{2,8}$/), { minLength: 1 }), (words) => {
      const steps = ([0, 1, 2] as const).map((step) => hideWords(words.join(" "), step).split(" "));
      for (const [index, word] of words.entries()) {
        const shown = steps.map((step) => step[index] === word);
        expect(shown).toEqual(shown.toSorted((a, b) => Number(b) - Number(a)));
      }
    }),
  );
});

const each = (word: string) => ({ young: `${word} y`, middle: `${word} m`, older: `${word} o` });
const builtIn: Lesson = {
  id: "water",
  title: "On the water",
  picture: "lesson:water-1",
  passage: "Matthew 14",
  remember: "Call to Jesus",
  opening: each("Afraid?"),
  pages: [{ picture: "lesson:water-2", words: each("Wind"), teacher: "Row together" }],
  today: { ...each("- School"), picture: "lesson:water-3" },
  talk: ["Why?", "How?"],
  verse: { text: "I will trust", reference: "Psalm 56:3" },
  prayer: "Dear Jesus",
  week: each("Draw"),
  church: { sda: { heading: "Grace", words: each("Mission"), teacher: "Our way" } },
  questions: [
    {
      id: "q",
      kind: "picture",
      ages: ["young"],
      ask: "What?",
      why: "",
      verse: "",
      options: ["A", "B"],
      picture: "lesson:water-4",
      spot: { x: 1, y: 1, zoom: 2 },
    },
  ],
};
const words = {
  start: "Begin",
  remember: "Remember",
  today: "Today",
  verse: "Say it",
  prayer: "Pray",
  week: "This week",
};

test("a copy of a lesson that comes with the app looks the same, and is separate", () => {
  for (const church of [undefined, "sda"]) {
    const copy = ownLessonOf(builtIn, { title: "Mine", words, church, nextId: counter() });
    for (const age of ages) {
      const original = lessonSteps(builtIn, age, words, church);
      const copied = ownLessonSteps({ ...copy, title: builtIn.title }, age);
      const plain = ({ slides }: typeof original.deck) =>
        slides.map((slide) => ({ ...slide, id: "" }));
      expect(plain(copied.deck)).toEqual(plain(original.deck));
      expect(copied.notes).toEqual(original.notes);
    }
    expect(copy.title).toBe("Mine");
    expect(copy.id).not.toBe(builtIn.id);
    expect(copy.questions).toEqual(builtIn.questions);
  }
});

test("a copy of an own lesson has a new id and its own pages", () => {
  const first = lesson({ text: "a" });
  const copy = copyOwnLesson(first, "Copy", counter());
  expect(copy).toMatchObject({ id: "id-1", title: "Copy", pages: [{ text: "a" }] });
  copy.pages[0]!.text = "b";
  expect(first.pages[0]!.text).toBe("a");
});

test("lists every picture of a lesson once", () => {
  const copy = ownLessonOf(builtIn, { title: "", words, church: undefined, nextId: counter() });
  const all = ["lesson:water-1", "lesson:water-2", "lesson:water-3", "lesson:water-4"];
  expect(picturesOf(copy)).toEqual(all);
});

test("a deck is the same only while nothing in it was changed", () => {
  const deck = (text: string, id = "p0") => ownLessonSteps(lesson({ id, text }), "young").deck;
  expect(isSameDeck(deck("a"), structuredClone(deck("a")))).toBe(true);
  // What comes back from the main process may have its parts in another order.
  const turned = {
    ...deck("a"),
    slides: deck("a").slides.map(
      (slide) => Object.fromEntries(Object.entries(slide).toReversed()) as unknown as typeof slide,
    ),
  };
  expect(isSameDeck(turned, deck("a"))).toBe(true);
  expect(isSameDeck(deck("a"), deck("b"))).toBe(false);
  expect(isSameDeck(deck("a"), deck("a", "p1"))).toBe(false);
  expect(isSameDeck(null, deck("a"))).toBe(false);
  const longer = ownLessonSteps(lesson({ text: "a" }, { text: "b" }), "young").deck;
  expect(isSameDeck(deck("a"), longer)).toBe(false);
});
