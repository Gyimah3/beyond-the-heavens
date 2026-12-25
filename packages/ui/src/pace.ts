/** Slightly less than 1/30 of a second, so that a 60 Hz screen skips exactly every second frame. */
const FRAME = 30;
/** Slower than this on average is not smooth, and leaves too little time for changing slides. */
const TOO_SLOW = 60;
/** Judged after this many frames, or after a second when frames are slow, but never by one. */
const FRAMES_TO_JUDGE = 30;
const FEWEST_FRAMES = 3;
const TIME_TO_JUDGE = 1000;
const SMALLEST_WIDTH = 320;

export interface Pace {
  /** How wide to draw. 0 when this computer is too weak, and the picture should stand still. */
  width: number;
  /** Whether it is time for the next frame. Call it on every animation frame. */
  isDue: (now: number) => boolean;
}

/** Moving backgrounds must never slow down the words, so they adapt to the computer. */
export function createPace(largestWidth: number): Pace {
  let last = -Infinity;
  let gaps: number[] = [];
  const pace: Pace = {
    width: largestWidth,
    isDue: (now) => {
      if (now - last < FRAME) return false;
      if (last !== -Infinity) gaps.push(now - last);
      last = now;
      const time = gaps.reduce((sum, gap) => sum + gap, 0);
      const isLong = gaps.length >= FEWEST_FRAMES && time >= TIME_TO_JUDGE;
      if (gaps.length === FRAMES_TO_JUDGE || isLong) {
        // The middle one, because a window that was hidden or moved leaves one large gap.
        const middle = gaps.toSorted((a, b) => a - b)[Math.floor(gaps.length / 2)]!;
        if (middle > TOO_SLOW) pace.width = pace.width > SMALLEST_WIDTH ? pace.width / 2 : 0;
        gaps = [];
      }
      return true;
    },
  };
  return pace;
}
