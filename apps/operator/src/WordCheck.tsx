import { useLayoutEffect, useRef } from "react";
import type { Slide } from "@bth/core";
import { Screen } from "@bth/ui";

/** Measured at one size, so the answer does not depend on the window. */
const HEIGHT = 540;
/** The smallest letters that the back row can read, as a share of the screen's height. */
const SMALLEST = 0.044;

interface WordCheckProps {
  slides: Slide[];
  /** Tells whether some words became too small to read. */
  onChecked: (isTooSmall: boolean) => void;
}

/** Draws slides where nobody sees them, because only drawn words tell how small they become. */
export function WordCheck({ slides, onChecked }: WordCheckProps) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const sizes = [...(ref.current?.querySelectorAll<HTMLElement>(".screen-text") ?? [])].map(
      (words) => parseFloat(getComputedStyle(words).fontSize),
    );
    onChecked(sizes.some((size) => size < HEIGHT * SMALLEST));
  });
  return (
    <div className="word-check" ref={ref} aria-hidden="true">
      {slides.map(({ image: _image, video: _video, ...slide }) => (
        <div key={slide.id}>
          <Screen slide={slide} still />
        </div>
      ))}
    </div>
  );
}
