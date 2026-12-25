import { useEffect, useMemo, useState } from "react";
import { presentationSlides } from "@bth/core";
import { Screen } from "@bth/ui";
import type { Editor } from "./useEditor";

/** Plays the change from the slide before to this one, drawn as the church will see it. */
export function TransitionPreview({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const { doc, design, state } = editor;
  const [isNext, setIsNext] = useState(false);
  const slides = useMemo(() => {
    const at = doc.slides.findIndex(({ id }) => id === state.slide);
    const pair = doc.slides.slice(Math.max(at - 1, 0), at + 1);
    const made = presentationSlides({ ...doc, slides: pair }, design);
    const now = made.at(-1)!;
    // The first slide of all comes after an empty screen.
    const empty = { ...now, id: "before", page: { ...now.page!, objects: [] } };
    return [made.length > 1 ? made[0]! : empty, now] as const;
  }, [doc, design, state.slide]);
  const time = slides[1].page?.transition?.time ?? 0.7;
  useEffect(() => {
    const start = setTimeout(() => setIsNext(true), 250);
    const end = setTimeout(onDone, 250 + time * 1000 + 350);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [time, onDone]);
  return (
    <div className="transition-preview" aria-hidden="true">
      <div style={{ aspectRatio: `${editor.size.width} / ${editor.size.height}` }}>
        <Screen slide={slides[isNext ? 1 : 0]} step={Infinity} />
      </div>
    </div>
  );
}
