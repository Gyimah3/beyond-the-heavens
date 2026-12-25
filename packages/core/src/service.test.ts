import { expect, test } from "vitest";
import { addToService, itemAfter, moveItem, newService, removeItem, showsContent } from "./service";
import type { Service, ServiceContent } from "./service";

const hymn: ServiceContent = { kind: "song", song: "s1", title: "Blessed Assurance" };
const psalm: ServiceContent = {
  kind: "bible",
  bible: "kjv",
  book: "PSA",
  chapter: 23,
  verse: 1,
  title: "Psalm 23",
};
let count = 0;
const nextId = () => `n${(count += 1)}`;
const service = (...labels: string[]): Service => ({
  id: "x",
  name: "Sabbath",
  items: labels.map((label) => ({ id: label, label, content: null })),
});
const read = ({ items }: Service) =>
  items.map(({ label, content }) => [label, content?.title].filter(Boolean).join(": "));

test("a service starts with the parts of its template", () => {
  const made = newService({ name: "Divine Service", parts: ["Prayer", "Sermon"] }, nextId);
  expect(made).toMatchObject({ id: "", name: "Divine Service" });
  expect(read(made)).toEqual(["Prayer", "Sermon"]);
  expect(new Set(made.items.map(({ id }) => id)).size).toBe(2);
});

test("fills the chosen part when it is empty, and keeps its name", () => {
  const { service: next, id } = addToService(
    service("Opening hymn", "Prayer"),
    hymn,
    "Opening hymn",
    nextId,
  );
  expect(read(next)).toEqual(["Opening hymn: Blessed Assurance", "Prayer"]);
  expect(id).toBe("Opening hymn");
});

test("comes after the chosen part when that is full, and last when none is chosen", () => {
  const full = addToService(service("Hymn", "Prayer"), hymn, "Hymn", nextId).service;
  const after = addToService(full, psalm, "Hymn", nextId);
  expect(read(after.service)).toEqual(["Hymn: Blessed Assurance", "Psalm 23", "Prayer"]);
  expect(after.service.items[1]!.id).toBe(after.id);
  expect(read(addToService(full, psalm, null, nextId).service).at(-1)).toBe("Psalm 23");
  expect(read(addToService(full, psalm, "gone", nextId).service).at(-1)).toBe("Psalm 23");
});

test("moves a part to another place, and never out of the list", () => {
  const three = service("a", "b", "c");
  expect(read(moveItem(three, "a", 1))).toEqual(["b", "a", "c"]);
  expect(read(moveItem(three, "c", 0))).toEqual(["c", "a", "b"]);
  expect(read(moveItem(three, "a", 99))).toEqual(["b", "c", "a"]);
  expect(read(moveItem(three, "a", -1))).toEqual(["a", "b", "c"]);
  expect(moveItem(three, "gone", 1)).toBe(three);
});

test("removes a part and leaves the original as it was", () => {
  const two = service("a", "b");
  expect(read(removeItem(two, "a"))).toEqual(["b"]);
  expect(read(two)).toEqual(["a", "b"]);
});

test("knows what comes next", () => {
  const two = service("a", "b");
  expect(itemAfter(two, null)?.id).toBe("a");
  expect(itemAfter(two, "a")?.id).toBe("b");
  expect(itemAfter(two, "b")).toBeNull();
  expect(itemAfter(two, "gone")?.id).toBe("a");
});

test("knows which part is on the screen", () => {
  expect(showsContent(hymn, "s1")).toBe(true);
  expect(showsContent(hymn, "s2")).toBe(false);
  expect(showsContent(psalm, "bible:kjv:PSA:23")).toBe(true);
  // Another version of the same chapter is still the same part.
  expect(showsContent(psalm, "bible:ewe:PSA:23")).toBe(true);
  expect(showsContent(psalm, "bible:kjv:PSA:24")).toBe(false);
  expect(showsContent(null, "s1")).toBe(false);
});
