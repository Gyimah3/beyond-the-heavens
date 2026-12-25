import { useEffect, useRef } from "react";
import type { Slide } from "@bth/core";
import { en, Screen } from "@bth/ui";

export interface StripItem {
  id: string;
  /** Null for a page that has nothing to show yet. */
  slide: Slide | null;
  name?: string;
}

interface StripProps {
  label: string;
  items: StripItem[];
  at: number;
  onSelect: (at: number) => void;
}

/** Small pictures of every page. The one that is open stays in sight. */
export function Strip({ label, items, at, onSelect }: StripProps) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const strip = list.current;
    const step = strip?.children[at];
    if (!strip || !(step instanceof HTMLElement)) return;
    // scrollIntoView would also move the page around it.
    strip.scrollLeft = step.offsetLeft - (strip.clientWidth - step.offsetWidth) / 2;
    // The arrow keys move the choice, so the focus goes along.
    if (strip.contains(document.activeElement)) step.querySelector("button")?.focus();
  }, [at]);
  return (
    <ol className="strip" ref={list} aria-label={label}>
      {items.map(({ id, slide, name }, index) => (
        <li key={id}>
          <button type="button" aria-pressed={index === at} onClick={() => onSelect(index)}>
            <i className="spoken">{en.step(index + 1, items.length)}</i>
            <span className="thumbnail" aria-hidden="true" data-empty={slide === null}>
              {slide && <Screen slide={slide} still />}
            </span>
            {name && <small>{name}</small>}
          </button>
        </li>
      ))}
    </ol>
  );
}
