import { largestFittingSize } from "./fitText";

/** Sizes are tried in steps of a two hundredth, which is finer than anyone can see. */
const STEPS = 200;
const SMALLEST = 10;
/** Lines stay whole when their letters can be at least this share of the size with breaks. */
const KEEP_LINES_FROM = 0.7;

export interface Fitted {
  /** 1 is the size that was asked for. */
  size: number;
  /** Every line stays on one line. */
  keepLines: boolean;
}

/**
 * The same words in the same room always need the same size, because a page is always laid out at
 * one size. So a slide that is shown in the list, in the editor and live is measured only once.
 */
const known = new Map<string, Fitted>();
const MOST_KNOWN = 3000;

export function fitWords(element: HTMLElement, key: string, isNeat: boolean): Fitted {
  const found = known.get(key);
  if (found) return found;
  const fitted = measure(element, isNeat);
  if (known.size >= MOST_KNOWN) known.clear();
  known.set(key, fitted);
  return fitted;
}

function measure(element: HTMLElement, isNeat: boolean): Fitted {
  const parent = element.parentElement!;
  const style = getComputedStyle(parent);
  const space = (name: "Top" | "Bottom" | "Left" | "Right") => parseFloat(style[`padding${name}`]);
  const height = parent.clientHeight - space("Top") - space("Bottom");
  const width = parent.clientWidth - space("Left") - space("Right");
  const largest = (keepLines: boolean) => {
    element.dataset["whole"] = `${keepLines}`;
    const fits = (steps: number) => {
      element.style.setProperty("--fit", `${steps / STEPS}`);
      // scrollWidth is a whole number, so compare it with the width rounded up.
      return element.offsetHeight <= height + 1 && element.scrollWidth <= Math.ceil(width);
    };
    // Most words fit at once.
    return fits(STEPS) ? STEPS : largestFittingSize(SMALLEST, STEPS, fits);
  };
  const wrapped = largest(false);
  if (!isNeat) return { size: wrapped / STEPS, keepLines: false };
  // A line that breaks leaves one word alone. Slightly smaller letters look better.
  const whole = largest(true);
  const keepLines = whole >= wrapped * KEEP_LINES_FROM;
  return { size: (keepLines ? whole : wrapped) / STEPS, keepLines };
}
