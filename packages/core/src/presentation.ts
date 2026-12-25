/** How the slides of lessons, and long ago those of a church, are laid out. */
export const layouts = ["title", "points", "picture", "side"] as const;
export type Layout = (typeof layouts)[number];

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
