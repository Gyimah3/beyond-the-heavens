import { expect, test } from "vitest";
import { openDatabase } from "./database";
import { createSettings } from "./settings";

function settings() {
  const result = openDatabase(":memory:");
  if (!result.ok) throw new Error(result.reason);
  return createSettings(result.db);
}

test("returns what was saved", () => {
  const store = settings();
  store.set("projector", { a: 1 });
  expect(store.get("projector")).toEqual({ a: 1 });
});

test("replaces an earlier value", () => {
  const store = settings();
  store.set("draft", "one");
  store.set("draft", "two");
  expect(store.get("draft")).toBe("two");
});

test("keeps null apart from never saved", () => {
  const store = settings();
  store.set("projector", null);
  expect(store.get("projector")).toBeNull();
  expect(store.get("unknown")).toBeUndefined();
});
