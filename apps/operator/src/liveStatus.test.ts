import { initialLiveState } from "@bth/core";
import type { ProjectorStatus } from "@bth/protocol";
import { expect, test } from "vitest";
import { liveStatus } from "./liveStatus";

const projector: ProjectorStatus = {
  displays: [],
  choice: { type: "display", id: 2, label: "Epson", width: 1920, height: 1080 },
  output: "on",
};

test("says the church sees it only on a connected projector", () => {
  expect(liveStatus(initialLiveState, projector)).toBe("The church sees this");
  expect(liveStatus(initialLiveState, { ...projector, choice: { type: "window" } })).toBe(
    "Showing in a window",
  );
});

test("a missing projector matters more than a black screen", () => {
  const black = { ...initialLiveState, cover: "black" as const };
  expect(liveStatus(black, projector)).toBe("Screen is black");
  expect(liveStatus(black, { ...projector, output: "disconnected" })).toBe(
    "Projector is not connected",
  );
  expect(liveStatus(black, { ...projector, output: "blocked" })).toBe("Projector is waiting");
});

test("names the logo and hidden words", () => {
  expect(liveStatus({ ...initialLiveState, cover: "logo" }, projector)).toBe("Showing the logo");
  expect(liveStatus({ ...initialLiveState, textHidden: true }, projector)).toBe("Words are hidden");
});
