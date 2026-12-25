import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { openStorage } from "./storage";

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "bth-"));
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(folder, { recursive: true, force: true });
});

test("opens the library and backs it up", () => {
  const { settings, problem, close } = openStorage(folder, "2026-12-25");
  settings.set("draft", "text");
  expect(settings.get("draft")).toBe("text");
  expect(problem()).toBeNull();
  close();
  expect(readdirSync(join(folder, "backups"))).toEqual(["library-2026-12-25.db"]);
});

test("a failed backup does not stop the app", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  writeFileSync(join(folder, "backups"), "a file where the folder should be");
  const { problem, close } = openStorage(folder, "2026-12-25");
  expect(problem()).toBeNull();
  close();
});

test("gives temporary settings when the file cannot be opened", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mkdirSync(join(folder, "library.db"));
  const { settings, problem } = openStorage(folder, "2026-12-25");
  expect(problem()).toBe("unavailable");
  settings.set("draft", "text");
  expect(settings.get("draft")).toBe("text");
});

test("hymns are there from the start, also when the file cannot be opened", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const good = openStorage(folder, "2026-12-25");
  expect(good.songs.search("blessed assurance", [])).not.toEqual([]);
  good.close();
  const unusable = join(folder, "other");
  mkdirSync(join(unusable, "library.db"), { recursive: true });
  const temporary = openStorage(unusable, "2026-12-25");
  expect(temporary.songs.search("blessed assurance", [])).not.toEqual([]);
  temporary.close();
});

test("keeps going when the disk is full, and catches up when it is not", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const onProblem = vi.fn<(problem: string | null) => void>();
  const { settings, problem, close } = openStorage(folder, "2026-12-25", onProblem);
  const other = new DatabaseSync(join(folder, "library.db"));
  other.exec(
    "CREATE TRIGGER full BEFORE INSERT ON settings BEGIN SELECT RAISE(ABORT, 'full'); END",
  );

  settings.set("draft", "text");
  settings.set("draft", "more text");
  expect(settings.get("draft")).toBe("more text");
  expect(problem()).toBe("notSaving");
  expect(onProblem.mock.calls).toEqual([["notSaving"]]);

  other.exec("DROP TRIGGER full");
  settings.set("projector", null);
  expect(problem()).toBeNull();
  expect(onProblem.mock.calls).toEqual([["notSaving"], [null]]);
  const row = other.prepare("SELECT value FROM settings WHERE key = 'draft'").get();
  expect(row?.["value"]).toBe('"more text"');
  other.close();
  close();
});
