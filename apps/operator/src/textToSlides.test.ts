import { expect, test } from "vitest";
import { plainLook } from "@bth/core";
import { textToSlides } from "./textToSlides";

const texts = (text: string) => textToSlides(text, plainLook).map((slide) => slide.text);

test("blank lines separate slides", () => {
  expect(texts("one\nmore\n\ntwo")).toEqual(["one\nmore", "two"]);
});

test("extra blank lines, spaces and Windows line endings make no empty slides", () => {
  expect(texts("\n\n one\r\n  \r\n\r\ntwo \n\n")).toEqual(["one", "two"]);
});

test("empty text has no slides", () => {
  expect(texts(" \n ")).toEqual([]);
});

test("each slide has its own id", () => {
  expect(new Set(textToSlides("a\n\na\n\na", plainLook).map((slide) => slide.id)).size).toBe(3);
});

test("slides wear the look", () => {
  expect(textToSlides("a", plainLook)).toEqual([{ id: "1", text: "a", look: plainLook }]);
});
