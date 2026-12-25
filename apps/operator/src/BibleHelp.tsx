import { useEffect, useState } from "react";
import type { BibleInfo, BibleResult } from "@bth/core";
import type { OperatorBridge } from "@bth/protocol";
import { en } from "@bth/ui";

const MOST_SHOWN = 5;

interface BibleHelpProps {
  bridge: OperatorBridge;
  bibles: BibleInfo[];
  /** The version that the church uses. */
  bible: string;
  onVerse: (text: string, reference: string) => void;
}

/** Finds a verse by its place or its words, so nobody has to type it over. */
export function BibleHelp({ bridge, bibles, bible, onVerse }: BibleHelpProps) {
  const [version, setVersion] = useState(bible);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; results: BibleResult[] } | null>(null);
  const typed = query.trim();

  useEffect(() => {
    if (typed === "") return undefined;
    let isLatest = true;
    bridge.searchBible(version, typed).then(
      (results) => isLatest && setFound({ query: typed, results: results.slice(0, MOST_SHOWN) }),
      () => isLatest && setFound({ query: typed, results: [] }),
    );
    return () => {
      isLatest = false;
    };
  }, [bridge, version, typed]);

  const take = async ({ book, chapter, verse, title }: BibleResult) => {
    const whole = await bridge.getChapter(version, book, chapter);
    if (!whole) return;
    // A title such as John 3:16–18 is the only place that tells where the verses end.
    const last = Number(/:\d+–(\d+)$/.exec(title)?.[1] ?? verse);
    const text = whole.verses
      .filter((one) => one.last >= verse && one.verse <= last)
      .map((one) => one.text)
      .join(" ");
    onVerse(text, `${title.includes(":") ? title : `${title}:${verse}`} · ${whole.short}`);
    setQuery("");
  };
  /** Asks again, because Enter may come before the list does. */
  const takeFirst = async (input: HTMLInputElement) => {
    const asked = input.value;
    const [first] = await bridge.searchBible(version, asked.trim()).catch(() => []);
    if (first && input.value === asked) await take(first);
  };
  const results = typed !== "" && found ? found.results : [];

  return (
    <div className="bible-help">
      <label htmlFor="bible-help">{en.bibleHelp}</label>
      <div>
        <input
          id="bible-help"
          type="text"
          maxLength={200}
          placeholder={en.bibleHelpHint}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && typed !== "") void takeFirst(event.currentTarget);
          }}
        />
        <select
          aria-label={en.bibleVersion}
          value={version}
          onChange={(event) => setVersion(event.target.value)}
        >
          {bibles.map(({ id, name, short }) => (
            <option key={id} value={id}>
              {en.version(short, name)}
            </option>
          ))}
        </select>
      </div>
      {results.length > 0 && (
        <ul>
          {results.map((one) => (
            <li key={one.title}>
              <button
                type="button"
                aria-label={en.takeVerse(one.title)}
                onClick={() => void take(one)}
              >
                <b>{one.title}</b>
                <small>{one.line}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {typed !== "" && found?.query === typed && results.length === 0 && (
        <small>{en.verseNotFound}</small>
      )}
    </div>
  );
}
