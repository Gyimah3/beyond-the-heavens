import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type { OperatorBridge } from "@bth/protocol";
import { mergeResults } from "./mergeResults";
import type { Found } from "./mergeResults";

export type Only = "all" | "songs" | "bible" | "slides";

interface Wanted {
  bridge: OperatorBridge;
  query: string;
  only: Only;
  bible: string;
  /** Changes when songs change, so the list is read again. */
  version: number;
  onProblem: () => void;
}

/** What the songs, the Bible and the slides have for these words. Null until the first answer. */
export function useFound({ bridge, query, only, bible, version, onProblem }: Wanted): {
  results: Found[] | null;
  /** The search that runs now, so fast typing and Enter never opens what was found before. */
  latest: RefObject<Promise<Found[]>>;
} {
  const [results, setResults] = useState<Found[] | null>(null);
  const latest = useRef<Promise<Found[]>>(Promise.resolve([]));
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

  return { results, latest };
}
