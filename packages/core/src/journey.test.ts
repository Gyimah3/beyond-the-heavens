import { describe, expect, test } from "vitest";
import {
  arriveAt,
  journeyKey,
  journeyQuestions,
  journeyStars,
  missedIn,
  newJourney,
  nextStop,
} from "./journey";
import { playAlone, startAlone } from "./play";
import type { QuizQuestion } from "./quiz";

const ask = (id: string, more: Partial<QuizQuestion> = {}) =>
  ({
    id,
    kind: "choice",
    ages: ["middle"],
    ask: `Question ${id}`,
    why: "The Bible says so.",
    verse: "Genesis 1:1",
    options: ["Yes", "No"],
    ...more,
  }) as QuizQuestion;
const random = () => 0.4;
const noah = [ask("n1"), ask("n2"), ask("n3"), ask("n4"), ask("n5")];
const sea = [ask("s1"), ask("s2"), ask("s3"), ask("s4"), ask("s5")];
const pick = (again: string[], story = sea) =>
  journeyQuestions({
    story,
    all: [...noah, ...sea],
    journey: { stops: {}, again },
    age: "middle",
    random,
  }).map(({ id }) => id);

describe("the next stop", () => {
  test("is the first story without stars, and none at the end", () => {
    expect(nextStop(newJourney, ["noah", "sea"])).toBe("noah");
    expect(nextStop({ stops: { noah: 2 }, again: [] }, ["noah", "sea"])).toBe("sea");
    // A child may choose a later story first.
    expect(nextStop({ stops: { sea: 2 }, again: [] }, ["noah", "sea"])).toBe("noah");
    expect(nextStop({ stops: { noah: 1, sea: 3 }, again: [] }, ["noah", "sea"])).toBeNull();
  });
});

describe("the questions at a stop", () => {
  test("are four about the story", () => {
    const ids = pick([]);
    expect(ids).toHaveLength(4);
    expect(ids.every((id) => id.startsWith("s"))).toBe(true);
  });

  test("bring back at most two that were missed before, the oldest first", () => {
    const ids = pick(["n2", "n4", "n5"]);
    expect(ids).toHaveLength(6);
    expect(ids).toEqual(expect.arrayContaining(["n2", "n4"]));
    expect(ids).not.toContain("n5");
  });

  test("are never asked twice, also when the missed one is about this story", () => {
    const ids = pick(["s1"]);
    expect(ids).toContain("s1");
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("leave out what is gone, is for another age or is a game of its own", () => {
    const story = [
      ask("old", { ages: ["older"] }),
      ask("order", { kind: "order" }),
      ask("fits"),
    ] as QuizQuestion[];
    expect(pick(["gone"], story)).toEqual(["fits"]);
  });
});

describe("arriving at a stop", () => {
  const result = { stars: [3, 3, 1] as (1 | 2 | 3)[], asked: ["n1", "s1", "s2"], missed: ["s2"] };

  test("keeps the stars, takes away what is known now and remembers what was missed", () => {
    const journey = arriveAt({ stops: {}, again: ["n1", "n2"] }, "sea", result);
    expect(journey).toEqual({ stops: { sea: 2 }, again: ["n2", "s2"] });
  });

  test("moves a question that was missed again to the end", () => {
    const journey = { stops: {}, again: ["n1", "n2"] };
    expect(arriveAt(journey, "sea", { ...result, missed: ["n1"] }).again).toEqual(["n2", "n1"]);
  });

  test("never takes stars away", () => {
    const journey = { stops: { sea: 3 as const }, again: [] };
    expect(arriveAt(journey, "sea", result).stops).toEqual({ sea: 3 });
  });

  test("gives at least one star", () => {
    expect(journeyStars([])).toBe(1);
    expect(journeyStars([1, 1])).toBe(1);
    expect(journeyStars([3, 3, 2])).toBe(3);
  });
});

test("a question counts as missed when the first answer was wrong", () => {
  let game = startAlone({ questions: [ask("a"), ask("b")], age: "middle", most: 2, random });
  const first = game.rounds[0]!;
  game = playAlone(game, { type: "answer", option: 1 - first.answer });
  game = playAlone(game, { type: "answer", option: first.answer });
  game = playAlone(game, { type: "next" });
  game = playAlone(game, { type: "answer", option: game.rounds[1]!.answer });
  expect(missedIn(game)).toEqual([first.question.id]);
});

test("each traveller has a journey for each age", () => {
  expect(journeyKey("young", "lamb")).not.toBe(journeyKey("older", "lamb"));
  expect(journeyKey("young", "lamb")).not.toBe(journeyKey("young", "lion"));
});
