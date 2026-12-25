import { expect, test } from "vitest";
import type { BoxObject, TableObject } from "@bth/core";
import {
  changeObject,
  isLeftEmpty,
  mapWords,
  nextSize,
  styleAllParagraphs,
  styleAllText,
  withWords,
  wordsIn,
} from "./commands";

const box: BoxObject = {
  id: "a",
  kind: "box",
  shape: "rectangle",
  words: [{ runs: [{ text: "Grace" }] }],
};
const table: TableObject = {
  id: "t",
  kind: "table",
  columns: [1, 1],
  rows: [[{ words: [{ runs: [{ text: "Day" }] }] }, null]],
};

test("styles all words of a box and of a table", () => {
  expect(wordsIn(styleAllText({ bold: true })(box))[0]!.runs[0]!.bold).toBe(true);
  const styled = styleAllText({ size: 40 })(table);
  expect(wordsIn(styled, [0, 0])[0]!.runs[0]!.size).toBe(40);
  expect(wordsIn(styleAllParagraphs({ align: "center" })(box))[0]!.align).toBe("center");
});

test("changes one cell and leaves the others", () => {
  const changed = withWords(table, [{ runs: [{ text: "Hour" }] }], [0, 0]);
  expect(wordsIn(changed, [0, 0])[0]!.runs[0]!.text).toBe("Hour");
  expect(wordsIn(changed, [0, 1])).toEqual([]);
});

test("things without words stay as they are", () => {
  const line = { id: "l", kind: "line", stroke: { color: "text", width: 2 } } as const;
  expect(mapWords(line, () => [])).toBe(line);
  expect(withWords(line, [])).toBe(line);
  expect(wordsIn({ ...box, words: [] })).toHaveLength(1);
});

test("a property can be given back to the design", () => {
  const filled = changeObject({ fill: { color: "accent1" } })(box);
  expect(filled).toMatchObject({ fill: { color: "accent1" } });
  expect(changeObject({ fill: undefined })(filled)).toEqual(box);
});

test("only an empty text box is thrown away, never a shape or a place on the layout", () => {
  const empty = { ...box, words: [{ runs: [{ text: " " }] }] };
  expect(isLeftEmpty(empty)).toBe(true);
  expect(isLeftEmpty(box)).toBe(false);
  expect(isLeftEmpty({ ...empty, fill: { color: "accent1" } })).toBe(false);
  expect(isLeftEmpty({ ...empty, slot: "title" })).toBe(false);
});

test("sizes go up and down in the usual steps, and never end", () => {
  expect([nextSize(28, 1), nextSize(28, -1), nextSize(30, 1)]).toEqual([32, 24, 32]);
  expect([nextSize(96, 1), nextSize(12, -1), nextSize(1, -1)]).toEqual([108, 11, 1]);
});
