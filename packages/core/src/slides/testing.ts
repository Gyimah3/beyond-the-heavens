import type { BoxObject, PresentationSlide, SlideObject } from "./model";
import { paragraphsOf } from "./words";

/** Short ways to write slides in tests. */
export const box = (id: string, text = "", part: Partial<BoxObject> = {}): BoxObject => ({
  id,
  kind: "box",
  shape: "rectangle",
  frame: { x: 0, y: 0, width: 100, height: 50 },
  words: paragraphsOf(text),
  ...part,
});

export const inSlot = (id: string, slot: string, text = ""): BoxObject => {
  const { frame: _frame, ...rest } = box(id, text, { slot });
  return rest;
};

export const slideWith = (
  objects: SlideObject[],
  part: Partial<PresentationSlide> = {},
): PresentationSlide => ({ id: "s", layout: "content", objects, notes: "", ...part });

export function counter(prefix = "n"): () => string {
  let count = 0;
  return () => `${prefix}${(count += 1)}`;
}
