/* eslint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-to-interactive-role, jsx-a11y/click-events-have-key-events --
   a combobox as in the ARIA guide, like the search box above it */
import { useEffect, useRef, useState } from "react";
import type { ServiceContent } from "@bth/core";
import type { OperatorBridge } from "@bth/protocol";
import { en } from "@bth/ui";
import type { Found } from "./mergeResults";
import { sayNumberNote, songNumbers } from "./songNumbers";
import { useFound } from "./useFound";

export interface PartSearchProps {
  bridge: OperatorBridge;
  bible: string;
  version: number;
  /** The hymnal that this church sings from. */
  ownHymnal: string | undefined;
  /** The part that gets what is chosen. */
  name: string;
  isFilled: boolean;
  /** Goes up with each click that asks for the cursor. Zero leaves the keys to the slides. */
  clicks: number;
  onChoose: (content: ServiceContent) => void;
  onMoveSlide: (type: "next" | "previous") => void;
  onProblem: () => void;
}

/** More would hide the rest of the service. The search above the service shows all. */
const MOST = 6;

/** Finds what one part of a service shows, right where the part is. */
export function PartSearch(props: PartSearchProps) {
  const { bridge, bible, version, onProblem, clicks } = props;
  const [query, setQuery] = useState("");
  const [marked, setMarked] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const { results, latest } = useFound({
    ...{ bridge, query, bible, version, onProblem },
    only: "all",
  });
  const typed = query.trim();
  const note = results && sayNumberNote(query, results, props.ownHymnal);
  const shown = typed === "" ? [] : (results ?? []).slice(0, MOST);

  useEffect(() => {
    if (clicks > 0) box.current?.focus({ preventScroll: true });
  }, [clicks]);
  const isSearching = typed !== "";
  const wasSearching = useRef(false);
  // What is found comes below the box, so the box goes to the top. Afterwards the part comes back.
  useEffect(() => {
    if (isSearching) box.current?.scrollIntoView({ block: "start" });
    else if (wasSearching.current) {
      box.current?.closest("li")?.querySelector(".part")?.scrollIntoView({ block: "center" });
    }
    wasSearching.current = isSearching;
  }, [isSearching]);
  useEffect(() => {
    if (results) list.current?.children[marked]?.scrollIntoView({ block: "nearest" });
  }, [marked, results]);

  const choose = (found: Found | undefined) => {
    setQuery("");
    setMarked(0);
    // Then the arrows and Enter belong to the slides again.
    box.current?.blur();
    props.onChoose(found ? contentOf(found, bible) : wordsAsContent(typed));
  };
  const chooseMarked = async () => {
    if (typed === "") return;
    choose((await latest.current.catch(() => [])).slice(0, MOST)[marked]);
  };
  const move = (step: number) => setMarked(Math.max(0, Math.min(shown.length, marked + step)));

  return (
    <div className="part-search">
      <input
        ref={box}
        type="search"
        role="combobox"
        aria-label={en.whatPartShows(props.name)}
        placeholder={props.isFilled ? en.partSearchAgain : en.partSearchHint}
        aria-controls="part-results"
        aria-expanded={typed !== ""}
        aria-autocomplete="list"
        aria-activedescendant={typed === "" ? undefined : `part-result-${marked}`}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          setMarked(0);
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const actions: Record<string, () => void> = {
            ArrowDown: () => move(1),
            ArrowUp: () => move(-1),
            // Clickers send these. They must move the slides, whatever has the cursor.
            PageDown: () => event.repeat || props.onMoveSlide("next"),
            PageUp: () => event.repeat || props.onMoveSlide("previous"),
            Escape: () => {
              setQuery("");
              event.currentTarget.blur();
            },
            Enter: () => {
              if (!event.repeat) void chooseMarked();
            },
          };
          const action = actions[event.key];
          if (!action) return;
          event.preventDefault();
          action();
        }}
      />
      {typed !== "" && results && (
        <div className="results">
          {note && <p>{note}</p>}
          <ul id="part-results" ref={list} role="listbox" aria-label={en.whatPartShows(props.name)}>
            {shown.map((found, position) => (
              <li
                key={found.id}
                id={`part-result-${position}`}
                role="option"
                aria-selected={position === marked}
                data-marked={position === marked}
                onClick={() => choose(found)}
              >
                <b>{found.title}</b>
                <span>{found.line}</span>
                {found.kind === "song" && found.numbers.length > 0 && (
                  <small>{songNumbers(found.numbers)}</small>
                )}
              </li>
            ))}
            <li
              id={`part-result-${shown.length}`}
              role="option"
              aria-selected={marked === shown.length}
              data-marked={marked === shown.length}
              onClick={() => choose(undefined)}
            >
              <b>{en.showTheseWords}</b>
              <span>{typed}</span>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

function contentOf(found: Found, bible: string): ServiceContent {
  const { id, title } = found;
  if (found.kind === "song") return { kind: "song", song: id, title };
  if (found.kind === "slides") return { kind: "slides", slides: id, title };
  const { book, chapter, verse } = found;
  return { kind: "bible", bible, book, chapter, verse, title };
}

const wordsAsContent = (text: string): ServiceContent => ({
  kind: "text",
  text,
  title: text.slice(0, 80),
});
