/* eslint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-to-interactive-role, jsx-a11y/click-events-have-key-events --
   a combobox as in the ARIA guide: the keys belong to the search box, and a datalist has no room for the line that matched */
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type { BibleInfo, BibleResult } from "@bth/core";
import type { OperatorBridge } from "@bth/protocol";
import { en } from "@bth/ui";
import { mergeResults } from "./mergeResults";
import type { Found } from "./mergeResults";
import { songNumbers } from "./songNumbers";

export type Only = "all" | "songs" | "bible" | "slides";
const kinds: Only[] = ["all", "songs", "bible", "slides"];

interface SearchProps {
  bridge: OperatorBridge;
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQuery: (query: string) => void;
  only: Only;
  onOnly: (only: Only) => void;
  bibles: BibleInfo[];
  bible: string;
  onBible: (id: string) => void;
  /** The song or verse in the Preview. */
  openId: string | null;
  /** Changes when songs change, so the list is read again. */
  version: number;
  showResults: boolean;
  onSearch: () => void;
  onOpen: (id: string) => void;
  onOpenVerse: (verse: BibleResult) => void;
  onOpenSlides: (id: string) => void;
  onGoLive: () => void;
  onMoveSlide: (type: "next" | "previous") => void;
  onProblem: () => void;
}

/** The one search box, and what it finds. Everything works from the keyboard. */
export function Library(props: SearchProps) {
  const { bridge, inputRef, query, only, bible, openId, version, showResults, onProblem } = props;
  const short = props.bibles.find(({ id }) => id === bible)?.short;
  const [results, setResults] = useState<Found[] | null>(null);
  const [marked, setMarked] = useState(0);
  const latest = useRef<Promise<Found[]>>(Promise.resolve([]));
  const list = useRef<HTMLUListElement>(null);

  const reportProblem = useRef(onProblem);
  useEffect(() => {
    reportProblem.current = onProblem;
  });

  useEffect(() => {
    const wants = (kind: Only) => only === "all" || only === kind;
    const isEmpty = query.trim() === "";
    const request = Promise.all([
      wants("songs") ? bridge.searchSongs(query) : [],
      wants("bible") && !isEmpty ? bridge.searchBible(bible, query) : [],
      only === "slides" || (wants("slides") && !isEmpty) ? bridge.searchPresentations(query) : [],
    ]).then(([songs, verses, slides]) => mergeResults(query, songs, verses, slides));
    latest.current = request;
    request.then(
      (found) => {
        if (latest.current === request) setResults(found);
      },
      () => reportProblem.current(),
    );
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- a new version means other songs
  }, [bridge, query, only, bible, version]);

  useEffect(() => {
    if (results?.[marked]) list.current?.children[marked]?.scrollIntoView({ block: "nearest" });
  }, [marked, results]);

  const open = (found: Found) => {
    if (found.kind === "song") props.onOpen(found.id);
    else if (found.kind === "slides") props.onOpenSlides(found.id);
    else props.onOpenVerse(found);
  };

  /** Waits for the search, so fast typing and Enter never opens what was found before. */
  const choose = async () => {
    const found = (await latest.current.catch(() => []))[marked];
    if (!found) return;
    if (found.id !== openId) {
      open(found);
      return;
    }
    props.onGoLive();
    inputRef.current?.blur();
  };

  const move = (step: number) => {
    const last = (results?.length ?? 0) - 1;
    setMarked(Math.max(0, Math.min(last, marked + step)));
  };

  const none = {
    all: en.nothingFound,
    songs: en.noSongs,
    slides: en.noSlides,
    bible: query.trim() === "" ? en.bibleHint : en.noVerses,
  }[only];

  // The same number is another hymn in another hymnal, so say which one this is.
  const typedNumber = /^\d+[a-z]?$/i.test(query.trim());
  const hymnals = new Set(
    typedNumber
      ? results?.flatMap((found) =>
          found.kind === "song" ? found.numbers.map(({ hymnal }) => hymnal) : [],
        )
      : [],
  );

  return (
    <>
      <input
        ref={inputRef}
        type="search"
        aria-label={en.search}
        placeholder={en.searchHint}
        aria-controls="results"
        aria-activedescendant={showResults && results?.[marked] ? `result-${marked}` : undefined}
        role="combobox"
        aria-expanded={showResults}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          setMarked(0);
          props.onQuery(event.target.value);
          props.onSearch();
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const actions: Record<string, () => void> = {
            ArrowDown: () => move(1),
            ArrowUp: () => move(-1),
            // Clickers send these. They must move the slides, whatever has the cursor.
            PageDown: () => event.repeat || props.onMoveSlide("next"),
            PageUp: () => event.repeat || props.onMoveSlide("previous"),
            Escape: () => event.currentTarget.blur(),
            Enter: () => {
              if (!event.repeat) void choose();
            },
          };
          const action = actions[event.key];
          if (!action) return;
          event.preventDefault();
          if (showResults || event.key === "Escape" || event.key.startsWith("Page")) action();
          else props.onSearch();
        }}
      />
      {showResults && (
        <div className="narrow">
          {kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-label={en.only[kind]}
              title={en.only[kind]}
              aria-pressed={only === kind}
              onClick={() => {
                setMarked(0);
                props.onOnly(kind);
              }}
            >
              {en.onlyShort[kind]}
            </button>
          ))}
          {(only === "all" || only === "bible") && (
            <select
              aria-label={en.bibleVersion}
              value={bible}
              onChange={(event) => props.onBible(event.target.value)}
            >
              {props.bibles.map(({ id, name, short: letters }) => (
                <option key={id} value={id}>
                  {en.version(letters, name)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {showResults && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- lets the keyboard scroll it
        <div className="results" tabIndex={0}>
          {results?.length === 0 && <output>{none}</output>}
          {hymnals.size > 0 && <p>{en.numbersFrom([...hymnals].join(", "))}</p>}
          <ul id="results" ref={list} role="listbox" aria-label={en.onlyShort[only]}>
            {results?.map((found, position) => (
              <li
                key={found.id}
                id={`result-${position}`}
                role="option"
                aria-selected={found.id === openId}
                data-marked={position === marked}
                onClick={() => {
                  setMarked(position);
                  open(found);
                }}
                onDoubleClick={() => found.id === openId && props.onGoLive()}
              >
                <b>{found.title}</b>
                <span>{found.line}</span>
                {found.kind === "slides" && <small>{en.slideCount(found.count)}</small>}
                {found.kind === "verse" && <small>{short}</small>}
                {found.kind === "song" && found.numbers.length > 0 && (
                  <small>{songNumbers(found.numbers)}</small>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
