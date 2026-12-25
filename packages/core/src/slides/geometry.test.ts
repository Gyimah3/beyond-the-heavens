import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  align,
  boundsOf,
  centerOf,
  distribute,
  handles,
  lineBetween,
  lineEndsOf,
  resize,
  rotateAround,
  snapHandle,
  snapMove,
  straighten,
  stretch,
  turn,
} from "./geometry";
import type { Frame } from "./model";
import { wideSize } from "./model";

const box = (x: number, y: number, width = 100, height = 50): Frame => ({ x, y, width, height });
const upright = (frame: Frame) => ({ frame, rotation: 0 });

test("the bounds of a turned object hold its corners", () => {
  const bounds = boundsOf([{ frame: box(0, 0, 100, 50), rotation: 90 }]);
  expect(bounds.x).toBeCloseTo(25);
  expect(bounds.y).toBeCloseTo(-25);
  expect(bounds.width).toBeCloseTo(50);
  expect(bounds.height).toBeCloseTo(100);
});

describe("resizing", () => {
  test("a corner moves and the opposite corner stays", () => {
    expect(resize(upright(box(10, 10)), "se", { x: 20, y: 5 })).toEqual(box(10, 10, 120, 55));
    expect(resize(upright(box(10, 10)), "nw", { x: 20, y: 5 })).toEqual(box(30, 15, 80, 45));
  });

  test("a side changes one direction only", () => {
    expect(resize(upright(box(0, 0)), "e", { x: 20, y: 99 })).toEqual(box(0, 0, 120, 50));
  });

  test("proportions stay when asked, whichever way the pointer goes", () => {
    const larger = resize(upright(box(0, 0)), "se", { x: 100, y: 3 }, { keep: true });
    expect(larger).toEqual(box(0, 0, 200, 100));
  });

  test("the middle stays when asked", () => {
    const larger = resize(upright(box(0, 0)), "e", { x: 10, y: 0 }, { center: true });
    expect(larger).toEqual(box(-10, 0, 120, 50));
  });

  test("it never becomes too small to take hold of", () => {
    const small = resize(upright(box(0, 0)), "se", { x: -500, y: -500 });
    expect(small.width).toBeGreaterThan(0);
    expect(small.height).toBeGreaterThan(0);
    const kept = resize(upright(box(0, 0)), "se", { x: -500, y: -500 }, { keep: true });
    expect(kept.width / kept.height).toBeCloseTo(2);
  });

  test("whatever the angle, the opposite corner of a turned object stays", () => {
    const opposite = { nw: [1, 1], ne: [0, 1], se: [0, 0], sw: [1, 0] } as const;
    fc.assert(
      fc.property(
        fc.constantFrom("nw" as const, "ne" as const, "se" as const, "sw" as const),
        fc.integer({ min: 0, max: 359 }),
        fc.integer({ min: -30, max: 200 }),
        fc.integer({ min: -30, max: 200 }),
        (handle, rotation, x, y) => {
          const [right, down] = opposite[handle];
          const corner = (frame: Frame) =>
            turn(
              { x: frame.x + frame.width * right, y: frame.y + frame.height * down },
              rotation,
              centerOf(frame),
            );
          const before = box(100, 100);
          const after = resize({ frame: before, rotation }, handle, { x, y });
          expect(corner(after).x).toBeCloseTo(corner(before).x);
          expect(corner(after).y).toBeCloseTo(corner(before).y);
        },
      ),
    );
  });

  test("objects that are resized together keep their places in the whole", () => {
    const to = box(0, 0, 200, 200);
    expect(stretch(box(50, 50, 50, 50), box(0, 0, 100, 100), to)).toEqual(box(100, 100, 100, 100));
    expect(stretch(box(0, 0, 0, 10), box(0, 0, 0, 10), box(5, 0, 0, 20))).toEqual(box(5, 0, 0, 20));
  });
});

test("turning a group moves its objects around the middle", () => {
  const { frame, rotation } = rotateAround(upright(box(0, 0, 10, 10)), 180, { x: 50, y: 5 });
  expect(rotation).toBe(180);
  expect(frame.x).toBeCloseTo(90);
  expect(frame.y).toBeCloseTo(0);
});

describe("snapping", () => {
  test("close to the middle of the slide it lands on it, and shows a line", () => {
    const { by, guides } = snapMove(box(428, 100), [], wideSize, 5);
    expect(by).toEqual({ x: 2, y: 0 });
    expect(guides).toEqual([{ axis: "x", at: 480 }]);
  });

  test("it lines up with the edge of another object", () => {
    const { by } = snapMove(box(303, 200), [box(300, 20)], wideSize, 5);
    expect(by).toEqual({ x: -3, y: 0 });
  });

  test("the nearest line wins, and far lines do nothing", () => {
    expect(snapMove(box(303, 0), [box(300, 20), box(304, 90)], wideSize, 5).by.x).toBe(1);
    expect(snapMove(box(33, 33), [], wideSize, 5)).toEqual({ by: { x: 0, y: 0 }, guides: [] });
  });

  test("only the side that is pulled snaps", () => {
    const frame = box(100, 100, 378, 50);
    expect(snapHandle(frame, "e", [], wideSize, 5).by).toEqual({ x: 2, y: 0 });
    expect(snapHandle(frame, "w", [], wideSize, 5).by).toEqual({ x: 0, y: 0 });
    expect(snapHandle(box(3, 268), "nw", [], wideSize, 5).guides).toHaveLength(2);
  });
});

describe("arranging", () => {
  test("one object lines up with the slide", () => {
    expect(align([box(10, 10)], "center", wideSize)).toEqual([{ x: 420, y: 0 }]);
    expect(align([box(10, 10)], "bottom", wideSize)).toEqual([{ x: 0, y: 480 }]);
  });

  test("more objects line up with each other", () => {
    const moves = align([box(10, 0), box(50, 100)], "right", wideSize);
    expect(moves).toEqual([
      { x: 40, y: 0 },
      { x: 0, y: 0 },
    ]);
  });

  test("equal gaps, whatever the order", () => {
    const moves = distribute([box(300, 0), box(0, 0), box(110, 0)], "x");
    expect(moves.map(({ x }) => x)).toEqual([0, 0, 40]);
    expect(distribute([box(0, 0), box(5, 0)], "y")).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ]);
  });
});

test("every handle can be pulled", () => {
  for (const handle of handles) {
    expect(resize(upright(box(0, 0)), handle, { x: 1, y: 1 })).not.toEqual(box(0, 0));
  }
});

test("a line can be pulled at both ends, also past the other end", () => {
  const { frame, rising, turned } = lineBetween({ x: 100, y: 50 }, { x: 20, y: 10 });
  expect(frame).toEqual({ x: 20, y: 10, width: 80, height: 40 });
  expect([rising, turned]).toEqual([false, true]);
  expect(lineEndsOf({ frame, rotation: 0 }, false)).toEqual([
    { x: 20, y: 10 },
    { x: 100, y: 50 },
  ]);
  expect(lineBetween({ x: 0, y: 50 }, { x: 50, y: 0 }).rising).toBe(true);
  expect(lineEndsOf(upright(box(0, 0)), true)[0]).toEqual({ x: 0, y: 50 });
  const held = straighten({ x: 0, y: 0 }, { x: 100, y: 7 });
  expect(held.y).toBeCloseTo(0);
});
