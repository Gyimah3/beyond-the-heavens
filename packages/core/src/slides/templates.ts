import { newSlide } from "./edit";
import type { PresentationSlide, SlideLayout, SlideObject, TableObject } from "./model";
import { isEmpty, paragraphsOf } from "./words";

/** One slide of a template, written so that people can read and translate the file. */
export interface TemplateSlide {
  layout: SlideLayout;
  /** Words that are right for every church. The keys are places on the layout. */
  words?: Record<string, string>;
  /** Examples for a place that is still empty. The church never sees them. */
  hints?: Record<string, string>;
  /** Rows of a table below the title. The first one is the heading. */
  table?: string[][];
  notes?: string;
  /** The points come one after the other. */
  byPoint?: boolean;
}

/** Slides to begin with, for one kind of meeting. */
export interface SlideTemplate {
  id: string;
  name: string;
  about: string;
  /** Designs that suit it. The first one is used unless someone picks another. */
  designs: string[];
  slides: TemplateSlide[];
}

const ROW = 56;
/** The last column has the longest words. */
const LAST_COLUMN = 2;

function makeTable(rows: string[][], id: string): TableObject {
  const count = rows[0]!.length;
  return {
    id,
    kind: "table",
    frame: { x: 60, y: 146, width: 840, height: rows.length * ROW },
    columns: Array.from({ length: count }, (_, index) => (index === count - 1 ? LAST_COLUMN : 1)),
    rows: rows.map((row) => row.map((text) => ({ words: paragraphsOf(text) }))),
    header: true,
    bands: true,
  };
}

function makeSlide(
  { layout, words = {}, hints = {}, table, notes = "", byPoint }: TemplateSlide,
  nextId: () => string,
): PresentationSlide {
  const slide = newSlide(layout, nextId);
  const objects = slide.objects.map((object): SlideObject => {
    const [text, hint] = [words[object.slot!], hints[object.slot!]];
    const hinted = hint ? { ...object, prompt: hint } : object;
    return text && hinted.kind === "box" ? { ...hinted, words: paragraphsOf(text) } : hinted;
  });
  if (table) objects.push(makeTable(table, nextId()));
  const body = byPoint && objects.find(({ slot }) => slot === "body");
  return {
    ...slide,
    objects,
    notes,
    transition: { kind: "fade", time: 0.5 },
    ...(body && { builds: [{ object: body.id, effect: "fade", byPoint: true }] }),
  };
}

export const slidesFromTemplate = ({ slides }: SlideTemplate, nextId: () => string) =>
  slides.map((slide) => makeSlide(slide, nextId));

/** Shows what the slides can look like once someone has written on them. */
export const withExamples = (slides: PresentationSlide[]): PresentationSlide[] =>
  slides.map((slide) => ({
    ...slide,
    objects: slide.objects.map((object) =>
      object.kind === "box" && object.prompt && isEmpty(object.words)
        ? { ...object, words: paragraphsOf(object.prompt) }
        : object,
    ),
  }));
