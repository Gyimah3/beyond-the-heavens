import { useLayoutEffect, useRef } from "react";
import type { LiveState, Slide } from "@bth/core";
import { en } from "./en";
import { largestFittingSize } from "./fitText";
import { Mark } from "./Mark";
import "./screen.css";

const SMALLEST_TEXT = 1;
/** Largest text, as a share of the screen's height. */
const LARGEST_TEXT = 0.14;

interface ScreenProps {
  slide: Slide | null;
  cover?: LiveState["cover"];
  textHidden?: boolean;
}

/** What the congregation sees. The operator's Preview and Live boxes use it too. */
export function Screen({ slide, cover = "none", textHidden = false }: ScreenProps) {
  return (
    <div className="screen">
      {cover === "logo" && (
        <div className="screen-logo">
          <Mark />
          <span>{en.suiteName}</span>
        </div>
      )}
      {cover === "none" && slide && (
        <div
          className="screen-slide"
          data-testid="slide"
          style={{ backgroundColor: slide.background }}
        >
          {!textHidden && <FittedText key={slide.text} text={slide.text} />}
        </div>
      )}
    </div>
  );
}

/** Give it the text as its key, so new text is measured again. */
function FittedText({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const parent = element?.parentElement;
    if (!element || !parent) return undefined;
    const fit = () => {
      const style = getComputedStyle(parent);
      const width =
        parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const height =
        parent.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const largest = Math.max(SMALLEST_TEXT, Math.floor(parent.clientHeight * LARGEST_TEXT));
      const size = largestFittingSize(SMALLEST_TEXT, largest, (candidate) => {
        element.style.fontSize = `${candidate}px`;
        // scrollWidth is a whole number, so compare it with the width rounded up.
        return element.scrollWidth <= Math.ceil(width) && element.offsetHeight <= height;
      });
      element.style.fontSize = `${size}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(parent);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className="screen-text" data-testid="slide-text">
      {text}
    </div>
  );
}
