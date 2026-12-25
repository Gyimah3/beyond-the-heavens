import { useEffect, useRef } from "react";
import { createBounceFilter } from "./shortcuts";

const isBounce = createBounceFilter();

/**
 * Keys of this page come before those of the app. `run` tells whether it used the key.
 * With `takesAll`, the app gets no extra presses either, as a held key or a worn clicker sends.
 */
export function useKeys(run: (key: string) => boolean, takesAll = false) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, dialog")) return;
      if (target?.closest("button") && (event.key === "Enter" || event.key === " ")) return;
      const isExtra = event.repeat || isBounce(event.key, event.timeStamp);
      if (isExtra ? !takesAll : !latest.current(event.key)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [takesAll]);
}
