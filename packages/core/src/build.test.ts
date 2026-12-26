import { expect, test } from "vitest";
import {
  buildable,
  changePiece,
  FULL,
  isReady,
  missingIn,
  openMoment,
  placePiece,
  SCENE,
  startBuild,
  takeAway,
} from "./build";
import type { StoryBuild } from "./build";

const noah = buildable.find(({ lesson }) => lesson === "noah")!;
const place = (build: StoryBuild, ...pieces: Parameters<typeof placePiece>[2][]) =>
  pieces.reduce((before, piece) => placePiece(noah, before, piece), build);
const names = (build: StoryBuild) => build.pictures[build.at]!.map(({ piece }) => piece);

test("a picture is ready when what the story is about is in it", () => {
  const empty = startBuild(noah);
  expect(isReady(noah, empty)).toBe(false);
  expect(missingIn(noah, empty)).toEqual(["ark", "noah"]);
  const half = place(empty, "ark", "tree");
  expect(missingIn(noah, half)).toEqual(["noah"]);
  expect(isReady(noah, place(half, "noah"))).toBe(true);
});

test("the next picture goes on with this one, and the animals come two by two", () => {
  const first = place(startBuild(noah), "ark", "noah");
  const second = openMoment(noah, first, 1);
  expect(names(second)).toEqual(["ark", "noah"]);
  expect(isReady(noah, second)).toBe(false);
  const lions = place(second, "lion");
  expect(names(lions)).toEqual(["ark", "noah", "lion", "lion"]);
  expect(isReady(noah, lions)).toBe(false);
  expect(isReady(noah, place(lions, "lamb"))).toBe(true);
  // The first picture stays as it was.
  expect(lions.pictures[0]).toHaveLength(2);
});

test("a picture that was made is still there after looking back", () => {
  const flood = openMoment(noah, place(startBuild(noah), "ark", "noah"), 2);
  expect(names(flood)).toEqual(["ark"]);
  const rain = place(flood, "raincloud");
  const again = openMoment(noah, openMoment(noah, rain, 0), 2);
  expect(names(again)).toEqual(["ark", "raincloud"]);
});

test("a piece can be moved, turned and made larger, but never lost outside", () => {
  const build = place(startBuild(noah), "noah");
  const { id, size } = build.pictures[0]![0]!;
  const changed = changePiece(build, id, { x: -500, y: 99_999, size: 50, isTurned: true });
  const piece = changed.pictures[0]![0]!;
  expect(piece.x).toBe(0);
  expect(piece.y).toBe(SCENE.height);
  expect(piece.size).toBeGreaterThan(size);
  expect(piece.size).toBeLessThan(3);
  expect(piece.isTurned).toBe(true);
  expect(names(takeAway(changed, id))).toEqual([]);
});

test("the same piece does not land on itself, and a picture has room for only so many", () => {
  const two = place(startBuild(noah), "tree", "tree").pictures[0]!;
  expect(two[0]!.x === two[1]!.x && two[0]!.y === two[1]!.y).toBe(false);
  let build = startBuild(noah);
  for (let count = 0; count < FULL + 5; count += 1) build = place(build, "tree");
  expect(names(build)).toHaveLength(FULL);
  expect(new Set(build.pictures[0]!.map(({ id }) => id)).size).toBe(FULL);
  // What the story needs still fits.
  expect(isReady(noah, place(build, "ark", "noah"))).toBe(true);
});

test("nothing lands half outside the picture", () => {
  for (const story of buildable) {
    let build = startBuild(story);
    for (const [at, { tray }] of story.moments.entries()) {
      build = openMoment(story, build, at);
      for (const piece of tray) build = placePiece(story, build, piece);
      for (const { x } of build.pictures[at]!) {
        expect(x).toBeGreaterThanOrEqual(190);
        expect(x).toBeLessThanOrEqual(1410);
      }
    }
  }
});

test.each(buildable)("$lesson can be built to its end", (story) => {
  let build = startBuild(story);
  for (const [at, moment] of story.moments.entries()) {
    build = openMoment(story, build, at);
    expect(moment.tray.length).toBeGreaterThan(1);
    for (const need of moment.needs) expect(moment.tray).toContain(need);
    for (const piece of moment.tray) build = placePiece(story, build, piece);
    expect(isReady(story, build)).toBe(true);
  }
});
