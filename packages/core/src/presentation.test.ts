import { expect, test } from "vitest";
import { copySlide, presentationItemId, presentationSlides, slideName } from "./presentation";
import type { Presentation, PresentationSlide } from "./presentation";
import { plainLook } from "./theme";
import { showsContent } from "./service";

const slide = (part: Partial<PresentationSlide>): PresentationSlide => ({
  id: "a",
  layout: "points",
  heading: "",
  text: "",
  ...part,
});
const sermon = (...slides: PresentationSlide[]): Presentation => ({
  id: "s",
  title: "Sermon",
  slides,
});

test("every slide keeps its place, also an empty one", () => {
  const made = presentationSlides(sermon(slide({ id: "a" }), slide({ id: "b" })), plainLook);
  expect(made.map(({ id }) => id)).toEqual(["a", "b"]);
});

test("words that a layout does not show stay in the slide, and off the screen", () => {
  const all = { heading: "Grace", text: "For all", picture: "x.webp" };
  const shown = (layout: PresentationSlide["layout"]) => {
    const [made] = presentationSlides(sermon(slide({ ...all, layout })), plainLook);
    return [made!.heading, made!.text, made!.image];
  };
  expect(shown("title")).toEqual(["Grace", "For all", undefined]);
  expect(shown("points")).toEqual(["Grace", "For all", undefined]);
  expect(shown("picture")).toEqual([undefined, "For all", "x.webp"]);
  expect(shown("side")).toEqual(["Grace", "For all", "x.webp"]);
});

test("a slide is called by its first words", () => {
  expect(slideName(slide({ heading: " Grace ", text: "x" }))).toBe("Grace");
  expect(slideName(slide({ text: "- One\n- Two" }))).toBe("One");
  expect(slideName(slide({}))).toBe("");
});

test("a copy comes right after its slide", () => {
  const two = sermon(slide({ id: "a", heading: "A" }), slide({ id: "b" }));
  const copied = copySlide(two, "a", "c");
  expect(copied.slides.map(({ id }) => id)).toEqual(["a", "c", "b"]);
  expect(copied.slides[1]!.heading).toBe("A");
});

test("a service knows when its slides are on the screen", () => {
  const content = { kind: "slides", slides: "s", title: "Sermon" } as const;
  expect(showsContent(content, presentationItemId("s"))).toBe(true);
  expect(showsContent(content, presentationItemId("t"))).toBe(false);
  expect(showsContent(content, "s")).toBe(false);
});
