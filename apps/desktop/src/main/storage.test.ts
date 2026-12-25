import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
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
  expect(problem).toBeNull();
  close();
  expect(readdirSync(join(folder, "backups"))).toEqual(["library-2026-12-25.db"]);
});

test("a failed backup does not stop the app", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  writeFileSync(join(folder, "backups"), "a file where the folder should be");
  const { problem, close } = openStorage(folder, "2026-12-25");
  expect(problem).toBeNull();
  close();
});

test("gives temporary settings when the file cannot be opened", () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mkdirSync(join(folder, "library.db"));
  const { settings, problem } = openStorage(folder, "2026-12-25");
  expect(problem).toBe("unavailable");
  settings.set("draft", "text");
  expect(settings.get("draft")).toBe("text");
});
