import { expect, test } from "vitest";
import { commandForKey } from "./shortcuts";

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

test("Cmd+C still copies", () => {
  expect(commandForKey("c", { ...nowhere, hasModifier: true })).toBeNull();
});
