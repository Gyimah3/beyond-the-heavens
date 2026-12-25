import { isPoint, withoutPoint } from "../presentation";
import type { Layout } from "../presentation";
import { newSlide } from "./edit";
import type { BoxObject, Frame, PresentationSlide, SlideLayout, SlideObject } from "./model";

/** A slide as it was saved when there were four fixed layouts and no canvas. */
export interface OldSlide {
  id: string;
  layout: Layout;
  heading: string;
  text: string;
  picture?: string;
}

const nameOf: Record<Layout, SlideLayout> = {
  title: "title",
  points: "content",
  picture: "picture",
  side: "side",
};

const HEIGHT = 540;
/** The largest letters of heading and words, as parts of the height. */
const sizes: Record<Layout, [number, number]> = {
  title: [0.17, 0.075],
  points: [0.105, 0.08],
  picture: [0.06, 0.06],
  side: [0.095, 0.07],
};
/** Lines were 1.3 times as high as their letters. Now 1.2 is usual. */
const SPACING = 1.3 / 1.2;
const [TOP, WHOLE, GAP] = [43.2, 453.6, 21.6];

/**
 * Makes a slide that looks the same as before. Words and pictures that the old layout did not show
 * are kept as hidden objects.
 */
export function fromOldSlide(old: OldSlide): PresentationSlide {
  const { id, layout, heading, text, picture } = old;
  let count = 0;
  const nextId = () => `${id.slice(0, 80)}-${(count += 1)}`;
  const hasHeading = heading.trim() !== "";
  const hasText = text.trim() !== "";
  if (!hasHeading && !hasText && !picture) {
    return { ...newSlide(nameOf[layout], nextId), id };
  }
  const [headingSize, textSize] = sizes[layout].map((part) => part * HEIGHT) as [number, number];
  const isSide = layout === "side";
  const across = isSide ? { x: 518.4, width: 393.6 } : { x: 67.2, width: 825.6 };
  const whole: Frame = { ...across, y: TOP, height: WHOLE };
  const upper = (WHOLE - GAP) * (layout === "title" ? 0.6 : 0.25);
  const hasPoints = text.split("\n").some(isPoint);
  const words = (slot: string, content: string, frame: Frame, part: Partial<BoxObject>) => {
    const isList = (line: string) => slot !== "title" && isPoint(line);
    const object: BoxObject = {
      id: nextId(),
      kind: "box",
      shape: "rectangle",
      slot,
      frame,
      fit: "neat",
      inset: [0, 0, 0, 0],
      words: content.split("\n").map((line) => ({
        list: isList(line) ? "bullet" : "none",
        spacing: SPACING,
        runs: [{ text: isList(line) ? withoutPoint(line) : line, color: "text" }],
      })),
      ...part,
    };
    return object;
  };
  const drawPicture = (frame: Frame, fit: "cover" | "contain"): SlideObject => ({
    id: nextId(),
    kind: "picture",
    slot: "picture",
    frame,
    fit,
    ...(picture && { picture }),
  });

  const objects: SlideObject[] = [];
  if (isSide) objects.push(drawPicture({ x: 0, y: 0, width: 480, height: HEIGHT }, "cover"));
  if (layout === "picture") {
    const height = hasText ? HEIGHT * 0.83 : HEIGHT;
    objects.push(drawPicture({ x: 0, y: 0, width: 960, height }, "contain"));
  }
  if (hasHeading && layout !== "picture") {
    const frame = hasText ? { ...whole, height: upper } : whole;
    objects.push(
      words("title", heading, frame, {
        size: headingSize,
        // Alone, words were at the top whatever the look said.
        anchor: !hasText ? "top" : layout === "title" ? "bottom" : "middle",
        align: hasPoints && layout !== "title" ? "start" : "look",
      }),
    );
  }
  if (hasText) {
    const slot = { title: "subtitle", points: "body", side: "body", picture: "caption" }[layout];
    const below = { ...across, y: TOP + upper + GAP, height: WHOLE - upper - GAP };
    const caption = { x: 48, y: 453.6, width: 864, height: 75.6 };
    objects.push(
      words(slot, text, layout === "picture" ? caption : hasHeading ? below : whole, {
        size: textSize,
        anchor: layout === "picture" ? "middle" : "top",
        align: hasPoints ? "start" : "look",
      }),
    );
  }
  if (hasHeading && layout === "picture") {
    const { slot: _slot, ...free } = words("title", heading, whole, {});
    objects.push({ ...free, hidden: true });
  }
  if (picture && !isSide && layout !== "picture") {
    const { slot: _slot, ...free } = drawPicture(
      { x: 280, y: 120, width: 400, height: 300 },
      "contain",
    );
    objects.push({ ...free, hidden: true } as SlideObject);
  }
  return { id, layout: nameOf[layout], objects, notes: "" };
}
