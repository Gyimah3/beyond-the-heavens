import { useState } from "react";

const KEY = "cards";
export const LARGEST_CARDS = 5;
const usual = 2;

/** From 1, the most slides at once, to 5, the largest words. Every computer keeps its own. */
export function useCardSize(): [number, (size: number) => void] {
  const [size, setSize] = useState(() => {
    const kept = Number(localStorage.getItem(KEY));
    return Number.isInteger(kept) && kept >= 1 && kept <= LARGEST_CARDS ? kept : usual;
  });
  return [
    size,
    (next) => {
      setSize(next);
      localStorage.setItem(KEY, String(next));
    },
  ];
}
