import type { Slide } from "./live";
import type { Look } from "./theme";

export const layouts = ["title", "points", "picture", "side"] as const;
export type Layout = (typeof layouts)[number];

export interface PresentationSlide {
  id: string;
  layout: Layout;
  heading: string;
  /** A line that starts with - is a point. */
  text: string;
  picture?: string;
}

/** Slides that a church makes itself, such as a sermon or the announcements. */
export interface Presentation {
  id: string;
  title: string;
  slides: PresentationSlide[];
  /** The theme of these slides, when it is not the one of the church. */
  theme?: string;
}

export interface PresentationResult {
  id: string;
  title: string;
  /** How many slides it has. */
  count: number;
  /** The words that match the search. */
  line: string;
}

export const presentationItemId = (id: string) => `slides:${id}`;

const POINT = /^\s*[-*•]\s+/;
export const isPoint = (line: string) => POINT.test(line);
export const withoutPoint = (line: string) => line.replace(POINT, "");

/** One slide for each, also when it is empty, so that both lists have the same places. */
export function presentationSlides({ slides }: Presentation, look: Look): Slide[] {
  return slides.map(({ id, layout, heading, text, picture }) => ({
    id,
    text,
    look,
    layout,
    ...(layout !== "picture" && heading.trim() !== "" && { heading }),
    ...((layout === "picture" || layout === "side") && picture && { image: picture }),
  }));
}

export function slideName({ heading, text }: Pick<PresentationSlide, "heading" | "text">): string {
  const first = text.split("\n").find((line) => line.trim() !== "") ?? "";
  return heading.trim() || withoutPoint(first).trim();
}

export function copySlide(presentation: Presentation, id: string, newId: string): Presentation {
  const at = presentation.slides.findIndex((slide) => slide.id === id);
  const slide = presentation.slides[at];
  if (!slide) return presentation;
  const slides = presentation.slides.toSpliced(at + 1, 0, { ...slide, id: newId });
  return { ...presentation, slides };
}
