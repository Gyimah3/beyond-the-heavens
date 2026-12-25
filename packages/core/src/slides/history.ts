export interface History<State> {
  past: State[];
  now: State;
  future: State[];
  /** What the last change was, and when, so that typing a word is one step. */
  last: { what: string; time: number } | null;
}

const MOST_STEPS = 200;
/** After a pause this long, the next letter is a new step. */
const PAUSE = 1000;

export const startHistory = <State>(now: State): History<State> => ({
  past: [],
  now,
  future: [],
  last: null,
});

/** Changes with the same `what`, soon after each other, are undone together. */
export function record<State>(
  history: History<State>,
  next: State,
  time: number,
  what = "",
): History<State> {
  const { past, now, last } = history;
  if (next === now) return history;
  const goesOn = what !== "" && last?.what === what && time - last.time < PAUSE;
  return {
    past: goesOn ? past : [...past, now].slice(-MOST_STEPS),
    now: next,
    future: [],
    last: { what, time },
  };
}

/** Changes the present without a step, for things that nobody would want to undo. */
export const amend = <State>(history: History<State>, now: State): History<State> => ({
  ...history,
  now,
});

export function undo<State>(history: History<State>): History<State> {
  const { past, now, future } = history;
  if (past.length === 0) return history;
  return { past: past.slice(0, -1), now: past.at(-1)!, future: [now, ...future], last: null };
}

export function redo<State>(history: History<State>): History<State> {
  const { past, now, future } = history;
  const [next, ...rest] = future;
  if (next === undefined) return history;
  return { past: [...past, now], now: next, future: rest, last: null };
}
