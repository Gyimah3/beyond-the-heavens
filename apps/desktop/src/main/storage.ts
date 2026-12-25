import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { backUpDaily, books, createSettings, createSongs, openDatabase } from "@bth/content";
import type { Settings, Songs } from "@bth/content";
import type { StorageProblem } from "@bth/protocol";

export interface Storage {
  settings: Settings;
  songs: Songs;
  problem: () => StorageProblem | null;
  /** Call once, when the app ends. */
  close: () => void;
}

/** Always returns working storage. When the file cannot be used, it lasts until the app closes. */
export function openStorage(
  folder: string,
  today: string,
  onProblem: (problem: StorageProblem | null) => void = () => undefined,
): Storage {
  try {
    const result = openDatabase(join(folder, "library.db"));
    if (!result.ok) return temporaryStorage(result.reason);
    try {
      backUpDaily(result.db, join(folder, "backups"), today);
    } catch (error) {
      console.error("Daily backup failed", error);
    }
    return {
      ...safeSettings(createSettings(result.db), onProblem),
      songs: openSongs(result.db),
      close: () => result.db.close(),
    };
  } catch (error) {
    console.error("Could not open the database", error);
    return temporaryStorage("unavailable");
  }
}

/** A full disk must not stop a service: keep unsaved values until the app closes, and report it. */
function safeSettings(
  saved: Settings,
  onProblem: (problem: StorageProblem | null) => void,
): Pick<Storage, "settings" | "problem"> {
  const unsaved = new Map<string, unknown>();
  let problem: StorageProblem | null = null;
  const report = () => {
    const now = unsaved.size > 0 ? "notSaving" : null;
    if (now === problem) return;
    problem = now;
    onProblem(problem);
  };
  return {
    settings: {
      get: (key) => (unsaved.has(key) ? unsaved.get(key) : saved.get(key)),
      set: (key, value) => {
        unsaved.set(key, value);
        try {
          for (const [name, latest] of unsaved) {
            saved.set(name, latest);
            unsaved.delete(name);
          }
        } catch (error) {
          console.error("Could not save", error);
        }
        report();
      },
    },
    problem: () => problem,
  };
}

function openSongs(db: DatabaseSync): Songs {
  const songs = createSongs(db);
  try {
    songs.addBooks(books);
  } catch (error) {
    // The disk may be full. The next start tries again.
    console.error("Could not add the hymns that come with the app", error);
  }
  return songs;
}

/** Hymns still work from memory, so a church can sing even when its own file cannot be opened. */
function temporaryStorage(problem: StorageProblem): Storage {
  const result = openDatabase(":memory:");
  if (!result.ok) throw new Error("No memory for a database");
  return {
    settings: createSettings(result.db),
    songs: openSongs(result.db),
    problem: () => problem,
    close: () => result.db.close(),
  };
}
