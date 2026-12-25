import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import type { Paragraph } from "./model";
import {
  emptyParagraph,
  endOf,
  everything,
  indent,
  insertParagraphs,
  insertText,
  isEmpty,
  paragraphsOf,
  plainText,
  remove,
  selectedParagraphs,
  selectedRuns,
  slice,
  split,
  styleText,
  textOf,
} from "./words";
import type { Place, Selection } from "./words";

const at = (paragraph: number, offset: number): Selection => ({
  from: { paragraph, offset },
  to: { paragraph, offset },
});
const range = (p1: number, o1: number, p2: number, o2: number): Selection => ({
  from: { paragraph: p1, offset: o1 },
  to: { paragraph: p2, offset: o2 },
});
const mixed: Paragraph[] = [
  { runs: [{ text: "God " }, { text: "so", bold: true }, { text: " loved" }] },
];

describe("typing", () => {
  test("a letter takes the style of the one before it", () => {
    const { words, at: next } = insertText(mixed, at(0, 6), "o");
    expect(words[0]!.runs[1]).toEqual({ text: "soo", bold: true });
    expect(next).toEqual({ paragraph: 0, offset: 7 });
  });

  test("typing over a selection takes the style of its first letter", () => {
    const { words } = insertText(mixed, range(0, 4, 0, 6), "SO");
    expect(words[0]!.runs[1]).toEqual({ text: "SO", bold: true });
  });

  test("a style chosen before typing is used once", () => {
    const { words } = insertText(paragraphsOf("ab"), at(0, 1), "x", { italic: true });
    expect(words[0]!.runs).toEqual([{ text: "a" }, { text: "x", italic: true }, { text: "b" }]);
  });

  test("lines that are pasted become paragraphs, and keep the list", () => {
    const list: Paragraph[] = [{ list: "bullet", runs: [{ text: "One" }] }];
    const { words, at: next } = insertText(list, at(0, 3), "!\r\nTwo\nThree");
    expect(plainText(words)).toBe("One!\nTwo\nThree");
    expect(words.map((one) => one.list)).toEqual(["bullet", "bullet", "bullet"]);
    expect(next).toEqual({ paragraph: 2, offset: 5 });
  });

  test("a selection that was made backwards works too", () => {
    expect(plainText(remove(paragraphsOf("Grace"), range(0, 5, 0, 2)).words)).toBe("Gr");
  });

  test("deleting across lines joins them", () => {
    const { words, at: next } = remove(paragraphsOf("One\nTwo\nThree"), range(0, 2, 2, 3));
    expect(plainText(words)).toBe("Onee");
    expect(next).toEqual({ paragraph: 0, offset: 2 });
  });

  test("a place that is gone means the end", () => {
    expect(insertText(paragraphsOf("a"), at(9, 9), "b").at).toEqual({ paragraph: 0, offset: 2 });
  });
});

describe("Enter", () => {
  test("splits a line and keeps its style on both sides", () => {
    const { words, at: next } = split(mixed, at(0, 5), false);
    expect(words.map(textOf)).toEqual(["God s", "o loved"]);
    expect(words[1]!.runs[0]).toEqual({ text: "o", bold: true });
    expect(next).toEqual({ paragraph: 1, offset: 0 });
  });

  test("at the end, the next line goes on in the same style", () => {
    const bold: Paragraph[] = [{ list: "bullet", runs: [{ text: "a", bold: true }] }];
    expect(split(bold, at(0, 1), true).words[1]).toEqual({
      list: "bullet",
      runs: [{ text: "", bold: true }],
    });
  });

  test("in an empty point it goes one level out, then ends the list", () => {
    const deep: Paragraph[] = [{ level: 1, runs: [{ text: "" }] }];
    const once = split(deep, at(0, 0), true).words;
    expect(once).toEqual([{ level: 0, runs: [{ text: "" }] }]);
    expect(split(once, at(0, 0), true).words[0]!.list).toBe("none");
  });
});

describe("style", () => {
  test("only the selected letters change, and equal neighbours join", () => {
    const styled = styleText(mixed, range(0, 0, 0, 4), { bold: true });
    expect(styled[0]!.runs).toEqual([{ text: "God so", bold: true }, { text: " loved" }]);
    const plain = styleText(styled, everything(styled), { bold: undefined });
    expect(plain[0]!.runs).toEqual([{ text: "God so loved" }]);
  });

  test("an empty line remembers the style for what comes", () => {
    const styled = styleText([emptyParagraph()], at(0, 0), { size: 40 });
    expect(insertText(styled, at(0, 0), "x").words[0]!.runs).toEqual([{ text: "x", size: 40 }]);
  });

  test("tells what is selected", () => {
    expect(selectedRuns(mixed, at(0, 5))).toEqual([{ text: "so", bold: true }]);
    expect(selectedRuns(mixed, range(0, 5, 0, 7))).toHaveLength(2);
    expect(selectedRuns([emptyParagraph(), emptyParagraph()], range(0, 0, 1, 0))).toHaveLength(2);
    expect(selectedParagraphs(paragraphsOf("a\nb\nc"), range(1, 0, 2, 0))).toHaveLength(2);
  });

  test("levels stay between the first and the deepest", () => {
    let words = paragraphsOf("a");
    for (let times = 0; times < 9; times += 1) words = indent(words, at(0, 0), 1);
    expect(words[0]!.level).toBe(4);
    for (let times = 0; times < 9; times += 1) words = indent(words, at(0, 0), -1);
    expect(words[0]!.level).toBeUndefined();
  });
});

test("copied words keep their style, and an empty line takes the list of what is pasted", () => {
  const list: Paragraph[] = [{ list: "number", runs: [{ text: "a", bold: true }] }];
  const copied = slice(list, everything(list));
  expect(insertParagraphs([emptyParagraph()], at(0, 0), copied).words).toEqual(list);
  expect(insertParagraphs(mixed, at(0, 0), []).words).toEqual(mixed);
});

test("knows when there is nothing to read", () => {
  expect(isEmpty([emptyParagraph(), { runs: [{ text: "  " }] }])).toBe(true);
  expect(isEmpty(mixed)).toBe(false);
});

test("any order of edits gives the same text as a plain editor, and never an empty paragraph", () => {
  const edit = fc.record({
    how: fc.constantFrom("type", "delete", "enter", "bold"),
    text: fc.constantFrom("a", "bc", "x\ny", ""),
    places: fc.tuple(fc.nat(30), fc.nat(30)),
  });
  fc.assert(
    fc.property(fc.array(edit, { maxLength: 15 }), (edits) => {
      let words = paragraphsOf("Love\nnever fails");
      let plain = plainText(words);
      const place = (position: number) => {
        const lines = plain.slice(0, position).split("\n");
        return { paragraph: lines.length - 1, offset: lines.at(-1)!.length };
      };
      for (const { how, text, places } of edits) {
        const carets: [Place, Place][] = [];
        const [a, b] = places.map((one) => Math.min(one, plain.length)) as [number, number];
        const [start, end] = [Math.min(a, b), Math.max(a, b)];
        const selection = { from: place(a), to: place(b) };
        if (how === "bold") {
          words = styleText(words, selection, { bold: true });
        } else {
          const made =
            how === "type"
              ? insertText(words, selection, text)
              : how === "enter"
                ? split(words, selection, false)
                : remove(words, selection);
          const added = { type: text, enter: "\n", delete: "" }[how]!;
          words = made.words;
          plain = plain.slice(0, start) + added + plain.slice(end);
          carets.push([place(start + added.length), made.at]);
        }
        for (const [wanted, caret] of carets) expect(caret).toEqual(wanted);
        expect(plainText(words)).toBe(plain);
        for (const { runs } of words) expect(runs.length).toBeGreaterThan(0);
      }
      expect(endOf(words).paragraph).toBe(words.length - 1);
    }),
  );
});
