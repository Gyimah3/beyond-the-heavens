import { describe, expect, test } from "vitest";
import { builtInThemes } from "../theme";
import { designOf } from "./designs";
import {
  addObjects,
  changeLayout,
  changeSlides,
  copySlide,
  group,
  insertSlides,
  isBlankObject,
  isUnused,
  moveSlides,
  newSlide,
  place,
  placesOf,
  removeObjects,
  reorder,
  resizePresentation,
  ungroup,
  withGroups,
} from "./edit";
import type { BoxObject, Presentation, PresentationSlide, SlideLayout } from "./model";
import { classicSize, slideLayouts, wideSize } from "./model";
import { slideLines } from "./page";
import { box, counter, inSlot, slideWith } from "./testing";
import { plainText } from "./words";

const design = designOf(builtInThemes[0]!);
const ids = ({ objects }: PresentationSlide) => objects.map(({ id }) => id).join("");
const to = (slide: PresentationSlide, layout: SlideLayout) =>
  changeLayout(slide, layout, design, wideSize, counter());

describe("layouts", () => {
  test("a new slide has an empty place for everything on its layout", () => {
    const slide = newSlide("side", counter());
    expect(slide.objects.map(({ slot }) => slot)).toEqual(["picture", "title", "body"]);
    expect(slide.objects.every(isBlankObject)).toBe(true);
    expect(new Set(slide.objects.map(({ id }) => id)).size).toBe(3);
  });

  test("words go to the same place on another layout, or to the next free one", () => {
    const slide = slideWith([inSlot("a", "title", "T"), inSlot("b", "body", "B")]);
    const two = to(slide, "two");
    expect(two.objects.map(({ id, slot }) => [id, slot])).toEqual([
      ["a", "title"],
      ["b", "left"],
      ["n1", "right"],
    ]);
    expect(slideLines(to(two, "content"))).toEqual(["T", "B"]);
  });

  test("what finds no place stays, and looks the same", () => {
    const slide = slideWith([inSlot("a", "title", "T"), inSlot("b", "body", "B")]);
    const [title, body] = to(slide, "heading").objects as BoxObject[];
    expect(title!.slot).toBe("title");
    expect(body!.slot).toBeUndefined();
    expect(body!.frame).toEqual({ x: 60, y: 136, width: 840, height: 364 });
    expect(body!.words[0]).toMatchObject({ list: "bullet", align: "left", runs: [{ size: 34 }] });
  });

  test("nothing that is filled is ever lost, whatever the layouts", () => {
    const start = slideWith([
      inSlot("a", "title", "T"),
      inSlot("b", "left", "L"),
      inSlot("c", "right", "R"),
      { id: "d", kind: "picture", slot: "picture", fit: "cover", picture: "starter:sunrise" },
      box("e", "E"),
    ]);
    for (const first of slideLayouts) {
      for (const second of slideLayouts) {
        const slide = to(to(start, first), second);
        expect(slideLines(slide).toSorted()).toEqual(["E", "L", "R", "T"]);
        expect(
          slide.objects.filter(({ kind }) => kind === "picture").some((one) => !isBlankObject(one)),
        ).toBe(true);
      }
    }
  });

  test("a place that someone moved goes back to where the layout wants it", () => {
    const own = { ...inSlot("a", "title", "T"), frame: { x: 1, y: 2, width: 3, height: 4 } };
    expect(to(slideWith([own]), "content").objects[0]!.frame).toBeUndefined();
  });
});

describe("slides", () => {
  const presentation = (...names: string[]): Presentation => ({
    id: "p",
    title: "",
    slides: names.map((id) => slideWith([box("x", id)], { id })),
  });
  const order = ({ slides }: Presentation) => slides.map(({ id }) => id).join("");

  test("several move together, forwards and backwards", () => {
    const all = presentation("a", "b", "c", "d");
    expect(order(moveSlides(all, ["a", "c"], 4))).toBe("bdac");
    expect(order(moveSlides(all, ["b", "d"], 0))).toBe("bdac");
    expect(order(moveSlides(all, ["b"], 2))).toBe("abcd");
  });

  test("new ones come after the chosen one, or first", () => {
    const added = insertSlides(presentation("a", "b"), presentation("x").slides, "a");
    expect(order(added)).toBe("axb");
    expect(order(insertSlides(presentation("a"), presentation("x").slides, null))).toBe("xa");
  });

  test("a copy shares no id, and keeps its steps", () => {
    const slide = slideWith([box("a", "A")], {
      builds: [
        { object: "a", effect: "fade" },
        { object: "gone", effect: "fade" },
      ],
    });
    const copy = copySlide(slide, counter());
    expect(copy.id).not.toBe(slide.id);
    expect(copy.objects[0]!.id).not.toBe("a");
    expect(copy.builds).toEqual([{ object: copy.objects[0]!.id, effect: "fade" }]);
  });

  test("only the chosen slides change", () => {
    const changed = changeSlides(presentation("a", "b"), ["b"], (one) => ({
      ...one,
      hidden: true,
    }));
    expect(changed.slides.map(({ hidden }) => hidden)).toEqual([undefined, true]);
  });

  test("another size of slide keeps proportions and centres everything", () => {
    const { slides, size } = resizePresentation(
      { ...presentation(), slides: [slideWith([box("a"), inSlot("b", "title")])] },
      classicSize,
    );
    expect(size).toEqual(classicSize);
    expect(slides[0]!.objects[0]!.frame).toEqual({ x: 0, y: 67.5, width: 75, height: 37.5 });
    expect(slides[0]!.objects[1]!.frame).toBeUndefined();
  });
});

describe("objects", () => {
  const abcd = slideWith([box("a"), box("b"), box("c"), box("d")]);

  test("deleting a filled place empties it, and deleting it again takes it away", () => {
    const slide = slideWith([{ ...inSlot("a", "title", "T"), prompt: "Sermon title" }], {
      builds: [{ object: "a", effect: "fade" }],
    });
    const once = removeObjects(slide, ["a"]);
    expect(once.objects[0]).toMatchObject({ slot: "title", prompt: "Sermon title" });
    expect(isBlankObject(once.objects[0]!)).toBe(true);
    const twice = removeObjects(once, ["a"]);
    expect(twice.objects).toEqual([]);
    expect(twice.builds).toBeUndefined();
  });

  test("order", () => {
    expect(ids(reorder(abcd, ["b"], "front"))).toBe("acdb");
    expect(ids(reorder(abcd, ["b", "c"], "back"))).toBe("bcad");
    expect(ids(reorder(abcd, ["b"], "forward"))).toBe("acbd");
    expect(ids(reorder(abcd, ["c"], "backward"))).toBe("acbd");
    expect(ids(reorder(abcd, ["d"], "forward"))).toBe("abcd");
    expect(ids(reorder(abcd, ["a"], "backward"))).toBe("abcd");
    expect(reorder(abcd, [], "front")).toBe(abcd);
  });

  test("a group stays together, is copied as a new group, and can be taken apart", () => {
    const grouped = group(abcd, ["a", "c"], "g");
    expect(ids(grouped)).toBe("bacd");
    expect(withGroups(grouped, ["a"])).toEqual(["a", "c"]);
    const chosen = grouped.objects.filter((one) => one.group === "g");
    const { slide, ids: added } = addObjects(grouped, chosen, counter(), { x: 12, y: 12 });
    expect(slide.objects).toHaveLength(6);
    expect(withGroups(slide, [added[0]!])).toEqual(added);
    expect(slide.objects.at(-1)!.frame).toMatchObject({ x: 12, y: 12 });
    expect(withGroups(ungroup(grouped, ["a"]), ["a"])).toEqual(["a"]);
  });

  test("moving a place of the layout gives it a frame of its own", () => {
    const slide = slideWith([inSlot("a", "title", "T"), { ...box("h"), hidden: true }]);
    const places = placesOf(slide, design, wideSize);
    expect([...places.keys()]).toEqual(["a"]);
    const { frame } = places.get("a")!;
    const turned = place(slide.objects[0]!, { frame, rotation: 15 });
    expect(turned).toMatchObject({ frame, rotation: 15 });
    expect(place(turned, { frame, rotation: 0 }).rotation).toBeUndefined();
  });
});

test("the words of a box are the words that were typed", () => {
  expect(plainText(box("a", "One\nTwo").words)).toBe("One\nTwo");
});

test("slides are unused until something is in them", () => {
  const next = counter();
  const empty = { id: "a", title: " ", slides: [newSlide("title", next), newSlide("two", next)] };
  expect(isUnused(empty)).toBe(true);
  const [first, ...rest] = empty.slides;
  const changed = (part: Partial<PresentationSlide>) =>
    isUnused({ ...empty, slides: [{ ...first!, ...part }, ...rest] });
  expect(isUnused({ ...empty, title: "Camp" })).toBe(false);
  expect(changed({ notes: "Greet" })).toBe(false);
  expect(changed({ background: { color: "back" } })).toBe(false);
  expect(changed({ objects: [box("b")] })).toBe(false);
  const asked = first!.objects.map((object) => ({ ...object, prompt: "The date" }));
  expect(changed({ objects: asked })).toBe(false);
});
