import type { Age } from "./lesson";
import { mixOptions, shuffle } from "./quiz";
import type { QuizQuestion, Round } from "./quiz";

export type Stars = 1 | 2 | 3;

const starsFor = (mistakes: number): Stars => (mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1);

/** A quiz for one child, without a clock. A mistake is a step on the way to the answer. */
export interface AloneGame {
  rounds: Round[];
  at: number;
  /** Options that were wrong. */
  tried: number[];
  clues: number;
  /** The answer was found, and the child reads why. */
  isTold: boolean;
  isOver: boolean;
  /** For each question that was answered. */
  stars: Stars[];
}

export type AloneAction = { type: "answer"; option: number } | { type: "clue" } | { type: "next" };

interface AloneOptions {
  questions: QuizQuestion[];
  age: Age;
  /** The most questions in one game. */
  most: number;
  /** From 0 up to 1, like Math.random. */
  random: () => number;
}

const freshQuestion = { tried: [], clues: 1, isTold: false };

export function startAlone({ questions, age, most, random }: AloneOptions): AloneGame {
  // Putting things in order is a game of its own.
  const fitting = questions.filter(({ ages, kind }) => ages.includes(age) && kind !== "order");
  const rounds = shuffle(fitting, random)
    .slice(0, most)
    .map((question) => mixOptions(question, random));
  return { rounds, at: 0, ...freshQuestion, isOver: rounds.length === 0, stars: [] };
}

/** Returns the same game when the action does not fit the moment, such as a second tap. */
export function playAlone(game: AloneGame, action: AloneAction): AloneGame {
  const round = game.rounds[game.at];
  if (!round || game.isOver) return game;
  if (action.type === "next") {
    if (!game.isTold) return game;
    const isOver = game.at === game.rounds.length - 1;
    return isOver ? { ...game, isOver } : { ...game, ...freshQuestion, at: game.at + 1 };
  }
  if (game.isTold) return game;
  const most = round.question.kind === "clues" ? round.question.clues.length : 1;
  const clues = Math.min(game.clues + 1, most);
  if (action.type === "clue") return clues === game.clues ? game : { ...game, clues };
  if (game.tried.includes(action.option)) return game;
  if (action.option !== round.answer) {
    return { ...game, clues, tried: [...game.tried, action.option] };
  }
  return { ...game, isTold: true, stars: [...game.stars, starsFor(game.tried.length)] };
}

/** Pieces to tap in the right order: what happened in a story, or the words of a verse. */
export interface OrderGame {
  wanted: string[];
  pieces: string[];
  /** Places in `pieces`, in the order in which they were found. */
  picked: number[];
  mistakes: number;
  /** The piece that was just tapped too early. */
  missed: number | null;
}

export function startOrder(wanted: string[], random: () => number): OrderGame {
  const mixed = shuffle(wanted, random);
  const isSolved = mixed.every((piece, index) => piece === wanted[index]);
  const pieces = isSolved ? mixed.toReversed() : mixed;
  return { wanted, pieces, picked: [], mistakes: 0, missed: null };
}

export function pickPiece(game: OrderGame, piece: number): OrderGame {
  if (game.picked.includes(piece) || game.pieces[piece] === undefined) return game;
  if (game.pieces[piece] !== game.wanted[game.picked.length]) {
    return { ...game, mistakes: game.mistakes + 1, missed: piece };
  }
  return { ...game, picked: [...game.picked, piece], missed: null };
}

export const orderBoard = ({ pieces, wanted, picked, mistakes }: OrderGame) => ({
  done: picked.map((piece) => pieces[piece]!),
  isDone: picked.length === wanted.length,
  stars: starsFor(mistakes),
});

/** Cards that lie face down, two of each. */
export interface PairsGame {
  cards: string[];
  /** Places of the cards that are open and have no partner yet. */
  open: number[];
  found: string[];
  turns: number;
}

export const startPairs = (pictures: string[], random: () => number): PairsGame => ({
  cards: shuffle([...pictures, ...pictures], random),
  open: [],
  found: [],
  turns: 0,
});

export function flipCard(game: PairsGame, card: number): PairsGame {
  const picture = game.cards[card];
  if (picture === undefined || game.open.length === 2) return game;
  if (game.open.includes(card) || game.found.includes(picture)) return game;
  const [first] = game.open;
  if (first === undefined) return { ...game, open: [card] };
  const turned = { ...game, turns: game.turns + 1 };
  return game.cards[first] === picture
    ? { ...turned, open: [], found: [...game.found, picture] }
    : { ...turned, open: [first, card] };
}

/** Turns two different cards back, once the child has seen them. */
export const hideCards = (game: PairsGame): PairsGame =>
  game.open.length === 2 ? { ...game, open: [] } : game;

export function pairsStars({ cards, turns }: PairsGame): Stars {
  const pairs = cards.length / 2;
  return turns <= pairs * 1.5 ? 3 : turns <= pairs * 2.5 ? 2 : 1;
}
