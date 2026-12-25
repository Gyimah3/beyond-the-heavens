import { join } from "node:path";
import { backUpDaily, createSettings, openDatabase } from "@bth/content";
import type { Settings } from "@bth/content";
import type { StorageProblem } from "@bth/protocol";

export interface Storage {
  settings: Settings;
  problem: () => StorageProblem | null;
  /** Call once, when the app ends. */
  close: () => void;
}

/** Always returns working settings. When the file cannot be used, they last until the app closes. */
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

function temporaryStorage(problem: StorageProblem): Storage {
  const values = new Map<string, unknown>();
  return {
    settings: {
      get: (key) => values.get(key),
      set: (key, value) => {
        values.set(key, value);
      },
    },
    problem: () => problem,
    close: () => undefined,
  };
}
