import { builtInDesigns, drawPage, newSlide, slideLayouts, wideSize } from "@bth/core";
import type { PresentationSlide } from "@bth/core";
import { describe, expect, test } from "vitest";
import { designSchema, pageSchema, presentationSchema, slideClipSchema } from "./slides";

let count = 0;
const nextId = () => `id${(count += 1)}`;
const sermon = (slides: PresentationSlide[]) => ({ id: "p", title: "Sermon", slides });
const box = {
  id: "b",
  kind: "box",
  shape: "rectangle",
  words: [{ runs: [{ text: "Grace" }] }],
};
const withObject = (object: object) => ({
  ...sermon([]),
  slides: [{ ...newSlide("blank", nextId), objects: [object] }],
});
const accepts = (value: unknown) => presentationSchema.safeParse(value).success;

test("every layout and design of the app is accepted, and so is every page", () => {
  const slides = slideLayouts.map((layout) => newSlide(layout, nextId));
  expect(presentationSchema.parse(sermon(slides))).toEqual(sermon(slides));
  for (const design of builtInDesigns) {
    expect(designSchema.parse(design)).toEqual(design);
    for (const slide of slides) {
      const page = drawPage(slide, design, wideSize);
      expect(pageSchema.parse(page)).toEqual(page);
    }
  }
});

describe("what is refused", () => {
  test.each([
    ["HTML beside the words", { ...box, html: "<img onerror=alert(1)>" }],
    [
      "a web address as a picture",
      { id: "a", kind: "picture", fit: "cover", picture: "https://a.b/c.png" },
    ],
    [
      "a path as a picture",
      { id: "a", kind: "picture", fit: "cover", picture: "../../secret.png" },
    ],
    ["a colour that is something else", { ...box, fill: { color: "url(https://a.b)" } }],
    ["a font with other styles in it", withFont("Arial; background: url(x)")],
    ["a place without end", { ...box, frame: { x: 1e9, y: 0, width: 1, height: 1 } }],
    ["a number that is none", { ...box, rotation: Number.NaN }],
    ["another kind of object", { id: "a", kind: "script" }],
  ])("%s", (_name, object) => {
    expect(accepts(withObject(object))).toBe(false);
  });

  function withFont(font: string) {
    return { ...box, words: [{ runs: [{ text: "Grace", font }] }] };
  }

  test("a prompt or a note on its way to the output", () => {
    const [design] = builtInDesigns;
    const slide = newSlide("title", nextId);
    const prompted = drawPage(slide, design!, wideSize, { prompt: () => "Click here" });
    expect(pageSchema.safeParse(prompted).success).toBe(false);
    const page = drawPage(slide, design!, wideSize);
    expect(pageSchema.safeParse({ ...page, notes: "Speak slowly" }).success).toBe(false);
  });
});

test("the clipboard gives back words, objects or slides, and nothing else", () => {
  const slides = [newSlide("title", nextId)];
  expect(slideClipSchema.safeParse({ slides, size: wideSize }).success).toBe(true);
  expect(slideClipSchema.safeParse({ objects: [box], slide: "s" }).success).toBe(true);
  expect(slideClipSchema.safeParse({ words: box.words }).success).toBe(true);
  expect(slideClipSchema.safeParse({ words: box.words, html: "<b>" }).success).toBe(false);
});
