import { expect, test } from "vitest";
import { presentationItemId } from "./presentation";
import { showsContent } from "./service";

test("a service knows when its slides are on the screen", () => {
  const content = { kind: "slides", slides: "s", title: "Sermon" } as const;
  expect(showsContent(content, presentationItemId("s"))).toBe(true);
  expect(showsContent(content, presentationItemId("t"))).toBe(false);
  expect(showsContent(content, "s")).toBe(false);
});
