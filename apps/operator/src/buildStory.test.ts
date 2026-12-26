import { buildable } from "@bth/core";
import { en } from "@bth/ui";
import { expect, test } from "vitest";

test.each(buildable)("every picture of $lesson has a task and a question", (story) => {
  expect(en.build.asks[story.lesson]).toHaveLength(story.moments.length);
  expect(en.build.tells[story.lesson]).toHaveLength(story.moments.length);
});
