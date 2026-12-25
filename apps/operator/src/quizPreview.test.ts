import type { QuizQuestion } from "@bth/core";
import { expect, test } from "vitest";
import { copyIn, newQuestion, questionBoard } from "./quizPreview";

const names = ["Lions", "Eagles"];

test("shows a question as the class will see it, also before it is finished", () => {
  const question = { ...newQuestion("choice", "q"), ask: "Who?" } as QuizQuestion;
  const empty = questionBoard(question, names, false);
  expect(empty).toMatchObject({ phase: "reading", ask: "Who?", options: [], why: "" });
  const written = {
    ...question,
    options: ["Ruth", "", "Boaz", ""],
    why: "Because",
  } as QuizQuestion;
  expect(questionBoard(written, names, false).options.map(({ text }) => text)).toEqual([
    "Ruth",
    "Boaz",
  ]);
  const told = questionBoard({ ...written, ages: [] }, names, true);
  expect(told).toMatchObject({ phase: "told", why: "Because" });
  expect(told.options.map(({ state }) => state)).toEqual(["right", "open"]);
});

test("shows all clues, to see that they fit", () => {
  const question = { ...newQuestion("clues", "q"), clues: ["A", "", "B"] } as QuizQuestion;
  expect(questionBoard(question, names, false).clues).toEqual(["A", "B"]);
});

test("a copy comes right after the first one", () => {
  const items = [{ id: "a" }, { id: "b" }];
  expect(copyIn(items, "a", "c")).toEqual([{ id: "a" }, { id: "c" }, { id: "b" }]);
  expect(copyIn(items, "x", "c")).toBe(items);
});
