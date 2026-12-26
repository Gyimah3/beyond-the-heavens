import { expect, test } from "vitest";
import { builtInThemes, emptyPage, plainLook } from "@bth/core";
import {
  defaultSongSettings,
  liveCommandSchema,
  newSoundSchema,
  ownLessonSchema,
  projectorChoiceSchema,
  slideFileSchema,
  songSchema,
  journeysSchema,
  songSettingsSchema,
  themeSchema,
} from "./index";

function goLive(slide: { text: string; background: string }, count = 1) {
  const slides = Array.from({ length: count }, (_, i) => ({
    id: `${i}`,
    text: slide.text,
    look: { ...plainLook, background: slide.background },
  }));
  return { type: "goLive", index: 0, deck: { itemId: "a", kind: "text", title: "", slides } };
}
const accepts = (value: unknown) => liveCommandSchema.safeParse(value).success;

test.each(["next", "previous", "black", "clear", "logo"])("accepts %s", (type) => {
  expect(accepts({ type })).toBe(true);
});

test("accepts a normal goLive", () => {
  expect(accepts(goLive({ text: "Amazing grace", background: "#1a2B3c" }))).toBe(true);
});

test("rejects an unknown command", () => {
  expect(accepts({ type: "format" })).toBe(false);
});

test("rejects a background that is not a hex colour", () => {
  expect(accepts(goLive({ text: "", background: "url(http://x)" }))).toBe(false);
});

test("limits slide text to 20,000 characters", () => {
  expect(accepts(goLive({ text: "x".repeat(20_000), background: "#000000" }))).toBe(true);
  expect(accepts(goLive({ text: "x".repeat(20_001), background: "#000000" }))).toBe(false);
});

test("limits a deck to 500 slides", () => {
  expect(accepts(goLive({ text: "", background: "#000000" }, 500))).toBe(true);
  expect(accepts(goLive({ text: "", background: "#000000" }, 501))).toBe(false);
});

test("accepts a window or a display as the projector, and nothing else", () => {
  const display = { type: "display", id: 2, label: "Epson", width: 1920, height: 1080 };
  expect(projectorChoiceSchema.safeParse({ type: "window" }).success).toBe(true);
  expect(projectorChoiceSchema.safeParse(display).success).toBe(true);
  expect(projectorChoiceSchema.safeParse({ ...display, id: "2" }).success).toBe(false);
  expect(projectorChoiceSchema.safeParse({ type: "tv" }).success).toBe(false);
});

test("a song needs a title and words, and known section names", () => {
  const song = {
    id: "",
    title: "River",
    author: "",
    copyright: "",
    ccli: "",
    language: "",
    sections: [{ name: "v1", text: "words" }],
    order: ["v1"],
    numbers: [{ hymnal: "Blue Book", number: "48" }],
  };
  const valid = (part: object) => songSchema.safeParse({ ...song, ...part }).success;
  expect(valid({})).toBe(true);
  expect(valid({ title: " " })).toBe(false);
  expect(valid({ sections: [] })).toBe(false);
  expect(valid({ sections: [{ name: "x9", text: "words" }] })).toBe(false);
  expect(valid({ order: ["<b>"] })).toBe(false);
});

test("song settings from before there was a logo or a welcome still work", () => {
  const { logo: _logo, churchName: _name, welcomed: _welcomed, ...older } = defaultSongSettings;
  expect(songSettingsSchema.parse(older)).toEqual(defaultSongSettings);
  expect(songSettingsSchema.safeParse({ ...older, lines: 0 }).success).toBe(false);
  const churchName = "a".repeat(201);
  expect(songSettingsSchema.safeParse({ ...older, churchName }).success).toBe(false);
});

test("a look can hold nothing that reaches outside the app", () => {
  const valid = (part: object) =>
    themeSchema.safeParse({ id: "a", name: "A", look: { ...plainLook, ...part } }).success;
  for (const theme of builtInThemes) expect(themeSchema.safeParse(theme).success).toBe(true);
  expect(valid({ font: "Gill Sans MT", picture: `${"a".repeat(64)}.webp` })).toBe(true);
  expect(valid({ font: 'x"; background: url(http://x)' })).toBe(false);
  expect(valid({ picture: "../../secret" })).toBe(false);
  expect(valid({ picture: "https://example.com/a.webp" })).toBe(false);
  expect(valid({ color: "red" })).toBe(false);
  expect(valid({ dim: 100 })).toBe(false);
});

test("a slide file has a name and bytes, and nothing that says where it goes", () => {
  const file = { name: "Sermon", bytes: new Uint8Array([80, 75]) };
  const accepted = (value: unknown) => slideFileSchema.safeParse(value).success;
  expect(accepted(file)).toBe(true);
  expect(accepted({ ...file, path: "/etc/hosts" })).toBe(false);
  expect(accepted({ ...file, bytes: "PK" })).toBe(false);
  expect(accepted({ ...file, bytes: new Uint8Array() })).toBe(false);
});

const hash = "a".repeat(64);

test("a slide plays only a video or sound of this app", () => {
  const withPart = (part: object) => {
    const command = goLive({ text: "", background: "#000000" });
    Object.assign(command.deck.slides[0]!, part);
    return accepts(command);
  };
  expect(withPart({ video: `${hash}.mp4`, sound: `${hash}.mp3` })).toBe(true);
  expect(withPart({ video: "https://example.com/a.mp4" })).toBe(false);
  expect(withPart({ video: `${hash}.webp` })).toBe(false);
  expect(withPart({ sound: "../../secret.mp3" })).toBe(false);
  expect(accepts({ type: "play", now: 1 })).toBe(true);
  expect(accepts({ type: "play" })).toBe(false);
  expect(accepts({ type: "pause", now: Infinity })).toBe(false);
  expect(accepts({ type: "stop" })).toBe(true);
});

test("an own lesson may be unfinished, but holds nothing that reaches outside the app", () => {
  const page = emptyPage("p", "story");
  const question = { id: "q", ages: [], ask: "", why: "", verse: "" };
  const spot = { x: 0, y: 0, zoom: 2 };
  const valid = (pagePart: object = {}, questions: object[] = [], lesson: object = {}) =>
    ownLessonSchema.safeParse({
      id: "a",
      title: "",
      pages: [{ ...page, ...pagePart }],
      questions: questions.map((one) => ({ ...question, ...one })),
      ...lesson,
    }).success;
  expect(valid()).toBe(true);
  expect(valid({ text: { young: "a", middle: "b", older: "c" }, picture: `${hash}.gif` })).toBe(
    true,
  );
  expect(valid({ sound: { id: `${hash}.ogg`, name: "Rain" } })).toBe(true);
  expect(
    valid({}, [
      { kind: "choice", options: ["", ""] },
      { kind: "truth", isTrue: true },
      { kind: "clues", options: [], clues: [""] },
      { kind: "picture", options: [], picture: "", spot },
      { kind: "order", events: ["", ""] },
    ]),
  ).toBe(true);

  expect(valid({ text: { young: "a" } })).toBe(false);
  expect(valid({ layout: "html" })).toBe(false);
  expect(valid({ picture: "../secret.webp" })).toBe(false);
  expect(valid({ picture: "https://example.com/a.webp" })).toBe(false);
  expect(valid({ sound: { id: "C:\\a.mp3", name: "" } })).toBe(false);
  expect(valid({}, [{ kind: "picture", options: [], picture: "/etc/passwd", spot }])).toBe(false);
  expect(valid({}, [{ kind: "choice", options: ["a", "b", "c", "d", "e"] }])).toBe(false);
  expect(valid({}, [], { id: "" })).toBe(false);
  expect(valid({ text: "x".repeat(5001) })).toBe(false);
  expect(newSoundSchema.safeParse({ path: "" }).success).toBe(false);
});

test("a journey holds stars and an animal, and no name of a child", () => {
  const accepted = (value: unknown) => journeysSchema.safeParse(value).success;
  const journey = { stops: { noah: 3 }, again: ["noah-1"] };
  expect(accepted({ "young:lamb": journey })).toBe(true);
  expect(accepted({ "young:Samuel": journey })).toBe(false);
  expect(accepted({ "young:lamb": { ...journey, name: "Samuel" } })).toBe(false);
  expect(accepted({ "young:lamb": { ...journey, stops: { noah: 4 } } })).toBe(false);
});
