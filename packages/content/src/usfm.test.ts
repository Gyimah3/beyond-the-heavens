import { expect, test } from "vitest";
import { readUsfm } from "./usfm";

const read = (body: string) =>
  readUsfm(`\\id JHN Test\n\\h John\n\\toc2 John\n\\mt1 The Title\n${body}`);

test("reads the book, its name and the verses", () => {
  expect(
    read("\\c 1\n\\p\n\\v 1 First words.\n\\v 2 Second words.\n\\c 2\n\\p\n\\v 1 Third."),
  ).toEqual({
    id: "JHN",
    name: "John",
    verses: [
      { chapter: 1, verse: 1, last: 1, text: "First words." },
      { chapter: 1, verse: 2, last: 2, text: "Second words." },
      { chapter: 2, verse: 1, last: 1, text: "Third." },
    ],
  });
});

const words = (body: string) => read(`\\c 1\n\\p\n${body}`).verses.map(({ text }) => text);

test("leaves out notes and references to other places", () => {
  expect(
    words(
      "\\v 1 One\\f + \\fr 1:1 \\ft A \\+wh note\\+wh*.\\f* word\\x - \\xo 1:1 \\xt Gen 1:1\\x*.",
    ),
  ).toEqual(["One word."]);
});

test("leaves out headings, also in the middle of a verse", () => {
  expect(
    words(
      "\\v 1 Before\n\\s1 A heading\n\\r (Mark 1:1)\n\\p after.\n\\d A title\n\\q1\n\\v 2 Next.",
    ),
  ).toEqual(["Before after.", "Next."]);
});

test("keeps marked words without their marks", () => {
  expect(
    words(
      '\\v 1 \\wj “\\+w In|strong="G1722"\\+w* the \\w Lord|strong="H1"\\w*’s\\wj* \\add day\\add*. \\qs Selah.\\qs*',
    ),
  ).toEqual(["“In the Lord’s day. Selah."]);
});

test("joins the lines of a poem and the cells of a table", () => {
  expect(
    words("\\v 1\n\\q1 One line,\n\\q2 and another;\n\\b\n\\tr \\tc1 left \\tcr2 right"),
  ).toEqual(["One line, and another; left right"]);
});

test("keeps verses that were translated together, and leaves out empty ones", () => {
  expect(read("\\c 1\n\\p\n\\v 1-3 Together.\n\\v 4\n\\v 5 ¶ Alone.").verses).toEqual([
    { chapter: 1, verse: 1, last: 3, text: "Together." },
    { chapter: 1, verse: 5, last: 5, text: "Alone." },
  ]);
});

test("stops at a mark it does not know, so that no words are lost or added in silence", () => {
  expect(() => read("\\c 1\n\\p\n\\v 1 One \\zz two")).toThrow("JHN 1:1");
});
