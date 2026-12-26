import type { Age } from "./lesson";
import type { AloneGame, Stars } from "./play";
import { shuffle } from "./quiz";
import type { QuizQuestion } from "./quiz";

/** A child chooses an animal instead of giving a name, so nothing about the child is kept. */
export const travellers = [
  "lion",
  "lamb",
  "bear",
  "fox",
  "frog",
  "donkey",
  "dove",
  "fish",
] as const;
export type Traveller = (typeof travellers)[number];

/** How far one traveller came on the way through the stories of the Bible. */
export interface Journey {
  /** The most stars at each story that was finished, by its id. */
  stops: Record<string, Stars>;
  /** Questions that were missed and come back later, the oldest first. */
  again: string[];
}

/** By `journeyKey`. */
export type Journeys = Record<string, Journey>;

/** What a child did at one stop. */
export interface StopResult {
  stars: Stars[];
  /** The ids of the questions. */
  asked: string[];
  missed: string[];
}

export const newJourney: Journey = { stops: {}, again: [] };

const STORY_QUESTIONS = 4;
const OLD_QUESTIONS = 2;

export const journeyKey = (age: Age, traveller: Traveller) => `${age}:${traveller}`;

/** The first story that is not finished. Null when the whole way is done. */
export const nextStop = ({ stops }: Journey, stories: string[]): string | null =>
  stories.find((id) => stops[id] === undefined) ?? null;

interface StopQuestions {
  story: QuizQuestion[];
  /** Every question a missed one can be found in. */
  all: QuizQuestion[];
  journey: Journey;
  age: Age;
  /** From 0 up to 1, like Math.random. */
  random: () => number;
}

/** Some questions about the story, and a few that this child missed before. */
export function journeyQuestions(options: StopQuestions): QuizQuestion[] {
  const { story, all, journey, age, random } = options;
  // Putting things in order is a game of its own.
  const fits = ({ ages, kind }: QuizQuestion) => ages.includes(age) && kind !== "order";
  const old = journey.again
    .flatMap((id) => all.find((question) => question.id === id && fits(question)) ?? [])
    .slice(0, OLD_QUESTIONS);
  const fresh = story.filter((one) => fits(one) && !old.some(({ id }) => id === one.id));
  return [...shuffle(fresh, random).slice(0, STORY_QUESTIONS), ...old];
}

/** The questions whose first answer was wrong. */
export const missedIn = ({ rounds, stars }: AloneGame): string[] =>
  rounds.filter((_, at) => (stars[at] ?? 3) < 3).map(({ question }) => question.id);

export function journeyStars(stars: Stars[]): Stars {
  const sum = stars.reduce<number>((total, one) => total + one, 0);
  return Math.max(1, Math.round(sum / Math.max(1, stars.length))) as Stars;
}

export function arriveAt(journey: Journey, story: string, result: StopResult): Journey {
  const { asked, missed } = result;
  const stars = Math.max(journey.stops[story] ?? 1, journeyStars(result.stars)) as Stars;
  return {
    stops: { ...journey.stops, [story]: stars },
    again: [...journey.again.filter((id) => !asked.includes(id)), ...missed],
  };
}
