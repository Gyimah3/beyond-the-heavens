import type { ProjectorChoice } from "@bth/protocol";
import { expect, test } from "vitest";
import { canChoose, displaysFor, operatorDisplay, placeOutput } from "./projector";

const laptop = {
  id: 1,
  label: "Laptop",
  width: 1440,
  height: 900,
  hasOperator: true,
  isBuiltIn: true,
};
const beamer = {
  id: 2,
  label: "Epson",
  width: 1920,
  height: 1080,
  hasOperator: false,
  isBuiltIn: false,
};
const epson: ProjectorChoice = {
  type: "display",
  id: 2,
  label: "Epson",
  width: 1920,
  height: 1080,
};
const disconnected = { mode: "hidden", reason: "disconnected" };

test("off until chosen", () => {
  expect(placeOutput([laptop, beamer], null)).toEqual({ mode: "hidden", reason: "off" });
});

test("fills the chosen display", () => {
  expect(placeOutput([laptop, beamer], epson)).toEqual({ mode: "fullscreen", displayId: 2 });
});

test("hides when the projector is unplugged", () => {
  expect(placeOutput([laptop], epson)).toEqual(disconnected);
});

test("finds the same projector under a new id", () => {
  const moved = { ...beamer, id: 7 };
  expect(placeOutput([laptop, moved], epson)).toEqual({ mode: "fullscreen", displayId: 7 });
});

test("does not guess between two identical projectors", () => {
  const twins = [laptop, { ...beamer, id: 7 }, { ...beamer, id: 8 }];
  expect(placeOutput(twins, epson)).toEqual(disconnected);
});

test("does not trust an id that now belongs to a different display", () => {
  const other = { ...beamer, label: "TV", width: 1280, height: 720 };
  expect(placeOutput([laptop, other], epson)).toEqual(disconnected);
});

test("keeps the projector when only its resolution changes", () => {
  const resized = { ...beamer, width: 1280, height: 720 };
  expect(placeOutput([laptop, resized], epson)).toEqual({ mode: "fullscreen", displayId: 2 });
});

test("never covers the operator window", () => {
  expect(placeOutput([laptop, { ...beamer, id: 7, hasOperator: true }], epson)).toEqual({
    mode: "hidden",
    reason: "blocked",
    displayId: 7,
  });
});

test("window choice works with one display", () => {
  expect(placeOutput([laptop], { type: "window" })).toEqual({ mode: "window" });
});

test("only a connected display without the operator can be chosen", () => {
  const own: ProjectorChoice = { ...epson, id: 1, label: "Laptop", width: 1440, height: 900 };
  expect(canChoose([laptop, beamer], epson)).toBe(true);
  expect(canChoose([laptop, beamer], { type: "window" })).toBe(true);
  expect(canChoose([laptop], own)).toBe(false);
  expect(canChoose([laptop], epson)).toBe(false);
});

test("operator window opens away from the projector", () => {
  expect(operatorDisplay([laptop, beamer], [epson], 2)).toBe(1);
  // A screen in the lobby may not end up under the operator either.
  const lobby = { ...beamer, id: 3, label: "TV" };
  const tv: ProjectorChoice = { ...epson, id: 3, label: "TV" };
  expect(operatorDisplay([lobby, beamer, laptop], [epson, tv, null], 3)).toBe(1);
  expect(operatorDisplay([lobby, beamer], [epson, tv], 3)).toBe(3);
});

test("operator window uses the main display when it is free or the only one", () => {
  expect(operatorDisplay([laptop, beamer], [epson], 1)).toBe(1);
  expect(operatorDisplay([laptop, beamer], [null], 2)).toBe(2);
  expect(operatorDisplay([beamer], [epson], 2)).toBe(2);
});

test("a display belongs to one screen", () => {
  const all = [laptop, beamer];
  expect(displaysFor(all, epson, [])).toEqual(all);
  expect(displaysFor(all, null, [epson])).toEqual([laptop]);
  expect(displaysFor(all, epson, [null, { type: "window" }])).toEqual(all);
});

test("a screen that is unplugged never moves to its twin", () => {
  // Churches often buy two equal televisions, one for the front and one for the lobby.
  const lobby: ProjectorChoice = { ...epson, id: 3 };
  const left = [laptop, { ...beamer, id: 3 }];
  expect(placeOutput(displaysFor(left, epson, [lobby]), epson)).toEqual(disconnected);
  expect(placeOutput(displaysFor(left, lobby, [epson]), lobby)).toMatchObject({ displayId: 3 });
  // When both are away and one returns under a new id, nobody knows which of them it is.
  const back = [laptop, { ...beamer, id: 9 }];
  expect(placeOutput(displaysFor(back, epson, [lobby]), epson)).toEqual(disconnected);
  expect(placeOutput(displaysFor(back, lobby, [epson]), lobby)).toEqual(disconnected);
});
