import { expect, test } from "vitest";
import { applyCommand, initialLiveState } from "./live";
import type { Slide } from "./live";
import { inLook, stageOf, turnAt, viewOf } from "./screens";
import { builtInThemes } from "./theme";

const [first, other] = builtInThemes as [(typeof builtInThemes)[0], (typeof builtInThemes)[0]];
const slide = (id: string, more: Partial<Slide> = {}): Slide => ({
  id,
  text: id,
  look: first.look,
  ...more,
});
const screen = { id: "a", name: "Side", seconds: 10 };
const library = { themes: builtInThemes, churchTheme: first.id, presentation: null };

test("the same words can have another look, but a design stays as it was made", () => {
  const view = viewOf({ ...screen, shows: "words", theme: other.id }, library);
  expect(view).toEqual({ shows: "words", look: other.look });
  expect(inLook(slide("a"), other.look).look).toBe(other.look);
  const lesson = slide("b", { layout: "title" });
  expect(inLook(lesson, other.look)).toBe(lesson);
});

test("a theme that was deleted gives way to the one of the church", () => {
  const view = viewOf({ ...screen, shows: "words", theme: "gone" }, library);
  expect(view).toEqual({ shows: "words", look: first.look });
});

test("own slides that were deleted leave an empty screen", () => {
  const view = viewOf({ ...screen, shows: "own", slides: "gone" }, library);
  expect(view).toEqual({ shows: "own", slides: [], seconds: 10 });
});

test("the stage sees this slide and the next, without those that are passed by", () => {
  const slides = [slide("1"), slide("2", { skipped: true }), slide("3")];
  const deck = { itemId: "x", kind: "song", title: "", slides };
  let state = applyCommand(initialLiveState, { type: "goLive", deck, index: 0 });
  expect(stageOf(state)).toMatchObject({ now: { id: "1" }, next: { id: "3" } });
  state = applyCommand(applyCommand(state, { type: "black" }), { type: "next" });
  expect(stageOf(state)).toMatchObject({ now: { id: "3" }, next: null });
  expect(stageOf(initialLiveState)).toEqual({ now: null, next: null });
});

test("own slides go round", () => {
  expect([0, 9_999, 10_000, 20_000, 30_000].map((now) => turnAt(now, 10, 3))).toEqual([
    0, 0, 1, 2, 0,
  ]);
  expect(turnAt(5000, 10, 0)).toBe(0);
});
