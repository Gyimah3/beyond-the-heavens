import type { Layout } from "./presentation";
import type { QuizBoard } from "./quiz";
import type { Page } from "./slides/page";
import type { Look } from "./theme";

export interface Slide {
  id: string;
  text: string;
  look: Look;
  /** The part of a song it belongs to, such as v1. */
  section?: string;
  /** A small line at the bottom, for the rights of a song. */
  footer?: string;
  /** Where a verse is from, for the church to read. */
  reference?: string;
  /** The number of the verse, or 22–23 when two are one. */
  verse?: string;
  /** Only lessons have these. */
  layout?: Layout | "cover" | "story";
  heading?: string;
  /** A picture that belongs to the message, not to the background. */
  image?: string;
  /** A video in a lesson. It waits for the teacher, unlike a video that is an image. */
  video?: string;
  /** A sound file that the teacher can play with this slide. */
  sound?: string;
  /** A quiz, which draws the whole screen itself. */
  board?: QuizBoard;
  /** A slide that a church made, with everything in its place. */
  page?: Page;
  /** Next and Previous pass it by. It is shown when someone chooses it. */
  skipped?: true;
}

export interface Deck {
  itemId: string;
  kind: string;
  title: string;
  slides: Slide[];
}

/** Where a video or sound is. It stands still when `since` is null. */
export interface Playing {
  /** Seconds from its start, when it last started or stopped. */
  at: number;
  /** When it last started, as Date.now gives it. */
  since: number | null;
}

export interface LiveState {
  deck: Deck | null;
  index: number;
  /** How many steps of the slide are shown, such as one point after the other. */
  step: number;
  cover: "none" | "black" | "logo";
  textHidden: boolean;
  /** The church's own logo, or null for ours. */
  logo: string | null;
  /** The video or sound of the slide. Null until someone plays it. */
  playing: Playing | null;
  /** Rises with every change, so a screen can ignore state older than what it shows. */
  revision: number;
}

export type LiveCommand =
  | { type: "goLive"; deck: Deck; index: number }
  /** Changes what is live without uncovering the screen. Does nothing when something else is live. */
  | { type: "update"; deck: Deck }
  | { type: "next" }
  | { type: "previous" }
  | { type: "black" }
  | { type: "clear" }
  | { type: "logo"; picture?: string }
  | { type: "play"; now: number }
  | { type: "pause"; now: number }
  /** Back to the start of the video or sound. */
  | { type: "stop" };

export const initialLiveState: LiveState = {
  deck: null,
  index: 0,
  step: 0,
  cover: "none",
  textHidden: false,
  logo: null,
  playing: null,
  revision: 0,
};

/** Returns the same object when the command changes nothing. */
export function applyCommand(state: LiveState, command: LiveCommand): LiveState {
  const change = (part: Partial<LiveState>): LiveState => ({
    ...state,
    // Another slide or a covered screen ends a video or sound. Nobody wants to hear it behind them.
    playing: null,
    ...part,
    revision: state.revision + 1,
  });

  switch (command.type) {
    case "goLive": {
      if (command.deck.slides.length === 0) return state;
      // Copied, so later edits to the item never reach the projector by themselves.
      const deck = structuredClone(command.deck);
      const last = deck.slides.length - 1;
      const index = Math.min(Math.max(Math.trunc(command.index) || 0, 0), last);
      return change({ deck, index, step: 0, cover: "none", textHidden: false });
    }
    case "update": {
      const { deck } = command;
      if (state.deck?.itemId !== deck.itemId || deck.slides.length === 0) return state;
      const shown = currentSlide(state);
      // Slides that a church makes can move. Someone may also have deleted the one that is live.
      const moved = shown?.page ? deck.slides.findIndex(({ id }) => id === shown.id) : -1;
      const index = moved === -1 ? Math.min(state.index, deck.slides.length - 1) : moved;
      const step =
        moved !== -1 || index === state.index
          ? Math.min(state.step, stepsOf(deck.slides[index]))
          : 0;
      return change({ deck: structuredClone(deck), index, step });
    }
    case "next": {
      if (state.step < stepsOf(currentSlide(state))) return change({ step: state.step + 1 });
      const index = nextIndex(state, 1);
      return index === null ? state : change({ index, step: 0 });
    }
    case "previous": {
      if (state.step > 0) return change({ step: state.step - 1 });
      const index = nextIndex(state, -1);
      // The slide before was complete when the church last saw it.
      return index === null ? state : change({ index, step: stepsOf(state.deck!.slides[index]) });
    }
    case "black":
      return change({ cover: state.cover === "black" ? "none" : "black" });
    case "logo":
      // Turning it off keeps the picture, so the logo does not change on its way out.
      return state.cover === "logo"
        ? change({ cover: "none" })
        : change({ cover: "logo", logo: command.picture ?? null });
    case "clear":
      return change({ textHidden: !state.textHidden });
    case "play": {
      const slide = currentSlide(state);
      const canPlay = state.cover === "none" && !state.textHidden && (slide?.video ?? slide?.sound);
      if (!canPlay || state.playing?.since) return state;
      return change({ playing: { at: state.playing?.at ?? 0, since: command.now } });
    }
    case "pause": {
      const { at, since } = state.playing ?? { at: 0, since: null };
      if (since === null) return state;
      return change({ playing: { at: at + Math.max(command.now - since, 0) / 1000, since: null } });
    }
    case "stop":
      return state.playing ? change({ playing: null }) : state;
  }
}

export function currentSlide(state: LiveState): Slide | null {
  return state.deck?.slides[state.index] ?? null;
}

const stepsOf = (slide: Slide | null | undefined) => slide?.page?.steps ?? 0;

/** The slide that Next or Previous leads to, or null at the end. */
export function nextIndex({ deck, index }: Pick<LiveState, "deck" | "index">, by: 1 | -1) {
  const slides = deck?.slides ?? [];
  let next = index + by;
  while (slides[next]?.skipped) next += by;
  return slides[next] ? next : null;
}
