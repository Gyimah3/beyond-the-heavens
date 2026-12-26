import type { Age } from "./lesson";

interface Question {
  id: string;
  ages: Age[];
  ask: string;
  /** Said when the answer is known, so that a mistake teaches something. */
  why: string;
  /** Where the Bible says it. */
  verse: string;
}

interface WithOptions {
  /** The first one is right. They are mixed when a game starts. */
  options: string[];
}

export type QuizQuestion = Question &
  (
    | ({ kind: "choice" } & WithOptions)
    | { kind: "truth"; isTrue: boolean }
    /** Who am I? Each clue makes it easier. */
    | ({ kind: "clues"; clues: string[] } & WithOptions)
    /** A small part of a picture. The place is in percent. */
    | ({ kind: "picture"; picture: string; spot: Spot } & WithOptions)
    /** Things that happened, in the right order. */
    | { kind: "order"; events: string[] }
  );

export interface Spot {
  x: number;
  y: number;
  /** How many times larger than the whole picture. */
  zoom: number;
}

/** What a question lacks before children can play it. */
export type QuestionNeed =
  "ask" | "ages" | "answers" | "clues" | "picture" | "events" | "same" | null;

const written = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean);

export function questionNeeds(question: QuizQuestion): QuestionNeed {
  if (question.ask.trim() === "") return "ask";
  if (question.ages.length === 0) return "ages";
  if (question.kind === "truth") return null;
  if (question.kind === "clues" && written(question.clues).length === 0) return "clues";
  if (question.kind === "picture" && question.picture === "") return "picture";
  const lines = question.kind === "order" ? question.events : question.options;
  const filled = written(lines);
  if (question.kind === "order" ? filled.length < 2 : filled.length < 2 || !lines[0]?.trim()) {
    return question.kind === "order" ? "events" : "answers";
  }
  const isTwice = new Set(filled.map((line) => line.toLowerCase())).size < filled.length;
  return isTwice ? "same" : null;
}

/** The finished questions, without lines that were left empty. */
export function readyQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  return questions
    .filter((question) => questionNeeds(question) === null)
    .map((question) => {
      if (question.kind === "truth") return question;
      if (question.kind === "order") return { ...question, events: written(question.events) };
      const options = written(question.options);
      if (question.kind !== "clues") return { ...question, options };
      return { ...question, options, clues: written(question.clues) };
    });
}

/** A part of a picture, from 0 to 1. It has the shape of the picture, so one size is enough. */
export interface PicturePart {
  left: number;
  top: number;
  width: number;
}

const SMALLEST_PART = 0.1;
const LARGEST_PART = 0.8;

const rounded = (value: number, steps: number) => Math.round(value * steps) / steps;
const between = (least: number, value: number, most: number) =>
  Math.min(Math.max(value, least), most);

/** Keeps the part inside the picture. */
export function spotOf({ left, top, width }: PicturePart): Spot {
  const size = between(SMALLEST_PART, width, LARGEST_PART);
  const room = 1 - size;
  const place = (from: number) => rounded((between(0, from, room) / room) * 100, 10);
  return { x: place(left), y: place(top), zoom: rounded(1 / size, 100) };
}

export function partOf({ x, y, zoom }: Spot): PicturePart {
  const width = 1 / zoom;
  const place = (at: number) => rounded((at / 100) * (1 - width), 1000);
  return { left: place(x), top: place(y), width: rounded(width, 1000) };
}

export interface Team {
  name: string;
  score: number;
  /** Right answers one after the other. */
  streak: number;
}

/** A question as it is played: mixed, and with the place of the right answer. */
export interface Round {
  question: QuizQuestion;
  options: string[];
  answer: number;
  /** A class that travels meets it for the second time. */
  isAgain?: true;
}

/** How far a class came that travels together. Each question is one step. */
export interface Road {
  at: number;
  length: number;
  /** Whether this question brought them one step further. */
  hasMoved: boolean;
}

/** `frozen` is for a whole class: everybody shows their answer, and the right one comes next. */
export type Phase = "start" | "reading" | "asking" | "answering" | "frozen" | "told" | "over";

export interface QuizGame {
  title: string;
  rounds: Round[];
  /** Empty when the whole class plays together. */
  teams: Team[];
  /** Null when the class does not travel. */
  road: Road | null;
  /** Time for each question, in milliseconds. */
  time: number;
  /** Whether a quick answer earns more. */
  speed: boolean;
  phase: Phase;
  at: number;
  /** When the clock ends, or null while it stands still. */
  endsAt: number | null;
  /** What was on the clock when it last started or stopped. */
  left: number;
  /** Time that the teacher added to this question. */
  extra: number;
  answering: number | null;
  /** Teams that were wrong, and options that were tried. */
  out: number[];
  tried: number[];
  clues: number;
  won: { team: number; points: number; streak: number } | null;
}

export type QuizAction =
  | { type: "next" }
  | { type: "clock"; now: number }
  | { type: "team"; team: number; now: number }
  | { type: "notThisTeam"; now: number }
  | { type: "answer"; option: number; now: number }
  /** For an order, the teacher says whether it was right. */
  | { type: "judge"; isRight: boolean; now: number }
  | { type: "clue" }
  /** Stops the clock. `clock` lets it go on. */
  | { type: "pause"; now: number }
  /** More time for this question, in milliseconds. */
  | { type: "more"; time: number }
  /** The teacher shows the answer and goes on. */
  | { type: "tell" }
  | { type: "timeUp" }
  /** A whole class shows its answer before the time is up. */
  | { type: "freeze" };

export const mostTeams = 4;

const POINTS = 100;
const SPEED_POINTS = 50;
const STREAK_POINTS = 20;
const MOST_STREAK_POINTS = 60;
const CLUE_COST = 20;
/** The other teams always get a fair moment to think. */
const LEAST_TIME = 5000;

/** Younger children get more time. */
export const quizTime: Record<Age, number> = { young: 30_000, middle: 20_000, older: 15_000 };

/** Whether everybody runs to the corner of an answer, without teams and points. */
export const isRun = ({ teams, road }: Pick<QuizGame, "teams" | "road">) =>
  teams.length === 0 && road === null;

/** The questions for this age. One corner cannot be an order. */
export const fittingQuestions = (questions: QuizQuestion[], age: Age, runs: boolean) =>
  questions.filter(({ ages, kind }) => ages.includes(age) && !(runs && kind === "order"));

export interface QuizOptions {
  title: string;
  questions: QuizQuestion[];
  teams: string[];
  /** Whether the whole class travels together, one step for each question. */
  road?: boolean;
  age: Age;
  speed: boolean;
  /** Time for each question in milliseconds, or else the usual time for this age. */
  time?: number;
  /** From 0 up to 1, like Math.random. */
  random: () => number;
}

export function startQuiz(options: QuizOptions): QuizGame {
  const { title, questions, teams, road, age, speed, random, time = quizTime[age] } = options;
  const runs = teams.length === 0 && !road;
  const rounds = fittingQuestions(questions, age, runs).map((question) =>
    mixOptions(question, random),
  );
  return {
    title,
    rounds,
    road: road ? { at: 0, length: rounds.length, hasMoved: false } : null,
    teams: teams.map((name) => ({ name, score: 0, streak: 0 })),
    time,
    speed,
    phase: "start",
    at: -1,
    ...freshRound(time),
  };
}

const freshRound = (time: number) => ({
  endsAt: null,
  left: time,
  extra: 0,
  answering: null,
  out: [],
  tried: [],
  clues: 1,
  won: null,
});

export function mixOptions(question: QuizQuestion, random: () => number): Round {
  if (question.kind === "truth") {
    return { question, options: [], answer: question.isTrue ? 0 : 1 };
  }
  const inOrder = question.kind === "order" ? question.events : question.options;
  const mixed = shuffle(inOrder, random);
  // Events that are already in order would give the answer away.
  const isSolved = question.kind === "order" && mixed.every((one, index) => one === inOrder[index]);
  const options = isSolved ? mixed.toReversed() : mixed;
  return { question, options, answer: options.indexOf(inOrder[0]!) };
}

export function shuffle<Item>(items: Item[], random: () => number): Item[] {
  const mixed = [...items];
  for (let last = mixed.length - 1; last > 0; last -= 1) {
    const other = Math.floor(random() * (last + 1));
    [mixed[last], mixed[other]] = [mixed[other]!, mixed[last]!];
  }
  return mixed;
}

/** Returns the same game when the action does not fit the moment, such as a second tap. */
export function playQuiz(game: QuizGame, action: QuizAction): QuizGame {
  const { phase, teams, out } = game;
  const round = game.rounds[game.at];

  if (action.type === "next") {
    if (phase !== "start" && phase !== "told") return game;
    const at = game.at + 1;
    const isOver = at >= game.rounds.length;
    const road = game.road && { ...game.road, hasMoved: false };
    return { ...game, ...freshRound(game.time), road, at, phase: isOver ? "over" : "reading" };
  }
  if (!round) return game;

  switch (action.type) {
    case "clock":
      return phase === "reading" || (phase === "asking" && game.endsAt === null)
        ? { ...game, phase: "asking", endsAt: action.now + game.left }
        : game;
    case "team": {
      // Someone may know it before the clock has started.
      if (phase !== "reading" && phase !== "asking") return game;
      if (!teams[action.team] || out.includes(action.team)) return game;
      const left = leftAt(game, action.now);
      return { ...game, phase: "answering", answering: action.team, endsAt: null, left };
    }
    case "notThisTeam":
      return phase === "answering" ? goOn(game, action.now) : game;
    case "clue": {
      const most = round.question.kind === "clues" ? round.question.clues.length : 0;
      if ((phase !== "reading" && phase !== "asking") || game.clues >= most) return game;
      return { ...game, clues: game.clues + 1 };
    }
    case "pause":
      if (phase !== "asking" || game.endsAt === null) return game;
      return { ...game, endsAt: null, left: leftAt(game, action.now) };
    case "more": {
      if (phase !== "asking") return game;
      const { endsAt, left, extra } = game;
      return {
        ...game,
        endsAt: endsAt === null ? null : endsAt + action.time,
        left: left + action.time,
        extra: extra + action.time,
      };
    }
    case "tell":
      return phase === "told" ? game : tell(game);
    case "timeUp":
      if (phase !== "asking") return game;
      return teams.length === 0 ? freeze(game) : tell(game);
    case "freeze":
      return phase === "asking" && teams.length === 0 ? freeze(game) : game;
    case "judge":
      if (!mayAnswer(game) || round.question.kind !== "order") return game;
      return action.isRight ? right(game) : wrong(game, null, action.now);
    case "answer":
      if (!mayAnswer(game) || round.question.kind === "order") return game;
      if (game.tried.includes(action.option)) return game;
      return action.option === round.answer ? right(game) : wrong(game, action.option, action.now);
  }
}

/** A class that travels has no team that must be first. */
export const mayAnswer = ({ phase, road }: QuizGame) =>
  road ? phase === "asking" || phase === "frozen" : phase === "answering";

const leftAt = ({ endsAt, left }: QuizGame, now: number) =>
  endsAt === null ? left : Math.max(0, endsAt - now);

/** The clock never starts with less than a fair moment. */
function goOn(game: QuizGame, now: number): QuizGame {
  const left = Math.max(game.left, Math.min(LEAST_TIME, game.time));
  return { ...game, phase: "asking", answering: null, left, endsAt: now + left };
}

const freeze = (game: QuizGame): QuizGame => ({ ...game, phase: "frozen", endsAt: null });

function tell(game: QuizGame): QuizGame {
  const told: QuizGame = { ...game, phase: "told", endsAt: null, answering: null };
  if (!game.road) return told;
  const round = game.rounds[game.at]!;
  // The second time everybody has learned it, so the class always arrives.
  if (round.isAgain) return { ...told, road: stepOn(game.road) };
  return { ...told, rounds: [...game.rounds, meetAgain(round)] };
}

const stepOn = (road: Road): Road => ({ ...road, at: road.at + 1, hasMoved: true });

/** In other places, so that nobody remembers a letter instead of the answer. */
function meetAgain({ question, options, answer }: Round): Round {
  // The other way round could be the right order.
  const isFixed = question.kind === "order" || question.kind === "truth";
  return isFixed
    ? { question, options, answer, isAgain: true }
    : {
        question,
        options: options.toReversed(),
        answer: options.length - 1 - answer,
        isAgain: true,
      };
}

function right(game: QuizGame): QuizGame {
  if (game.road) {
    return { ...game, phase: "told", endsAt: null, road: stepOn(game.road) };
  }
  const team = game.answering!;
  const before = game.teams[team]!;
  const isFirstTry = game.out.length === 0;
  const quick =
    game.speed && isFirstTry ? Math.round(SPEED_POINTS * Math.min(game.left / game.time, 1)) : 0;
  const streak = before.streak + 1;
  const row = Math.min(STREAK_POINTS * (streak - 1), MOST_STREAK_POINTS);
  const points = POINTS + quick + row - CLUE_COST * (game.clues - 1);
  const teams = game.teams.with(team, { ...before, score: before.score + points, streak });
  return { ...tell(game), teams, won: { team, points, streak } };
}

function wrong(game: QuizGame, option: number | null, now: number): QuizGame {
  const team = game.answering;
  const next: QuizGame = {
    ...game,
    ...(team !== null && {
      teams: game.teams.with(team, { ...game.teams[team]!, streak: 0 }),
      out: [...game.out, team],
    }),
    tried: option === null ? game.tried : [...game.tried, option],
  };
  const { question, options } = game.rounds[game.at]!;
  // With one option left there is nothing to think about.
  const isOpen = question.kind === "order" || options.length - next.tried.length > 1;
  const isAnyoneLeft = game.road !== null || next.out.length < game.teams.length;
  return isOpen && isAnyoneLeft ? goOn(next, now) : tell(next);
}

/** Goes back to an earlier moment. The clock gets back what it had then. */
export const resumeQuiz = (game: QuizGame, now: number): QuizGame =>
  game.phase === "asking" ? { ...game, endsAt: now + game.left } : game;

/** Places in the result. Teams with the same score share one. */
export const placeOf = (teams: Pick<Team, "score">[], score: number) =>
  1 + teams.filter((team) => team.score > score).length;

/** What the children see. It holds the answer only once that is told. */
export interface QuizBoard {
  phase: Phase;
  title: string;
  number: number;
  count: number;
  kind: QuizQuestion["kind"] | null;
  ask: string;
  options: { text: string; state: "open" | "wrong" | "right" }[];
  clues: string[];
  picture?: string;
  /** Missing once the whole picture is shown. */
  spot?: Spot;
  why: string;
  verse: string;
  teams: Team[];
  road: Road | null;
  answering: number | null;
  out: number[];
  won: QuizGame["won"];
  time: number;
  left: number;
  endsAt: number | null;
}

export function quizBoard(game: QuizGame): QuizBoard {
  const { phase, title, teams, road, answering, out, won, left, endsAt, tried } = game;
  const round = phase === "over" ? undefined : game.rounds[game.at];
  const question = round?.question;
  const isTold = phase === "told";
  const inOrder = question?.kind === "order" && isTold ? question.events : round?.options;
  return {
    phase,
    title,
    number: game.at + 1,
    count: game.rounds.length,
    kind: question?.kind ?? null,
    ask: question?.ask ?? "",
    options: (question?.kind === "truth" ? ["", ""] : (inOrder ?? [])).map((text, index) => {
      const isRight = isTold && (question?.kind === "order" || index === round?.answer);
      return { text, state: isRight ? "right" : tried.includes(index) ? "wrong" : "open" };
    }),
    clues: question?.kind === "clues" ? question.clues.slice(0, game.clues) : [],
    ...(question?.kind === "picture" && { picture: question.picture }),
    ...(question?.kind === "picture" && !isTold && { spot: question.spot }),
    why: isTold && question ? question.why : "",
    verse: isTold && question ? question.verse : "",
    teams,
    road,
    answering,
    out,
    won,
    time: game.time + game.extra,
    left,
    endsAt,
  };
}
