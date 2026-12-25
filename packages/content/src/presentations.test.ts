import type { DatabaseSync } from "node:sqlite";
import type { Presentation } from "@bth/core";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { openDatabase } from "./database";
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
  slides: texts.map((text, index) => ({ id: `${index}`, layout: "points", heading: "", text })),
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
