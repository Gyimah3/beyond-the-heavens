import { expect, test } from "vitest";
import {
  addToService,
  itemAfter,
  moveItem,
  nameForDay,
  newService,
  removeItem,
  showsContent,
  serviceAgain,
  withoutContent,
} from "./service";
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

test("a part of a template can say what it needs", () => {
  const parts = ["Prayer", { label: "Opening song", needs: "song" as const }];
  const made = newService({ name: "x", parts }, nextId);
  expect(made.items).toMatchObject([
    { label: "Prayer", content: null },
    { label: "Opening song", needs: "song", content: null },
  ]);
  expect(made.items[0]).not.toHaveProperty("needs");
});

test("a service is named after the next day of worship, which can be today", () => {
  const friday = new Date(2026, 11, 25, 22);
  expect(nameForDay("Divine Service", 6, friday)).toBe("Divine Service, Dec 26");
  expect(nameForDay("Worship service", 0, friday)).toBe("Worship service, Dec 27");
  expect(nameForDay("Divine Service", 6, new Date(2026, 11, 26, 9))).toBe("Divine Service, Dec 26");
  expect(nameForDay("Divine Service", 5, new Date(2026, 11, 26))).toBe("Divine Service, Jan 1");
  expect(nameForDay("Divine Service, Dec 19", 6, friday)).toBe("Divine Service, Dec 26");
  expect(nameForDay("Youth, part 2", 6, friday)).toBe("Youth, part 2, Dec 26");
  expect(nameForDay("a".repeat(200), 6, friday)).toHaveLength(200);
});

test("a service is used again with its own parts, with or without what they showed", () => {
  const before = service("Song", "Prayer");
  before.items[0]!.content = hymn;
  before.items.push({ id: "extra", label: "", content: psalm });
  const again = serviceAgain(before, "Next week", nextId);
  expect(again.name).toBe("Next week");
  expect(read(again)).toEqual(read(before));
  expect(again.items.some(({ id }) => before.items.some((one) => one.id === id))).toBe(false);
  // A part without a name was only there for its content.
  expect(read(withoutContent(again))).toEqual(["Song", "Prayer"]);
});
