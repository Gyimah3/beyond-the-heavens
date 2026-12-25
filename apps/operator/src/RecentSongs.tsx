import { useEffect, useState } from "react";
import type { OperatorBridge, SongResult } from "@bth/protocol";
import { en } from "@bth/ui";
import { songNumbers } from "./songNumbers";

interface RecentSongsProps {
  bridge: OperatorBridge;
  /** Shown while no song was used yet. */
  none?: string;
  onOpen: (id: string) => void;
}

/** The songs that were shown last. Nothing at all when there are none and `none` is not given. */
export function RecentSongs({ bridge, none, onOpen }: RecentSongsProps) {
  const [songs, setSongs] = useState<SongResult[] | null>(null);
  useEffect(() => {
    let isShown = true;
    bridge.getRecentSongs().then(
      (found) => {
        if (isShown) setSongs(found);
      },
      // They are only a shortcut. Every song is still in search.
      (error: unknown) => console.error("Could not read the songs used lately", error),
    );
    return () => {
      isShown = false;
    };
  }, [bridge]);

  if (!songs || (songs.length === 0 && !none)) return null;
  return (
    <section>
      <h2>{en.usedLately}</h2>
      {songs.length === 0 ? (
        <p>{none}</p>
      ) : (
        <ul aria-label={en.usedLately}>
          {songs.map((song) => (
            <li key={song.id}>
              <button type="button" onClick={() => onOpen(song.id)}>
                <b>{song.title}</b>
                <small>{songNumbers(song.numbers) || song.author}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
