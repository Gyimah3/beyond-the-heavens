import { describe, expect, test } from "vitest";
import {
  flipCard,
  hideCards,
  orderBoard,
  pairsStars,
  pickPiece,
  playAlone,
  startAlone,
  startOrder,
  startPairs,
} from "./play";
import type { QuizQuestion } from "./quiz";

const base = { ages: ["middle" as const], why: "He prayed.", verse: "Matthew 14:23" };
const choice: QuizQuestion = {
  ...base,
  id: "a",
  kind: "choice",
  ask: "What did Jesus do?",
  options: ["Pray", "Sleep", "Eat"],
};
const order: QuizQuestion = {
  ...base,
  id: "b",
  kind: "order",
  ask: "Order",
  events: ["One", "Two", "Three"],
};
const clues: QuizQuestion = {
  ...base,
  id: "c",
  kind: "clues",
  ask: "Who am I?",
  clues: ["Hard", "Easier", "Easy"],
  options: ["Noah", "Moses", "Peter"],
};
const random = () => 0.4;
const start = (questions: QuizQuestion[], most = 10) =>
  startAlone({ questions, age: "middle", random, most });
const rightOf = (game: ReturnType<typeof start>) => game.rounds[game.at]!.answer;
const wrongOf = (game: ReturnType<typeof start>) =>
  game.rounds[game.at]!.options.findIndex(
    (_, index) => index !== rightOf(game) && !game.tried.includes(index),
  );

describe("a child who plays alone", () => {
  test("gets three stars for a right answer at once, and is told why", () => {
    const game = start([choice]);
    const told = playAlone(game, { type: "answer", option: rightOf(game) });
    expect(told).toMatchObject({ isTold: true, stars: [3] });
    expect(playAlone(told, { type: "next" })).toMatchObject({ isOver: true, stars: [3] });
  });

  test("may try again after a mistake, for fewer stars, until the answer is found", () => {
    let game = start([choice]);
    game = playAlone(game, { type: "answer", option: wrongOf(game) });
    expect(game).toMatchObject({ isTold: false });
    expect(game.tried).toHaveLength(1);
    const again = playAlone(game, { type: "answer", option: game.tried[0]! });
    expect(again).toBe(game);
    expect(playAlone(game, { type: "answer", option: rightOf(game) }).stars).toEqual([2]);
    game = playAlone(game, { type: "answer", option: wrongOf(game) });
    // The last one that is left needs no thinking, but a child still taps it and learns why.
    expect(playAlone(game, { type: "answer", option: rightOf(game) }).stars).toEqual([1]);
  });

  test("cannot go on before the answer is found", () => {
    const game = start([choice]);
    expect(playAlone(game, { type: "next" })).toBe(game);
  });

  test("gets another clue after each mistake", () => {
    let game = start([clues]);
    expect(game.clues).toBe(1);
    game = playAlone(game, { type: "answer", option: wrongOf(game) });
    expect(game.clues).toBe(2);
    expect(playAlone(game, { type: "clue" }).clues).toBe(3);
  });

  test("gets questions of the right age, as many as wanted, without orders to sort", () => {
    const young: QuizQuestion = { ...choice, id: "y", ages: ["young"] };
    const many = Array.from({ length: 30 }, (_, index) => ({ ...choice, id: `q${index}` }));
    expect(start([young, order, choice]).rounds.map(({ question }) => question.id)).toEqual(["a"]);
    expect(start(many, 8).rounds).toHaveLength(8);
    expect(new Set(start(many, 8).rounds.map(({ question }) => question.id)).size).toBe(8);
  });

  test("is not stuck when there is nothing to play", () => {
    expect(start([])).toMatchObject({ isOver: true, stars: [] });
  });
});

describe("putting things in order", () => {
  test("takes only the piece that comes next", () => {
    let game = startOrder(["One", "Two", "Three"], random);
    expect(game.pieces).not.toEqual(["One", "Two", "Three"]);
    const at = (text: string) => game.pieces.indexOf(text);
    game = pickPiece(game, at("Two"));
    expect(game).toMatchObject({ picked: [], mistakes: 1, missed: at("Two") });
    game = pickPiece(game, at("One"));
    expect(game).toMatchObject({ picked: [at("One")], missed: null });
    expect(pickPiece(game, at("One"))).toBe(game);
    game = pickPiece(pickPiece(game, at("Two")), at("Three"));
    expect(orderBoard(game)).toEqual({ done: ["One", "Two", "Three"], isDone: true, stars: 2 });
  });

  test("a word that comes twice may be picked in either place", () => {
    const game = startOrder(["God", "is", "God"], random);
    const both = game.pieces.flatMap((text, index) => (text === "God" ? [index] : []));
    for (const first of both) expect(pickPiece(game, first).picked).toEqual([first]);
  });
});

describe("finding pairs", () => {
  test("two that belong together stay open, two others turn back", () => {
    let game = startPairs(["a", "b", "c"], random);
    expect(game.cards).toHaveLength(6);
    const [first, second] = game.cards.flatMap((card, index) => (card === "a" ? [index] : []));
    const other = game.cards.indexOf("b");
    game = flipCard(flipCard(game, first!), other);
    expect(game).toMatchObject({ open: [first, other], found: [], turns: 1 });
    // A third card waits until the two are hidden again.
    expect(flipCard(game, second!)).toBe(game);
    game = hideCards(game);
    expect(game.open).toEqual([]);
    game = flipCard(flipCard(game, first!), second!);
    expect(game).toMatchObject({ open: [], found: ["a"], turns: 2 });
    expect(flipCard(game, first!)).toBe(game);
  });

  test("tapping one card twice is not a pair", () => {
    const game = flipCard(startPairs(["a", "b"], random), 0);
    expect(flipCard(game, 0)).toBe(game);
  });

  test("few turns earn more stars", () => {
    const game = startPairs(["a", "b", "c", "d"], random);
    expect(pairsStars({ ...game, turns: 6 })).toBe(3);
    expect(pairsStars({ ...game, turns: 9 })).toBe(2);
    expect(pairsStars({ ...game, turns: 30 })).toBe(1);
  });
});
