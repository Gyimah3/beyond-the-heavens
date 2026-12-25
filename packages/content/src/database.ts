import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fromOldSlide } from "@bth/core";
import type { OldSlide } from "@bth/core";

export interface Migration {
  version: number;
  sql: string;
  /** For what SQL cannot say, after it. */
  change?: (db: DatabaseSync) => void;
}

export type OpenResult =
  { ok: true; db: DatabaseSync } | { ok: false; reason: "damaged" | "newer" };

/** Never edit a released migration. Add a new one. */
export const appMigrations: Migration[] = [
  {
    version: 1,
    sql: `CREATE TABLE settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT`,
  },
  {
    version: 2,
    sql: `CREATE TABLE songs (
      number INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      copyright TEXT NOT NULL,
      ccli TEXT NOT NULL,
      language TEXT NOT NULL,
      sections TEXT NOT NULL,
      play_order TEXT NOT NULL,
      hymnal_numbers TEXT NOT NULL,
      sort_title TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_used_at TEXT,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX songs_by_title ON songs (sort_title) WHERE deleted_at IS NULL;
    CREATE TABLE song_numbers (
      song INTEGER NOT NULL REFERENCES songs (number),
      hymnal TEXT NOT NULL,
      number TEXT NOT NULL
    ) STRICT;
    CREATE INDEX song_numbers_by_number ON song_numbers (number);
    CREATE INDEX song_numbers_by_song ON song_numbers (song);
    CREATE VIRTUAL TABLE song_search USING fts5 (title, author, words, prefix = '1 2 3');
    CREATE VIRTUAL TABLE song_words USING fts5vocab (song_search, 'row');
    CREATE TABLE books_added (id TEXT PRIMARY KEY) STRICT`,
  },
  {
    version: 3,
    sql: `ALTER TABLE songs ADD COLUMN theme TEXT;
    CREATE TABLE themes (
      number INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      look TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE pictures (
      number INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      darkest REAL NOT NULL,
      brightest REAL NOT NULL,
      listed INTEGER NOT NULL,
      added_at TEXT NOT NULL
    ) STRICT`,
  },
  {
    version: 4,
    sql: `CREATE TABLE services (
      number INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      items TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT`,
  },
  {
    version: 5,
    sql: `CREATE TABLE presentations (
      number INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      theme TEXT,
      slides TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT`,
  },
  {
    version: 6,
    sql: `CREATE TABLE lessons (
      number INTEGER PRIMARY KEY,
      id TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      pages TEXT NOT NULL,
      questions TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT`,
  },
  {
    version: 7,
    sql: "ALTER TABLE presentations ADD COLUMN details TEXT NOT NULL DEFAULT '{}'",
    change: giveSlidesACanvas,
  },
];

export const latestVersion = Math.max(...appMigrations.map((migration) => migration.version));

const SQLITE_CORRUPT = 11;
const SQLITE_NOTADB = 26;
const BACKUPS_KEPT = 7;

/**
 * Opens the database and brings it up to date. A damaged or newer file is reported and left
 * untouched. Other problems, such as a failed migration or no permission, throw.
 */
export function openDatabase(file: string, migrations: Migration[] = appMigrations): OpenResult {
  const existed = existsSync(file);
  const db = new DatabaseSync(file);
  try {
    if (db.prepare("PRAGMA quick_check(1)").get()?.["quick_check"] !== "ok") {
      db.close();
      return { ok: false, reason: "damaged" };
    }
    const current = Number(db.prepare("PRAGMA user_version").get()?.["user_version"]);
    if (current > Math.max(0, ...migrations.map((migration) => migration.version))) {
      db.close();
      return { ok: false, reason: "newer" };
    }
    db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON");
    const pending = migrations
      .filter((migration) => migration.version > current)
      .toSorted((a, b) => a.version - b.version);
    if (existed && pending[0]) copyDatabase(db, `${file}.before-v${pending[0].version}`);
    for (const migration of pending) migrate(db, migration);
    return { ok: true, db };
  } catch (error) {
    if (db.isOpen) db.close();
    if (isDamage(error)) return { ok: false, reason: "damaged" };
    throw error;
  }
}

/** Makes one backup for each date, written YYYY-MM-DD, and keeps the latest seven. */
export function backUpDaily(db: DatabaseSync, folder: string, today: string): void {
  mkdirSync(folder, { recursive: true });
  const target = join(folder, `library-${today}.db`);
  if (existsSync(target)) return;
  copyDatabase(db, target);
  const backups = readdirSync(folder)
    .filter((name) => /^library-\d{4}-\d{2}-\d{2}\.db$/.test(name))
    .toSorted();
  for (const old of backups.slice(0, -BACKUPS_KEPT)) rmSync(join(folder, old));
}

/** The four fixed layouts become objects at the same places. */
function giveSlidesACanvas(db: DatabaseSync): void {
  const write = db.prepare("UPDATE presentations SET slides = ? WHERE number = ?");
  for (const { number, slides } of db.prepare("SELECT number, slides FROM presentations").all()) {
    const old = JSON.parse(`${slides}`) as OldSlide[];
    write.run(JSON.stringify(old.map(fromOldSlide)), number!);
  }
}

function migrate(db: DatabaseSync, { version, sql, change }: Migration): void {
  db.exec("BEGIN");
  try {
    db.exec(sql);
    change?.(db);
    db.exec(`PRAGMA user_version = ${version}`);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

/** Renamed into place at the end, so a half-written copy never looks like a good one. */
function copyDatabase(db: DatabaseSync, target: string): void {
  const partial = `${target}.partial`;
  rmSync(partial, { force: true });
  db.prepare("VACUUM INTO ?").run(partial);
  renameSync(partial, target);
}

function isDamage(error: unknown): boolean {
  const code = error instanceof Error && "errcode" in error ? Number(error.errcode) & 0xff : 0;
  return code === SQLITE_CORRUPT || code === SQLITE_NOTADB;
}
