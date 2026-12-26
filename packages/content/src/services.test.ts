import type { DatabaseSync } from "node:sqlite";
import type { Service } from "@bth/core";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { openDatabase } from "./database";
import { createServices } from "./services";
import type { Services } from "./services";
import { profiles } from "./library";

let db: DatabaseSync;
let services: Services;
beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-25T10:00:00Z") });
  const result = openDatabase(":memory:");
  if (!result.ok) throw new Error(result.reason);
  db = result.db;
  services = createServices(db);
});
afterEach(() => {
  db.close();
  vi.useRealTimers();
});

const service = (id: string, name: string): Service => ({
  id,
  name,
  items: [
    { id: "1", label: "Opening hymn", content: { kind: "song", song: "s", title: "A hymn" } },
    { id: "2", label: "Prayer", content: null },
  ],
});

test("keeps a service as it was saved", () => {
  services.save(service("a", "Sabbath"));
  expect(services.get("a")).toEqual(service("a", "Sabbath"));
  services.save({ ...service("a", "Changed"), items: [] });
  expect(services.get("a")).toEqual({ id: "a", name: "Changed", items: [] });
  expect(services.get("none")).toBeNull();
});

test("lists the latest service first", () => {
  services.save(service("a", "First"));
  vi.advanceTimersByTime(1000);
  services.save(service("b", "Second"));
  vi.advanceTimersByTime(1000);
  services.save(service("a", "First again"));
  expect(services.list()).toEqual([
    {
      id: "a",
      name: "First again",
      parts: 2,
      filled: 1,
      first: "A hymn",
      changedAt: "2026-12-25T10:00:02.000Z",
    },
    {
      id: "b",
      name: "Second",
      parts: 2,
      filled: 1,
      first: "A hymn",
      changedAt: "2026-12-25T10:00:01.000Z",
    },
  ]);
});

test("a deleted service can come back", () => {
  services.save(service("a", "Sabbath"));
  services.remove("a");
  expect(services.list()).toEqual([]);
  expect(services.get("a")).toBeNull();
  services.restore("a");
  expect(services.get("a")?.name).toBe("Sabbath");
});

test.each(profiles)("$name has templates that can be used", ({ templates }) => {
  expect(templates.length).toBeGreaterThan(0);
  expect(new Set(templates.map(({ id }) => id)).size).toBe(templates.length);
  for (const { name, parts } of templates) {
    expect(name).not.toBe("");
    expect(parts.length).toBeGreaterThan(2);
    expect(
      parts.every((part) => (typeof part === "string" ? part : part.label).trim() !== ""),
    ).toBe(true);
  }
});
