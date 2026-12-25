import { ages, childrenLook, playQuiz, quizBoard, startQuiz } from "@bth/core";
import type { QuizBoard, QuizQuestion, Slide } from "@bth/core";
import { en } from "@bth/ui/en";

export const questionKinds = ["choice", "truth", "clues", "picture", "order"] as const;
export type QuestionKind = QuizQuestion["kind"];

/** Room for four lines, because each has a letter from A to D. */
const lines = (count: number) => Array.from({ length: count }, () => "");

export function newQuestion(kind: QuestionKind, id: string): QuizQuestion {
  const question = { id, ages: [...ages], ask: en.firstWords[kind], why: "", verse: "" };
  switch (kind) {
    case "choice":
      return { ...question, kind, options: lines(4) };
    case "truth":
      return { ...question, kind, isTrue: true };
    case "clues":
      return { ...question, kind, options: lines(4), clues: lines(3) };
    case "picture":
      return { ...question, kind, options: lines(4), picture: "", spot: { x: 50, y: 50, zoom: 3 } };
    case "order":
      return { ...question, kind, events: lines(4) };
  }
}

const filled = (all: string[]) => all.filter((line) => line.trim() !== "");

function withoutEmptyLines(question: QuizQuestion): QuizQuestion {
  if (question.kind === "truth") return question;
  if (question.kind === "order") return { ...question, events: filled(question.events) };
  if (question.kind !== "clues") return { ...question, options: filled(question.options) };
  return { ...question, options: filled(question.options), clues: filled(question.clues) };
}

/** One question on the screen, also while it is not finished. */
export function questionBoard(
  question: QuizQuestion,
  teams: string[],
  withAnswer: boolean,
): QuizBoard {
  const shown = withoutEmptyLines({ ...question, ages: ["middle"] });
  let game = startQuiz({
    title: "",
    questions: [shown],
    teams,
    age: "middle",
    speed: false,
    // The highest number leaves the lines in their places.
    random: () => 0.999_999,
  });
  game = playQuiz(game, { type: "next" });
  if (shown.kind === "clues") {
    shown.clues.forEach(() => {
      game = playQuiz(game, { type: "clue" });
    });
  }
  if (withAnswer) game = playQuiz(playQuiz(game, { type: "clock", now: 0 }), { type: "timeUp" });
  const { picture, ...board } = quizBoard(game);
  return { ...board, ...(picture && { picture }) };
}

export const questionSlide = (question: QuizQuestion, withAnswer: boolean): Slide => ({
  id: question.id,
  text: "",
  look: childrenLook,
  board: questionBoard(question, [...en.teamNames.slice(0, 2)], withAnswer),
});

/** Puts a copy right after the first one. */
export function copyIn<Item extends { id: string }>(
  items: Item[],
  id: string,
  newId: string,
): Item[] {
  const at = items.findIndex((item) => item.id === id);
  const item = items[at];
  return item ? items.toSpliced(at + 1, 0, { ...structuredClone(item), id: newId }) : items;
}
