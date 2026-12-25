import { useRef, useState } from "react";

/** Saves every change at once, and knows when the last one is safe. */
export function useSaving<Kept>(save: (kept: Kept) => Promise<void>, onNotSaved: () => void) {
  const [isSaved, setIsSaved] = useState(true);
  const latest = useRef(0);
  const keep = (kept: Kept) => {
    setIsSaved(false);
    const turn = (latest.current += 1);
    save(kept).then(() => {
      if (turn === latest.current) setIsSaved(true);
    }, onNotSaved);
  };
  return { isSaved, keep };
}
