import { findDesign, presentationSlides } from "./slides";
import type { Presentation } from "./slides";
import { currentSlide, nextIndex } from "./live";
import type { LiveState, Slide } from "./live";
import { findTheme } from "./theme";
import type { Look, Theme } from "./theme";

/** What a screen next to the projector can show. */
export const screenKinds = ["same", "words", "stage", "own"] as const;
export type ScreenKind = (typeof screenKinds)[number];

/** A television next to the projector, such as the one for the choir or in the lobby. */
export interface ExtraScreen {
  id: string;
  name: string;
  shows: ScreenKind;
  /** The theme for the same words with another look. */
  theme?: string;
  /** The slides that it shows by itself. */
  slides?: string;
  /** How long each of its own slides stays. */
  seconds: number;
}

/** Everything a screen needs to draw, besides what is live. */
export type ScreenView =
  | { shows: "same" | "stage" }
  | { shows: "words"; look: Look }
  | { shows: "own"; slides: Slide[]; seconds: number };

/** A line over the slide, such as for a car that is in the way. */
export interface ScreenMessage {
  text: string;
  /** The ids of the screens that show it. */
  on: string[];
}

/** What the projector is called in a list of screens. */
export const FRONT = "front";
export const MOST_SCREENS = 6;
/** Seconds that one of its own slides can stay. */
export const LEAST_TURN = 3;
export const MOST_TURN = 600;
export const LONGEST_MESSAGE = 200;

interface Library {
  themes: Theme[];
  churchTheme: string;
  presentation: Presentation | null;
}

export function viewOf(screen: ExtraScreen, library: Library): ScreenView {
  const { themes, churchTheme, presentation } = library;
  if (screen.shows === "words") {
    return { shows: "words", look: findTheme(themes, screen.theme, churchTheme).look };
  }
  if (screen.shows === "own") {
    const slides = presentation
      ? presentationSlides(presentation, findDesign(presentation, themes, churchTheme))
      : [];
    return {
      shows: "own",
      slides: slides.filter(({ skipped }) => !skipped),
      seconds: screen.seconds,
    };
  }
  return { shows: screen.shows };
}

/** The same words in another look. Slides that someone designed stay as they were made. */
export function inLook(slide: Slide, look: Look): Slide {
  return slide.page || slide.board || slide.layout ? slide : { ...slide, look };
}

/** What the people on the stage see. It does not follow Black or Clear, which are for the church. */
export function stageOf(state: LiveState): { now: Slide | null; next: Slide | null } {
  const next = nextIndex(state, 1);
  return { now: currentSlide(state), next: next === null ? null : state.deck!.slides[next]! };
}

/** All screens count from the same clock, so they and their small pictures change together. */
export function turnAt(now: number, seconds: number, count: number): number {
  return count === 0 ? 0 : Math.floor(now / 1000 / seconds) % count;
}
