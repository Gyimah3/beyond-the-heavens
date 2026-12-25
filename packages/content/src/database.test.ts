import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, test } from "vitest";
import { backUpDaily, latestVersion, openDatabase } from "./database";
import type { Migration } from "./database";

const v1: Migration = { version: 1, sql: "CREATE TABLE one (value TEXT)" };
const v2: Migration = { version: 2, sql: "CREATE TABLE two (value TEXT)" };

let folder: string;
let file: string;
let opened: DatabaseSync[];

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "bth-"));
  file = join(folder, "library.db");
  opened = [];
});
afterEach(() => {
  for (const db of opened) if (db.isOpen) db.close();
  rmSync(folder, { recursive: true, force: true });
});

function open(path = file, migrations?: Migration[]): DatabaseSync {
  const result = openDatabase(path, migrations);
  if (!result.ok) throw new Error(result.reason);
  opened.push(result.db);
  return result.db;
}
const versionOf = (db: DatabaseSync) => db.prepare("PRAGMA user_version").get()?.["user_version"];
const tablesOf = (db: DatabaseSync) =>
  db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all()
    .map((row) => row["name"]);

test("creates a new file at the latest version", () => {
  const db = open();
  expect(versionOf(db)).toBe(latestVersion);
  expect(tablesOf(db)).toContain("settings");
});

test("runs only newer migrations and keeps existing data", () => {
  const first = open(file, [v1]);
  first.exec("INSERT INTO one VALUES ('kept')");
  first.close();
  const second = open(file, [v1, v2]);
  expect(second.prepare("SELECT value FROM one").get()).toMatchObject({ value: "kept" });
  expect(tablesOf(second)).toEqual(["one", "two"]);
  expect(versionOf(second)).toBe(2);
});

test("copies an existing database before migrating it", () => {
  const first = open(file, [v1]);
  first.exec("INSERT INTO one VALUES ('kept')");
  first.close();
  open(file, [v1, v2]);
  const copy = open(`${file}.before-v2`, [v1]);
  expect(versionOf(copy)).toBe(1);
  expect(copy.prepare("SELECT value FROM one").get()).toMatchObject({ value: "kept" });
});

test("a failing migration changes nothing", () => {
  open(file, [v1]).close();
  const broken = { version: 2, sql: "CREATE TABLE half (value TEXT); NOT SQL" };
  expect(() => openDatabase(file, [v1, broken])).toThrow("syntax error");
  const db = open(file, [v1]);
  expect(versionOf(db)).toBe(1);
  expect(tablesOf(db)).toEqual(["one"]);
});

test("a migration can be retried after it failed", () => {
  open(file, [v1]).close();
  expect(() => openDatabase(file, [v1, { version: 2, sql: "NOT SQL" }])).toThrow("syntax error");
  expect(versionOf(open(file, [v1, v2]))).toBe(2);
});

test("reports a newer database and leaves it alone", () => {
  const newer = new DatabaseSync(file);
  newer.exec("PRAGMA user_version = 99");
  newer.close();
  const before = readFileSync(file);
  expect(openDatabase(file)).toEqual({ ok: false, reason: "newer" });
  expect(readFileSync(file).equals(before)).toBe(true);
  expect(readdirSync(folder)).toEqual(["library.db"]);
});

test("reports a damaged database and leaves it alone", () => {
  const bytes = Buffer.from("this is not a database ".repeat(400));
  writeFileSync(file, bytes);
  expect(openDatabase(file)).toEqual({ ok: false, reason: "damaged" });
  expect(readFileSync(file).equals(bytes)).toBe(true);
  expect(readdirSync(folder)).toEqual(["library.db"]);
});

test("reports damage in the middle of a real database", () => {
  const db = open(file, [v1]);
  db.exec("CREATE INDEX one_value ON one (value)");
  const insert = db.prepare("INSERT INTO one VALUES (?)");
  // Together, because each write of its own waits for the disk.
  db.exec("BEGIN");
  for (let i = 0; i < 500; i += 1) insert.run(`${i}`.padStart(200, "x"));
  db.exec("COMMIT");
  db.close();
  const bytes = readFileSync(file);
  bytes.fill(0xff, 8192, 24_576);
  writeFileSync(file, bytes);
  expect(openDatabase(file, [v1])).toEqual({ ok: false, reason: "damaged" });
});

test("full text search ignores accents", () => {
  const db = open();
  db.exec(
    "CREATE VIRTUAL TABLE song USING fts5(title, tokenize = 'unicode61 remove_diacritics 2')",
  );
  db.exec("INSERT INTO song VALUES ('Señor, ten piedad')");
  expect(db.prepare("SELECT title FROM song WHERE song MATCH 'senor'").all()).toHaveLength(1);
});

test("keeps one backup a day and the latest seven", () => {
  const db = open();
  const backups = join(folder, "backups");
  for (let day = 1; day <= 9; day += 1) backUpDaily(db, backups, `2026-12-0${day}`);
  backUpDaily(db, backups, "2026-12-09");
  const files = readdirSync(backups).toSorted();
  expect(files).toHaveLength(7);
  expect(files[0]).toBe("library-2026-12-03.db");
  expect(files[6]).toBe("library-2026-12-09.db");
  expect(versionOf(open(join(backups, files[6]!)))).toBe(latestVersion);
});

test("backups leave other files in the folder alone", () => {
  const db = open();
  const backups = join(folder, "backups");
  backUpDaily(db, backups, "2026-12-01");
  writeFileSync(join(backups, "library-mine.db"), "keep");
  for (let day = 2; day <= 9; day += 1) backUpDaily(db, backups, `2026-12-0${day}`);
  expect(readdirSync(backups)).toContain("library-mine.db");
});
