/* eslint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-to-interactive-role, jsx-a11y/click-events-have-key-events --
   a combobox as in the ARIA guide: the keys belong to the search box, and a datalist has no room for the line that matched */
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type { OperatorBridge, SongResult } from "@bth/protocol";
import { en } from "@bth/ui";
import { songNumbers } from "./songNumbers";

interface SearchProps {
  bridge: OperatorBridge;
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQuery: (query: string) => void;
  /** The song in the Preview. */
  openId: string | null;
  /** Changes when songs change, so the list is read again. */
  version: number;
  showResults: boolean;
  onSearch: () => void;
  onOpen: (id: string) => void;
  onGoLive: () => void;
  onMoveSlide: (type: "next" | "previous") => void;
  onProblem: () => void;
}

/** The one search box, and what it finds. Everything works from the keyboard. */
export function Library(props: SearchProps) {
  const { bridge, inputRef, query, openId, version, showResults, onProblem } = props;
  const [results, setResults] = useState<SongResult[] | null>(null);
  const [marked, setMarked] = useState(0);
  const latest = useRef<Promise<SongResult[]>>(Promise.resolve([]));
  const list = useRef<HTMLUListElement>(null);

  const reportProblem = useRef(onProblem);
  useEffect(() => {
    reportProblem.current = onProblem;
  });

  useEffect(() => {
    const request = bridge.searchSongs(query);
    latest.current = request;
    request.then(
      (found) => {
        if (latest.current === request) setResults(found);
      },
      () => reportProblem.current(),
    );
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- a new version means other songs
  }, [bridge, query, version]);

  useEffect(() => {
    if (results?.[marked]) list.current?.children[marked]?.scrollIntoView({ block: "nearest" });
  }, [marked, results]);

  /** Waits for the search, so fast typing and Enter never opens the song from before. */
  const choose = async () => {
    const song = (await latest.current.catch(() => []))[marked];
    if (!song) return;
    if (song.id !== openId) {
      props.onOpen(song.id);
      return;
    }
    props.onGoLive();
    inputRef.current?.blur();
  };

  const move = (step: number) => {
    const last = (results?.length ?? 0) - 1;
    setMarked(Math.max(0, Math.min(last, marked + step)));
  };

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
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- lets the keyboard scroll it
        <div className="results" tabIndex={0}>
          {results?.length === 0 && <output>{en.noSongs}</output>}
          <ul id="results" ref={list} role="listbox" aria-label={en.songs}>
            {results?.map((song, position) => (
              <li
                key={song.id}
                id={`result-${position}`}
                role="option"
                aria-selected={song.id === openId}
                data-marked={position === marked}
                onClick={() => {
                  setMarked(position);
                  props.onOpen(song.id);
                }}
                onDoubleClick={() => song.id === openId && props.onGoLive()}
              >
                <b>{song.title}</b>
                <span>{song.line}</span>
                {song.numbers.length > 0 && <small>{songNumbers(song.numbers)}</small>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
