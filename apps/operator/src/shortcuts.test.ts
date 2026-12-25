import { expect, test } from "vitest";
import { commandForKey, createBounceFilter } from "./shortcuts";

const nowhere = { isTextField: false, hasModifier: false };

test.each([
  ["ArrowRight", "next"],
  ["ArrowDown", "next"],
  [" ", "next"],
  ["PageDown", "next"],
  ["ArrowLeft", "previous"],
  ["ArrowUp", "previous"],
  ["PageUp", "previous"],
  ["b", "black"],
  ["B", "black"],
  ["c", "clear"],
  ["l", "logo"],
])("%s means %s", (key, command) => {
  expect(commandForKey(key, nowhere)).toBe(command);
});

test("other keys do nothing", () => {
  expect(commandForKey("x", nowhere)).toBeNull();
  expect(commandForKey("constructor", nowhere)).toBeNull();
});

test("typing never changes the projector", () => {
  expect(commandForKey("b", { ...nowhere, isTextField: true })).toBeNull();
});

test("in a box of one line, a clicker still works, and arrows do while the box is empty", () => {
  const typed = { hasModifier: false, isTextField: true, line: "words" };
  expect(commandForKey("PageDown", typed)).toBe("next");
  for (const key of ["ArrowRight", "ArrowDown", " ", "b"]) {
    expect(commandForKey(key, typed)).toBeNull();
  }
  const empty = { ...typed, line: "" };
  expect(commandForKey("ArrowRight", empty)).toBe("next");
  expect(commandForKey("ArrowLeft", empty)).toBe("previous");
  expect(commandForKey(" ", empty)).toBe("next");
  for (const key of ["b", "c", "l"]) expect(commandForKey(key, empty)).toBeNull();
});

test("Cmd+C still copies", () => {
  expect(commandForKey("c", { ...nowhere, hasModifier: true })).toBeNull();
});

test("one click sent many times counts once", () => {
  const isBounce = createBounceFilter();
  expect(isBounce("PageDown", 1000)).toBe(false);
  for (let time = 1010; time < 1400; time += 30) expect(isBounce("PageDown", time)).toBe(true);
  expect(isBounce("PageDown", 1600)).toBe(false);
  expect(isBounce("PageUp", 1610)).toBe(false);
});
