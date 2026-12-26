/* eslint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-to-interactive-role, jsx-a11y/click-events-have-key-events --
   a combobox as in the ARIA guide, like the search box above it */
import { useEffect, useRef, useState } from "react";
import { fold } from "@bth/core";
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
  /** The words of the part when it shows a message. */
  message: string | null;
  /** Goes up with each click that asks for the cursor. Zero leaves the cursor alone. */
  clicks: number;
  onChoose: (content: ServiceContent) => void;
  onProblem: () => void;
}

/** More would hide the rest of the service. The search above the service shows all. */
const MOST = 6;

/** From this many words on, someone may be writing a message instead of searching. */
const MANY_WORDS = 5;

const simple = (text: string) =>
  fold(text)
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/** What Enter takes when nobody chose. -1 is nothing, because the church must not get a guess. */
function firstChoice(found: Found[], typed: string): number {
  const top = found[0];
  if (!top) return -1;
  const wanted = simple(typed);
  if (wanted.split(" ").length < MANY_WORDS) return 0;
  if ([top.title, top.line].some((text) => simple(text).includes(wanted))) return 0;
  // Such as 1 corinthians 13 4 to 7.
  const [book = ""] = wanted.match(/\p{L}+/u) ?? [];
  const isPlace = top.kind === "verse" && /^(\d )?\p{L}+ \d/u.test(wanted);
  return isPlace && simple(top.title).replace(/^\d /, "").startsWith(book.slice(0, 2)) ? 0 : -1;
}

/** Finds what one part of a service shows, right where the part is. */
export function PartSearch(props: PartSearchProps) {
  const { bridge, bible, version, onProblem, clicks } = props;
  const [query, setQuery] = useState("");
  const [moved, setMoved] = useState<number | null>(null);
  /** The message that is being written, or null. */
  const [writing, setWriting] = useState<string | null>(null);
  const paper = useRef<HTMLTextAreaElement>(null);
  const isWriting = writing !== null;
  const box = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const { results, latest } = useFound({
    ...{ bridge, query, bible, version, onProblem },
    only: "all",
  });
  const typed = query.trim();
  const note = results && sayNumberNote(query, results, props.ownHymnal);
  const shown = typed === "" ? [] : (results ?? []).slice(0, MOST);
  const marked = moved ?? firstChoice(shown, typed);

  useEffect(() => {
    if (!isWriting) return;
    paper.current?.focus();
    paper.current?.form?.scrollIntoView({ block: "nearest" });
  }, [isWriting]);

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
    setMoved(null);
    // Then the arrows and Enter belong to the slides again.
    box.current?.blur();
    props.onChoose(found ? contentOf(found, bible) : wordsAsContent(typed));
  };
  const chooseMarked = async () => {
    if (typed === "") return;
    const found = (await latest.current.catch(() => [])).slice(0, MOST);
    const chosen = moved ?? firstChoice(found, typed);
    if (chosen >= 0) choose(found[chosen]);
  };
  const move = (step: number) => setMoved(Math.max(0, Math.min(shown.length, marked + step)));

  if (writing !== null) {
    return (
      <form
        className="part-search message"
        onSubmit={(event) => {
          event.preventDefault();
          if (writing.trim() === "") return;
          setWriting(null);
          props.onChoose(wordsAsContent(writing.trim()));
        }}
      >
        <textarea
          ref={paper}
          rows={3}
          aria-label={en.messageFor(props.name)}
          value={writing}
          onChange={(event) => setWriting(event.target.value)}
        />
        <div>
          <button type="submit" disabled={writing.trim() === ""}>
            {en.takeMessage}
          </button>
          <button type="button" onClick={() => setWriting(null)}>
            {en.cancel}
          </button>
        </div>
      </form>
    );
  }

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
        aria-activedescendant={typed === "" || marked < 0 ? undefined : `part-result-${marked}`}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          setMoved(null);
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const actions: Record<string, () => void> = {
            ArrowDown: () => move(1),
            ArrowUp: () => move(-1),
            Escape: () => {
              setQuery("");
              event.currentTarget.blur();
            },
            Enter: () => {
              if (!event.repeat) void chooseMarked();
            },
          };
          const action = actions[event.key];
          // In an empty box the arrows still move the slides, as everywhere in the service.
          if (!action || (typed === "" && event.key.startsWith("Arrow"))) return;
          event.preventDefault();
          action();
        }}
      />
      {typed === "" && (
        <button type="button" onClick={() => setWriting(props.message ?? "")}>
          {props.message === null ? en.writeMessage : en.changeMessage}
        </button>
      )}
      {typed !== "" && results && (
        <div className="results">
          {(note || marked < 0) && <p>{note || en.choosePlainly}</p>}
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
  title: text.split("\n")[0]!.slice(0, 80),
});
