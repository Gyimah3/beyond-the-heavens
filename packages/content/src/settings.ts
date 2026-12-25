import type { DatabaseSync } from "node:sqlite";

export interface Settings {
  /** Returns undefined when the key was never saved. Check the shape before using the value. */
  get: (key: string) => unknown;
  /** The value must be plain JSON data. */
  set: (key: string, value: unknown) => void;
}

export function createSettings(db: DatabaseSync): Settings {
  const read = db.prepare("SELECT value FROM settings WHERE key = ?");
  const write = db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  );
  return {
    get: (key) => {
      const value = read.get(key)?.["value"];
      return typeof value === "string" ? JSON.parse(value) : undefined;
    },
    set: (key, value) => {
      write.run(key, JSON.stringify(value), new Date().toISOString());
    },
  };
}
