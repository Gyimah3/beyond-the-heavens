import type { Layout } from "./presentation";
import type { QuizBoard } from "./quiz";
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
  /** Only slides that a church made and lessons have these. */
  layout?: Layout | "cover" | "story";
  heading?: string;
  /** A picture that belongs to the message, not to the background. */
  image?: string;
  /** A quiz, which draws the whole screen itself. */
  board?: QuizBoard;
}

export interface Deck {
  itemId: string;
  kind: string;
  title: string;
  slides: Slide[];
}

export interface LiveState {
  deck: Deck | null;
  index: number;
  cover: "none" | "black" | "logo";
  textHidden: boolean;
  /** The church's own logo, or null for ours. */
  logo: string | null;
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
  | { type: "logo"; picture?: string };

export const initialLiveState: LiveState = {
  deck: null,
  index: 0,
  cover: "none",
  textHidden: false,
  logo: null,
  revision: 0,
};

/** Returns the same object when the command changes nothing. */
export function applyCommand(state: LiveState, command: LiveCommand): LiveState {
  const change = (part: Partial<LiveState>): LiveState => ({
    ...state,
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
      return change({ deck, index, cover: "none", textHidden: false });
    }
    case "update": {
      const { deck } = command;
      if (state.deck?.itemId !== deck.itemId || deck.slides.length === 0) return state;
      const index = Math.min(state.index, deck.slides.length - 1);
      return change({ deck: structuredClone(deck), index });
    }
    case "next":
      return state.deck !== null && state.index < state.deck.slides.length - 1
        ? change({ index: state.index + 1 })
        : state;
    case "previous":
      return state.index > 0 ? change({ index: state.index - 1 }) : state;
    case "black":
      return change({ cover: state.cover === "black" ? "none" : "black" });
    case "logo":
      // Turning it off keeps the picture, so the logo does not change on its way out.
      return state.cover === "logo"
        ? change({ cover: "none" })
        : change({ cover: "logo", logo: command.picture ?? null });
    case "clear":
      return change({ textHidden: !state.textHidden });
  }
}

export function currentSlide(state: LiveState): Slide | null {
  return state.deck?.slides[state.index] ?? null;
}
