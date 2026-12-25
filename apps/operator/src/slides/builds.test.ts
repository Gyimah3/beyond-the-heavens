import { expect, test } from "vitest";
import type { PresentationSlide, SlideObject } from "@bth/core";
import { moveBuild, setEffect, setFlag } from "./builds";

const box = (id: string): SlideObject => ({
  id,
  kind: "box",
  shape: "rectangle",
  words: [{ runs: [{ text: id }] }],
});
const slide: PresentationSlide = {
  id: "s",
  layout: "blank",
  notes: "",
  objects: [box("a"), box("b"), box("c")],
};

test("objects that are chosen together appear together, after the others", () => {
  const one = setEffect(slide, ["c"], "appear");
  const both = setEffect(one, ["a", "b"], "fade");
  expect(both.builds).toEqual([
    { object: "c", effect: "appear" },
    { object: "a", effect: "fade" },
    { object: "b", effect: "fade", together: true },
  ]);
  expect(setEffect(both, ["c"], "fade").builds![0]).toEqual({ object: "c", effect: "fade" });
});

test("without any effect the slide is as before", () => {
  expect(setEffect(setEffect(slide, ["a"], "fade"), ["a"], null)).toEqual(slide);
});

test("the order can change, but not past the ends", () => {
  const both = setEffect(setEffect(slide, ["a"], "fade"), ["b"], "fade");
  const order = (one: PresentationSlide) => one.builds!.map(({ object }) => object);
  expect(order(moveBuild(both, "b", -1))).toEqual(["b", "a"]);
  expect(moveBuild(both, "a", -1)).toBe(both);
  expect(moveBuild(both, "c", 1)).toBe(both);
});

test("points one by one, and together with the one before", () => {
  const one = setFlag(setEffect(slide, ["a"], "fade"), ["a"], "byPoint", true);
  expect(one.builds![0]!.byPoint).toBe(true);
  expect(setFlag(one, ["a"], "byPoint", false).builds![0]).toEqual({ object: "a", effect: "fade" });
});
