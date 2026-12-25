import { useLayoutEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { FontName, LiveState, Slide } from "@bth/core";
import { en } from "./en";
import { largestFittingSize } from "./fitText";
import { Mark } from "./Mark";
import "./screen.css";

const SMALLEST_TEXT = 1;
/** Largest text, as a share of the screen's height. */
const LARGEST_TEXT = 0.14;
/** Lines stay whole when their letters can be at least this share of the size with breaks. */
const KEEP_LINES_FROM = 0.7;

/** Fonts that Windows and macOS have. Linux uses its nearest one. */
const fonts: Record<FontName, string> = {
  clear: '"Avenir Next", "Segoe UI", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  wide: 'Verdana, "DejaVu Sans", sans-serif',
};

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
          style={
            {
              "--glow": slide.glow ?? "transparent",
              backgroundColor: slide.background,
              color: slide.color,
              fontFamily: fonts[slide.font],
            } as CSSProperties
          }
        >
          {!textHidden && <FittedText key={slide.font + slide.text} text={slide.text} />}
          {!textHidden && slide.footer && <small>{slide.footer}</small>}
        </div>
      )}
    </div>
  );
}

/** Give it the text and font as its key, so a change is measured again. */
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
      const largestWith = (whiteSpace: "pre" | "pre-wrap") => {
        element.style.whiteSpace = whiteSpace;
        return largestFittingSize(SMALLEST_TEXT, largest, (candidate) => {
          element.style.fontSize = `${candidate}px`;
          // scrollWidth is a whole number, so compare it with the width rounded up.
          return element.scrollWidth <= Math.ceil(width) && element.offsetHeight <= height;
        });
      };
      // A line that breaks leaves one word alone. Slightly smaller letters look better.
      const wrapped = largestWith("pre-wrap");
      const whole = largestWith("pre");
      const keepLines = whole >= wrapped * KEEP_LINES_FROM;
      element.style.whiteSpace = keepLines ? "pre" : "pre-wrap";
      element.style.fontSize = `${keepLines ? whole : wrapped}px`;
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
