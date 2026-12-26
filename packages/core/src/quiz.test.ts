import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  partOf,
  placeOf,
  playQuiz,
  questionNeeds,
  quizBoard,
  readyQuestions,
  resumeQuiz,
  spotOf,
  startQuiz,
} from "./quiz";
import type { QuizAction, QuizGame, QuizOptions, QuizQuestion } from "./quiz";

const about = { why: "Because", verse: "Matthew 14:29" };
const choice: QuizQuestion = {
  ...about,
  id: "who",
  kind: "choice",
  ages: ["middle"],
  ask: "Who walked?",
  options: ["Peter", "Noah", "David", "Adam"],
};
const truth: QuizQuestion = {
  ...about,
  id: "truth",
  kind: "truth",
  ages: ["middle"],
  ask: "It was day.",
  isTrue: false,
};
const clues: QuizQuestion = {
  ...choice,
  id: "clues",
  kind: "clues",
  clues: ["One", "Two", "Three"],
};
const order: QuizQuestion = {
  ...about,
  id: "order",
  kind: "order",
  ages: ["middle"],
  ask: "What came first?",
  events: ["a", "b", "c"],
};

const start = (part: Partial<QuizOptions> = {}) =>
  startQuiz({
    title: "Quiz",
    questions: [choice, truth],
    teams: ["Lions", "Eagles"],
    age: "middle",
    speed: true,
    random: () => 0.4,
    ...part,
  });
const play = (game: QuizGame, ...actions: QuizAction[]) => actions.reduce(playQuiz, game);
const asked: QuizAction[] = [{ type: "next" }, { type: "clock", now: 1000 }];
const right = (game: QuizGame, now = 0): QuizAction => ({
  type: "answer",
  option: game.rounds[game.at]!.answer,
  now,
});
const wrongOption = (game: QuizGame) => game.rounds[game.at]!.options.indexOf("Noah");

test("asks only the questions for this age", () => {
  const young: QuizQuestion = { ...choice, id: "young", ages: ["young"] };
  expect(start({ questions: [young, choice] }).rounds.map(({ question }) => question.id)).toEqual([
    "who",
  ]);
  expect(start({ questions: [young], age: "young" }).time).toBe(30_000);
});

test("mixes the options and still knows the right one", () => {
  const places = [0, 0.3, 0.6, 0.99].map((value) => {
    const { options, answer } = start({ random: () => value }).rounds[0]!;
    expect(options.toSorted()).toEqual(["Adam", "David", "Noah", "Peter"]);
    expect(options[answer]).toBe("Peter");
    return answer;
  });
  expect(new Set(places).size).toBeGreaterThan(1);
});

test("the clock starts when the question has been read", () => {
  const reading = play(start(), { type: "next" });
  expect(reading).toMatchObject({ phase: "reading", endsAt: null });
  expect(play(reading, { type: "clock", now: 1000 })).toMatchObject({
    phase: "asking",
    endsAt: 21_000,
  });
});

test("a team that knows it before the clock starts may answer at once", () => {
  const early = play(start(), { type: "next" }, { type: "team", team: 1, now: 500 });
  expect(early).toMatchObject({ phase: "answering", answering: 1, endsAt: null, left: 20_000 });
  expect(play(early, right(early)).won).toMatchObject({ team: 1, points: 150 });
});

test("the teacher sets the time, gives more of it, and stops the clock", () => {
  const game = play(start({ time: 45_000 }), ...asked);
  expect(game).toMatchObject({ time: 45_000, endsAt: 46_000 });
  const more = play(game, { type: "more", time: 10_000 });
  expect(more.endsAt).toBe(56_000);
  expect(quizBoard(more).time).toBe(55_000);
  const stopped = play(more, { type: "pause", now: 6000 });
  expect(stopped).toMatchObject({ phase: "asking", endsAt: null, left: 50_000 });
  expect(play(stopped, { type: "clock", now: 90_000 }).endsAt).toBe(140_000);
  // More time never earns more than answering at once.
  const quick = play(stopped, { type: "team", team: 0, now: 99_000 });
  expect(quick.left).toBe(50_000);
  expect(play(quick, right(quick)).won?.points).toBe(150);
  // The next question has the usual time again.
  const next = play(quick, right(quick), { type: "next" });
  expect(quizBoard(next)).toMatchObject({ time: 45_000, left: 45_000 });
});

test("the teacher can go on at any moment", () => {
  const reading = play(start(), { type: "next" });
  const asking = play(reading, { type: "clock", now: 0 });
  const answering = play(asking, { type: "team", team: 0, now: 0 });
  for (const game of [reading, asking, answering]) {
    const told = play(game, { type: "tell" });
    expect(told).toMatchObject({ phase: "told", won: null, endsAt: null, answering: null });
    expect(play(told, { type: "next" })).toMatchObject({ phase: "reading", at: 1 });
  }
});

test("a quick right answer earns more", () => {
  const game = play(start(), ...asked, { type: "team", team: 1, now: 6000 });
  expect(game).toMatchObject({ phase: "answering", answering: 1, endsAt: null, left: 15_000 });
  const told = play(game, right(game));
  expect(told).toMatchObject({ phase: "told", won: { team: 1, points: 138, streak: 1 } });
  expect(told.teams.map(({ score }) => score)).toEqual([0, 138]);
  const calm = play(start({ speed: false }), ...asked, { type: "team", team: 1, now: 6000 });
  expect(play(calm, right(calm)).won?.points).toBe(100);
});

test("a wrong answer gives the others a fair moment to steal", () => {
  const game = play(start(), ...asked, { type: "team", team: 0, now: 20_000 });
  const open = play(game, { type: "answer", option: wrongOption(game), now: 30_000 });
  expect(open).toMatchObject({ phase: "asking", endsAt: 35_000, out: [0], answering: null });
  expect(play(open, { type: "team", team: 0, now: 31_000 })).toBe(open);
  const second = play(open, { type: "team", team: 1, now: 31_000 });
  expect(play(second, { type: "answer", option: wrongOption(game), now: 0 })).toBe(second);
  // No extra points for speed, because there was more time to think.
  expect(play(second, right(second)).won).toEqual({ team: 1, points: 100, streak: 1 });
});

test("the answer is told when every team was wrong, or one option is left", () => {
  const one = play(start({ teams: ["Lions"] }), ...asked, { type: "team", team: 0, now: 2000 });
  const told = play(one, { type: "answer", option: wrongOption(one), now: 3000 });
  expect(told).toMatchObject({ phase: "told", won: null });

  const yesNo = play(start({ questions: [truth] }), ...asked, { type: "team", team: 0, now: 2000 });
  expect(play(yesNo, { type: "answer", option: 0, now: 3000 }).phase).toBe("told");
});

test("right answers in a row earn more, up to a limit", () => {
  let game = start({ questions: Array(6).fill(choice), speed: false });
  const points: number[] = [];
  for (let round = 0; round < 6; round += 1) {
    game = play(game, ...asked, { type: "team", team: 0, now: 2000 });
    game = play(game, right(game));
    points.push(game.won!.points);
  }
  expect(points).toEqual([100, 120, 140, 160, 160, 160]);
  expect(play(game, { type: "next" }).phase).toBe("over");
});

test("a mistaken tap costs nothing", () => {
  const game = play(start(), ...asked, { type: "team", team: 0, now: 6000 });
  expect(play(game, { type: "notThisTeam", now: 9000 })).toMatchObject({
    phase: "asking",
    endsAt: 24_000,
    out: [],
  });
});

test("no team knows it", () => {
  const told = play(start(), ...asked, { type: "timeUp" });
  expect(told).toMatchObject({ phase: "told", won: null, endsAt: null });
  expect(play(told, { type: "timeUp" })).toBe(told);
});

test("each clue makes the answer worth less", () => {
  const game = play(
    start({ questions: [clues], speed: false }),
    ...asked,
    { type: "clue" },
    { type: "clue" },
    { type: "clue" },
    { type: "team", team: 0, now: 2000 },
  );
  expect(quizBoard(game).clues).toEqual(["One", "Two", "Three"]);
  expect(play(game, right(game)).won?.points).toBe(60);
});

test("the teacher judges an order, and it is never shown solved", () => {
  for (const value of [0, 0.5, 0.99]) {
    const game = play(start({ questions: [order], random: () => value }), ...asked);
    expect(quizBoard(game).options.map(({ text }) => text)).not.toEqual(["a", "b", "c"]);
  }
  const game = play(start({ questions: [order] }), ...asked, { type: "team", team: 0, now: 2000 });
  const again = play(game, { type: "judge", isRight: false, now: 3000 });
  expect(again).toMatchObject({ phase: "asking", out: [0] });
  const told = play(
    again,
    { type: "team", team: 1, now: 4000 },
    { type: "judge", isRight: true, now: 5000 },
  );
  expect(told.won?.team).toBe(1);
  expect(quizBoard(told).options.map(({ text }) => text)).toEqual(["a", "b", "c"]);
});

test("the board never gives the answer away", () => {
  const picture: QuizQuestion = {
    ...choice,
    kind: "picture",
    picture: "lesson:water-1",
    spot: { x: 1, y: 2, zoom: 3 },
  };
  const game = play(start({ questions: [picture] }), ...asked, { type: "team", team: 0, now: 0 });
  const hidden = quizBoard(game);
  expect(hidden.options.every(({ state }) => state === "open")).toBe(true);
  expect(hidden).toMatchObject({ why: "", verse: "", spot: { zoom: 3 } });
  const told = quizBoard(play(game, right(game)));
  expect(told.options.filter(({ state }) => state === "right")).toEqual([
    { text: "Peter", state: "right" },
  ]);
  expect(told).toMatchObject({ why: "Because", verse: "Matthew 14:29" });
  expect(told.spot).toBeUndefined();
});

test("going back gives the clock its time again", () => {
  const game = play(start(), ...asked);
  expect(resumeQuiz(game, 90_000).endsAt).toBe(110_000);
});

test("equal scores share a place", () => {
  const teams = [{ score: 5 }, { score: 9 }, { score: 9 }];
  expect(teams.map(({ score }) => placeOf(teams, score))).toEqual([3, 1, 1]);
});

describe("questions that a teacher writes", () => {
  const base = { id: "q", ages: ["young" as const], ask: "Who?", why: "", verse: "" };
  const ruth = { ...base, kind: "choice" as const, options: ["Ruth", "Naomi"] };

  test("tells what is still missing", () => {
    const missing = (question: QuizQuestion) => questionNeeds(question);
    expect(missing(ruth)).toBeNull();
    expect(missing({ ...ruth, ask: " " })).toBe("ask");
    expect(missing({ ...ruth, ages: [] })).toBe("ages");
    expect(missing({ ...ruth, options: ["", "Naomi", "Boaz"] })).toBe("answers");
    expect(missing({ ...ruth, options: ["Ruth", " "] })).toBe("answers");
    expect(missing({ ...ruth, options: ["Ruth", "ruth "] })).toBe("same");
    expect(missing({ ...base, kind: "truth", isTrue: true })).toBeNull();
    const asClues = { ...ruth, kind: "clues" as const };
    expect(missing({ ...asClues, clues: ["", " "] })).toBe("clues");
    expect(missing({ ...asClues, clues: ["I am from Moab"] })).toBeNull();
    const picture = { ...ruth, kind: "picture" as const, spot: { x: 1, y: 1, zoom: 2 } };
    expect(missing({ ...picture, picture: "" })).toBe("picture");
    expect(missing({ ...picture, picture: "lesson:water-1" })).toBeNull();
    const asOrder = { ...base, kind: "order" as const };
    expect(missing({ ...asOrder, events: ["One", "", ""] })).toBe("events");
    expect(missing({ ...asOrder, events: ["One", "one"] })).toBe("same");
    expect(missing({ ...asOrder, events: ["One", "Two"] })).toBeNull();
  });

  test("only finished questions are played, without their empty lines", () => {
    const played = readyQuestions([
      { ...ruth, options: [" Ruth ", "", "Naomi"] },
      { ...ruth, ask: "" },
      { ...base, kind: "clues", clues: ["", "Moab"], options: ["Ruth", "Naomi"] },
      { ...base, kind: "order", events: ["One", "", "Two"] },
      { ...base, kind: "truth", isTrue: false },
    ]);
    expect(played).toMatchObject([
      { options: ["Ruth", "Naomi"] },
      { clues: ["Moab"] },
      { events: ["One", "Two"] },
      { isTrue: false },
    ]);
  });
});

test("a part of a picture becomes a place and a size, and back", () => {
  const spot = spotOf({ left: 0.25, top: 0.5, width: 0.25 });
  expect(spot.zoom).toBe(4);
  expect(partOf(spot)).toEqual({ left: 0.25, top: 0.5, width: 0.25 });
  // Never outside the picture, never so small that it is only colour, never all of it.
  expect(partOf(spotOf({ left: -1, top: 9, width: 0.01 }))).toEqual({
    left: 0,
    top: 0.9,
    width: 0.1,
  });
  expect(partOf(spotOf({ left: 0.5, top: 0.5, width: 1 })).width).toBe(0.8);
  fc.assert(
    fc.property(
      fc.record({ left: fc.nat(100), top: fc.nat(100), width: fc.nat(100) }),
      ({ left, top, width }) => {
        const part = partOf(spotOf({ left: left / 100, top: top / 100, width: width / 100 }));
        expect(part.left).toBeGreaterThanOrEqual(0);
        expect(part.left + part.width).toBeLessThanOrEqual(1.001);
        expect(part.top + part.width).toBeLessThanOrEqual(1.001);
      },
    ),
  );
});

describe("a class that runs to the answer", () => {
  const run = (part: Partial<QuizOptions> = {}) => start({ teams: [], ...part });

  test("has no question that needs an order, because a corner is one answer", () => {
    const game = run({ questions: [choice, order, truth] });
    expect(game.rounds.map(({ question }) => question.kind)).toEqual(["choice", "truth"]);
    expect(start({ questions: [choice, order] }).rounds).toHaveLength(2);
  });

  test("stands still when the time is up, and nobody sees the answer yet", () => {
    const frozen = play(run(), ...asked, { type: "timeUp" });
    expect(frozen).toMatchObject({ phase: "frozen", endsAt: null });
    expect(quizBoard(frozen)).toMatchObject({ why: "", verse: "" });
    expect(quizBoard(frozen).options.every(({ state }) => state === "open")).toBe(true);
    const told = play(frozen, { type: "tell" });
    expect(quizBoard(told).options.filter(({ state }) => state === "right")).toHaveLength(1);
    expect(play(told, { type: "next" })).toMatchObject({ phase: "reading", at: 1 });
  });

  test("can be stopped before the time is up", () => {
    expect(play(run(), ...asked, { type: "freeze" }).phase).toBe("frozen");
    expect(play(run(), { type: "next" }, { type: "freeze" }).phase).toBe("reading");
  });

  test("never waits for a team", () => {
    const game = play(run(), ...asked);
    expect(play(game, { type: "team", team: 0, now: 0 })).toBe(game);
  });

  test("teams still see the answer when the time is up, and cannot be frozen", () => {
    const game = play(start(), ...asked);
    expect(play(game, { type: "timeUp" }).phase).toBe("told");
    expect(play(game, { type: "freeze" })).toBe(game);
  });
});

describe("a class that travels together", () => {
  const trip = (part: Partial<QuizOptions> = {}) => start({ teams: [], road: true, ...part });
  const shown: QuizAction[] = [...asked, { type: "timeUp" }];

  test("has one step for each question, also for an order", () => {
    const game = trip({ questions: [choice, order, truth] });
    expect(game.rounds).toHaveLength(3);
    expect(game.road).toEqual({ at: 0, length: 3, hasMoved: false });
    expect(start().road).toBeNull();
  });

  test("shows its answer when the time is up, and nobody sees the right one yet", () => {
    const frozen = play(trip(), ...shown);
    expect(frozen).toMatchObject({ phase: "frozen", endsAt: null });
    expect(quizBoard(frozen).options.every(({ state }) => state === "open")).toBe(true);
    expect(play(trip(), ...asked, { type: "freeze" }).phase).toBe("frozen");
  });

  test("moves one step with a right answer", () => {
    const game = play(trip(), ...shown);
    const told = play(game, right(game));
    expect(told).toMatchObject({ phase: "told", won: null, road: { at: 1, hasMoved: true } });
    expect(play(told, { type: "next" }).road).toEqual({ at: 1, length: 2, hasMoved: false });
  });

  test("may answer before the time is up, but not before the clock starts", () => {
    const game = play(trip(), ...asked);
    expect(play(game, right(game)).phase).toBe("told");
    const reading = play(trip(), { type: "next" });
    expect(play(reading, right(reading))).toBe(reading);
  });

  test("tries again after a wrong answer, and still moves", () => {
    const game = play(trip(), ...shown);
    const again = play(game, { type: "answer", option: wrongOption(game), now: 30_000 });
    expect(again).toMatchObject({ phase: "asking", tried: [wrongOption(game)], road: { at: 0 } });
    expect(again.endsAt).toBeGreaterThanOrEqual(35_000);
    expect(play(again, right(again)).road?.at).toBe(1);
  });

  test("says together whether an order was right", () => {
    const game = play(trip({ questions: [order] }), ...shown);
    expect(play(game, { type: "judge", isRight: false, now: 0 }).phase).toBe("asking");
    expect(play(game, { type: "judge", isRight: true, now: 0 }).road?.at).toBe(1);
  });

  test("meets a question again when nobody knew it, with its answers in other places", () => {
    const told = play(trip(), ...shown, { type: "tell" });
    expect(told.road).toEqual({ at: 0, length: 2, hasMoved: false });
    expect(told.rounds.map(({ question }) => question.id)).toEqual(["who", "truth", "who"]);
    const [first, , last] = told.rounds;
    expect(last!.answer).not.toBe(first!.answer);
    expect(last!.options[last!.answer]).toBe("Peter");
  });

  test("always arrives, whatever the class answers", () => {
    fc.assert(
      fc.property(fc.array(fc.nat(3), { maxLength: 60 }), (answers) => {
        let game = play(trip({ questions: [choice, truth, order, clues] }), { type: "next" });
        const said = [...answers];
        for (let turn = 0; turn < 60 && game.phase !== "over"; turn += 1) {
          const option = said.shift() ?? 3;
          game = play(
            game,
            { type: "clock", now: 0 },
            { type: "answer", option, now: 0 },
            { type: "judge", isRight: option === 0, now: 0 },
            { type: "tell" },
            { type: "next" },
          );
        }
        expect(game).toMatchObject({ phase: "over", road: { at: 4, length: 4 } });
      }),
    );
  });
});
