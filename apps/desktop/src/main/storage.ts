import { join } from "node:path";
import { backUpDaily, createSettings, openDatabase } from "@bth/content";
import type { Settings } from "@bth/content";
import type { StorageProblem } from "@bth/protocol";

export interface Storage {
  settings: Settings;
  problem: StorageProblem | null;
  /** Call once, when the app ends. */
  close: () => void;
}

/** Always returns working settings. When the file cannot be used, they last until the app closes. */
export function openStorage(folder: string, today: string): Storage {
  try {
    const result = openDatabase(join(folder, "library.db"));
    if (!result.ok) return temporaryStorage(result.reason);
    try {
      backUpDaily(result.db, join(folder, "backups"), today);
    } catch (error) {
      console.error("Daily backup failed", error);
    }
    return {
      settings: createSettings(result.db),
      problem: null,
      close: () => result.db.close(),
    };
  } catch (error) {
    console.error("Could not open the database", error);
    return temporaryStorage("unavailable");
  }
}

function temporaryStorage(problem: StorageProblem): Storage {
  const values = new Map<string, unknown>();
  return {
    settings: {
      get: (key) => values.get(key),
      set: (key, value) => {
        values.set(key, value);
      },
    },
    problem,
    close: () => undefined,
  };
}
