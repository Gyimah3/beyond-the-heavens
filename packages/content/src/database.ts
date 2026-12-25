import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface Migration {
  version: number;
  sql: string;
}

export type OpenResult =
  { ok: true; db: DatabaseSync } | { ok: false; reason: "damaged" | "newer" };

/** Never edit a released migration. Add a new one. */
const appMigrations: Migration[] = [
  {
    version: 1,
    sql: `CREATE TABLE settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT`,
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

function migrate(db: DatabaseSync, { version, sql }: Migration): void {
  db.exec("BEGIN");
  try {
    db.exec(sql);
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
