/** Largest whole size from min to max for which `fits` is true, or min when none is. */
export function largestFittingSize(
  min: number,
  max: number,
  fits: (size: number) => boolean,
): number {
  let best = min;
  let low = min;
  let high = max;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (fits(middle)) {
      best = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return best;
}
