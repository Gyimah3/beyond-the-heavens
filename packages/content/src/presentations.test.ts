import type { DatabaseSync } from "node:sqlite";
import { builtInDesigns, plainLook, designOf, presentationSlides } from "@bth/core";
import type { Presentation } from "@bth/core";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { appMigrations, openDatabase } from "./database";
import { createPresentations } from "./presentations";
import type { Presentations } from "./presentations";

let db: DatabaseSync;
let presentations: Presentations;
beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-25T10:00:00Z") });
  const result = openDatabase(":memory:");
  if (!result.ok) throw new Error(result.reason);
  db = result.db;
  presentations = createPresentations(db);
});
afterEach(() => {
  db.close();
  vi.useRealTimers();
});

const sermon = (id: string, title: string, ...texts: string[]): Presentation => ({
  id,
  title,
  slides: texts.map((text, index) => ({
    id: `${index}`,
    layout: "content",
    notes: "",
    objects: [
      {
        id: "a",
        kind: "box",
        slot: "body",
        shape: "rectangle",
        words: text.split("\n").map((line) => ({ runs: [{ text: line }] })),
      },
    ],
  })),
});
const save = (presentation: Presentation) => {
  presentations.save(presentation);
  vi.advanceTimersByTime(1000);
};
const find = (query: string) => presentations.search(query).map(({ id }) => id);

test("keeps slides as they were saved, with their theme", () => {
  const one = { ...sermon("a", "Grace", "- For all"), theme: "river" };
  save(one);
  expect(presentations.get("a")).toEqual(one);
  const size = { width: 720, height: 540 };
  const design = { ...builtInDesigns[0]!, id: "file" };
  const imported = { ...sermon("a", "Grace", "x"), size, design };
  save(imported);
  expect(presentations.get("a")).toEqual(imported);
  save(sermon("a", "Grace", "x"));
  expect(presentations.get("a")).toEqual(sermon("a", "Grace", "x"));
  expect(presentations.get("none")).toBeNull();
});

test("finds slides by title and by words, whatever the accents", () => {
  save(sermon("a", "Ɔdɔ", "The greatest of these", "Love never fails"));
  save(sermon("b", "Harvest", "Bring the tithes"));
  expect(find("odo")).toEqual(["a"]);
  expect(find("never lov")).toEqual(["a"]);
  expect(find("harvest")).toEqual(["b"]);
  expect(find("nothing here")).toEqual([]);
  expect(presentations.search("tithes")[0]).toEqual({
    id: "b",
    title: "Harvest",
    count: 1,
    line: "Bring the tithes",
  });
});

test("without words the latest come first, and a match in the title comes before others", () => {
  save(sermon("a", "Hope", "x"));
  save(sermon("b", "Sunday", "hope"));
  expect(find("")).toEqual(["b", "a"]);
  expect(find("hope")).toEqual(["a", "b"]);
});

test("deleted slides can come back", () => {
  save(sermon("a", "Hope", "x"));
  presentations.remove("a");
  expect(find("")).toEqual([]);
  expect(presentations.get("a")).toBeNull();
  presentations.restore("a");
  expect(find("hope")).toEqual(["a"]);
});

test("slides from before there was a canvas open with everything that was in them", () => {
  const folder = mkdtempSync(join(tmpdir(), "bth-"));
  const file = join(folder, "library.db");
  try {
    const before = appMigrations.filter(({ version }) => version < 7);
    const first = openDatabase(file, before);
    if (!first.ok) throw new Error(first.reason);
    const slides = [
      { id: "1", layout: "title", heading: "Amazing love", text: "Sunday morning" },
      { id: "2", layout: "points", heading: "Two gifts", text: "- His Son\n- His Spirit" },
      { id: "3", layout: "picture", heading: "Kept", text: "Our camp", picture: "starter:sea" },
      { id: "4", layout: "side", heading: "", text: "", picture: "starter:sunrise" },
      { id: "5", layout: "points", heading: "", text: "" },
    ];
    const add = first.db.prepare(
      `INSERT INTO presentations (id, title, theme, slides, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    add.run("old", "Sermon", "river", JSON.stringify(slides), "2026-12-01", null);
    add.run(
      "gone",
      "Deleted",
      null,
      JSON.stringify(slides.slice(0, 1)),
      "2026-12-01",
      "2026-12-02",
    );
    first.db.close();

    const second = openDatabase(file);
    if (!second.ok) throw new Error(second.reason);
    const now = createPresentations(second.db);
    const old = now.get("old")!;
    expect(old).toMatchObject({ title: "Sermon", theme: "river" });
    expect(old.slides.map(({ id }) => id)).toEqual(["1", "2", "3", "4", "5"]);
    const shown = presentationSlides(old, designOf({ id: "", name: "", look: plainLook }));
    expect(shown.map(({ text }) => text)).toEqual([
      "Amazing love\nSunday morning",
      "Two gifts\nHis Son\nHis Spirit",
      "Our camp",
      "",
      "",
    ]);
    expect(JSON.stringify(old.slides[2])).toContain("Kept");
    expect(shown[3]!.page!.objects).toMatchObject([
      { kind: "picture", picture: "starter:sunrise" },
    ]);
    expect(now.search("his spirit")[0]).toMatchObject({ id: "old", count: 5, line: "His Spirit" });
    now.restore("gone");
    expect(now.get("gone")!.slides).toHaveLength(1);
    second.db.close();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
