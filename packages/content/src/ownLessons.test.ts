import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { emptyPage } from "@bth/core";
import type { OwnLesson } from "@bth/core";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { appMigrations, openDatabase } from "./database";
import { createOwnLessons } from "./ownLessons";
import type { OwnLessons } from "./ownLessons";

let db: DatabaseSync;
let lessons: OwnLessons;
beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-25T10:00:00Z") });
  const result = openDatabase(":memory:");
  if (!result.ok) throw new Error(result.reason);
  db = result.db;
  lessons = createOwnLessons(db);
});
afterEach(() => {
  db.close();
  vi.useRealTimers();
});

const lesson = (id: string, title = id): OwnLesson => ({
  id,
  title,
  pages: [
    {
      ...emptyPage("p", "side"),
      text: { young: "a", middle: "b", older: "ɔ" },
      picture: "lesson:water-1",
      guide: { name: "Today", hint: "Think", given: "" },
    },
  ],
  questions: [
    { id: "q", kind: "truth", ages: ["young"], ask: "Yes?", why: "", verse: "", isTrue: true },
  ],
});
const save = (one: OwnLesson) => {
  lessons.save(one);
  vi.advanceTimersByTime(1000);
};
const ids = () => lessons.list().map(({ id }) => id);

test("keeps every part of a lesson, and the last change comes first", () => {
  expect(ids()).toEqual([]);
  save(lesson("a"));
  save(lesson("b"));
  expect(lessons.list()).toEqual([lesson("b"), lesson("a")]);
  save(lesson("a", "Changed"));
  expect(lessons.list()).toEqual([lesson("a", "Changed"), lesson("b")]);
});

test("a deleted lesson can come back, in its own place", () => {
  save(lesson("a"));
  save(lesson("b"));
  lessons.remove("a");
  expect(ids()).toEqual(["b"]);
  lessons.restore("a");
  expect(ids()).toEqual(["b", "a"]);
});

test("a change that arrives late does not bring a deleted lesson back", () => {
  save(lesson("a"));
  lessons.remove("a");
  save(lesson("a", "late"));
  expect(ids()).toEqual([]);
  lessons.restore("a");
  expect(lessons.list()[0]?.title).toBe("late");
});

test("one damaged lesson does not hide the others", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  save(lesson("a"));
  save(lesson("b"));
  db.exec("UPDATE lessons SET pages = '[{' WHERE id = 'b'");
  expect(ids()).toEqual(["a"]);
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});

test("a church that comes from the version before lessons keeps all it had", () => {
  const folder = mkdtempSync(join(tmpdir(), "bth-"));
  const file = join(folder, "library.db");
  try {
    const before = openDatabase(
      file,
      appMigrations.filter(({ version }) => version <= 5),
    );
    if (!before.ok) throw new Error(before.reason);
    before.db.exec(`INSERT INTO presentations (id, title, slides, updated_at)
      VALUES ('s', 'Sermon', '[]', '2026-12-01')`);
    before.db.close();

    const after = openDatabase(file);
    if (!after.ok) throw new Error(after.reason);
    expect(after.db.prepare("SELECT title FROM presentations").get()).toMatchObject({
      title: "Sermon",
    });
    createOwnLessons(after.db).save(lesson("a"));
    expect(createOwnLessons(after.db).list()).toEqual([lesson("a")]);
    after.db.close();

    const copy = new DatabaseSync(`${file}.before-v6`);
    expect(copy.prepare("SELECT title FROM presentations").get()).toMatchObject({
      title: "Sermon",
    });
    copy.close();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
