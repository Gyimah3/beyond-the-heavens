import { expect, test } from "vitest";
import { liveCommandSchema, projectorChoiceSchema } from "./index";

function goLive(slide: { text: string; background: string }, count = 1) {
  const slides = Array.from({ length: count }, (_, i) => ({ id: `${i}`, ...slide }));
  return { type: "goLive", index: 0, deck: { itemId: "a", kind: "text", title: "", slides } };
}
const accepts = (value: unknown) => liveCommandSchema.safeParse(value).success;

test.each(["next", "previous", "black", "clear", "logo"])("accepts %s", (type) => {
  expect(accepts({ type })).toBe(true);
});

test("accepts a normal goLive", () => {
  expect(accepts(goLive({ text: "Amazing grace", background: "#1a2B3c" }))).toBe(true);
});

test("rejects an unknown command", () => {
  expect(accepts({ type: "format" })).toBe(false);
});

test("rejects a background that is not a hex colour", () => {
  expect(accepts(goLive({ text: "", background: "url(http://x)" }))).toBe(false);
});

test("limits slide text to 20,000 characters", () => {
  expect(accepts(goLive({ text: "x".repeat(20_000), background: "#000000" }))).toBe(true);
  expect(accepts(goLive({ text: "x".repeat(20_001), background: "#000000" }))).toBe(false);
});

test("limits a deck to 500 slides", () => {
  expect(accepts(goLive({ text: "", background: "#000000" }, 500))).toBe(true);
  expect(accepts(goLive({ text: "", background: "#000000" }, 501))).toBe(false);
});

test("accepts a window or a display as the projector, and nothing else", () => {
  const display = { type: "display", id: 2, label: "Epson", width: 1920, height: 1080 };
  expect(projectorChoiceSchema.safeParse({ type: "window" }).success).toBe(true);
  expect(projectorChoiceSchema.safeParse(display).success).toBe(true);
  expect(projectorChoiceSchema.safeParse({ ...display, id: "2" }).success).toBe(false);
  expect(projectorChoiceSchema.safeParse({ type: "tv" }).success).toBe(false);
});
