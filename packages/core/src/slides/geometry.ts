import type { Frame, Point, Size } from "./model";

/** Smaller than this, nobody could take hold of it again. */
const SMALLEST = 4;

export const round = (value: number) => Math.round(value * 100) / 100;

export const roundFrame = ({ x, y, width, height }: Frame): Frame => ({
  x: round(x),
  y: round(y),
  width: round(width),
  height: round(height),
});

export const centerOf = ({ x, y, width, height }: Frame): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});

export function turn({ x, y }: Point, degrees: number, around: Point = { x: 0, y: 0 }): Point {
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [dx, dy] = [x - around.x, y - around.y];
  return { x: around.x + dx * cos - dy * sin, y: around.y + dx * sin + dy * cos };
}

/** From 0 up to 360. */
export const cleanAngle = (degrees: number) => round(((degrees % 360) + 360) % 360) % 360;

export interface Placed {
  frame: Frame;
  rotation: number;
}

/** The upright box around everything, also when some of it is turned. */
export function boundsOf(placed: Placed[]): Frame {
  const corners = placed.flatMap(({ frame, rotation }) => {
    const { x, y, width, height } = frame;
    const own = [
      { x, y },
      { x: x + width, y },
      { x, y: y + height },
      { x: x + width, y: y + height },
    ];
    return rotation ? own.map((corner) => turn(corner, rotation, centerOf(frame))) : own;
  });
  const left = Math.min(...corners.map(({ x }) => x));
  const top = Math.min(...corners.map(({ y }) => y));
  return {
    x: left,
    y: top,
    width: Math.max(...corners.map(({ x }) => x)) - left,
    height: Math.max(...corners.map(({ y }) => y)) - top,
  };
}

export const handles = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
export type Handle = (typeof handles)[number];

const sideX = (handle: Handle) => (handle.includes("w") ? -1 : handle.includes("e") ? 1 : 0);
const sideY = (handle: Handle) => (handle.includes("n") ? -1 : handle.includes("s") ? 1 : 0);

export interface ResizeOptions {
  /** Keeps width and height in proportion. */
  keep?: boolean;
  /** Grows to both sides, so that the middle stays. */
  center?: boolean;
}

/** Moves a handle by this much. The opposite side stays where it is, also when it is turned. */
export function resize(
  { frame, rotation }: Placed,
  handle: Handle,
  by: Point,
  { keep = false, center = false }: ResizeOptions = {},
): Frame {
  const { x: dx, y: dy } = turn(by, -rotation);
  const [toX, toY] = [sideX(handle), sideY(handle)];
  const times = center ? 2 : 1;
  let width = Math.max(frame.width + dx * toX * times, SMALLEST);
  let height = Math.max(frame.height + dy * toY * times, SMALLEST);
  if (keep) {
    const [scaleX, scaleY] = [width / frame.width, height / frame.height];
    const scale =
      toX === 0
        ? scaleY
        : toY === 0
          ? scaleX
          : Math.abs(scaleX - 1) > Math.abs(scaleY - 1)
            ? scaleX
            : scaleY;
    const least = SMALLEST / Math.min(frame.width, frame.height);
    width = frame.width * Math.max(scale, least);
    height = frame.height * Math.max(scale, least);
  }
  const middle = centerOf(frame);
  const shift = center
    ? { x: 0, y: 0 }
    : turn(
        { x: ((width - frame.width) / 2) * toX, y: ((height - frame.height) / 2) * toY },
        rotation,
      );
  return {
    x: middle.x + shift.x - width / 2,
    y: middle.y + shift.y - height / 2,
    width,
    height,
  };
}

/** Puts a frame into the new bounds of everything that is selected. */
export function stretch(frame: Frame, from: Frame, to: Frame): Frame {
  const scaleX = from.width === 0 ? 1 : to.width / from.width;
  const scaleY = from.height === 0 ? 1 : to.height / from.height;
  return {
    x: to.x + (frame.x - from.x) * scaleX,
    y: to.y + (frame.y - from.y) * scaleY,
    width: frame.width * scaleX,
    height: frame.height * scaleY,
  };
}

/** Turns an object around a point, such as the middle of its group. */
export function rotateAround({ frame, rotation }: Placed, degrees: number, around: Point): Placed {
  const middle = turn(centerOf(frame), degrees, around);
  return {
    frame: { ...frame, x: middle.x - frame.width / 2, y: middle.y - frame.height / 2 },
    rotation: cleanAngle(rotation + degrees),
  };
}

export interface Guide {
  /** A line across the slide: x for one that stands, y for one that lies. */
  axis: "x" | "y";
  at: number;
}

export interface Snapped {
  by: Point;
  guides: Guide[];
}

/** Places that something can line up with: both ends and the middle. */
const places = (start: number, length: number) => [start, start + length / 2, start + length];

function nearest(own: number[], targets: number[], reach: number): [number, number] | null {
  let best: [number, number] | null = null;
  for (const target of targets) {
    for (const place of own) {
      const by = target - place;
      if (Math.abs(by) <= reach && (best === null || Math.abs(by) < Math.abs(best[0]))) {
        best = [by, target];
      }
    }
  }
  return best;
}

function targetsOf(others: Frame[], size: Size) {
  return {
    x: [...places(0, size.width), ...others.flatMap(({ x, width }) => places(x, width))],
    y: [...places(0, size.height), ...others.flatMap(({ y, height }) => places(y, height))],
  };
}

/** Lines up what is being moved with the slide and the other objects, when it is close. */
export function snapMove(moving: Frame, others: Frame[], size: Size, reach: number): Snapped {
  const targets = targetsOf(others, size);
  const x = nearest(places(moving.x, moving.width), targets.x, reach);
  const y = nearest(places(moving.y, moving.height), targets.y, reach);
  return {
    by: { x: x?.[0] ?? 0, y: y?.[0] ?? 0 },
    guides: [
      ...(x ? [{ axis: "x" as const, at: x[1] }] : []),
      ...(y ? [{ axis: "y" as const, at: y[1] }] : []),
    ],
  };
}

/** The same for the side or corner that is being pulled. */
export function snapHandle(
  frame: Frame,
  handle: Handle,
  others: Frame[],
  size: Size,
  reach: number,
): Snapped {
  const targets = targetsOf(others, size);
  const [toX, toY] = [sideX(handle), sideY(handle)];
  const x = toX && nearest([toX < 0 ? frame.x : frame.x + frame.width], targets.x, reach);
  const y = toY && nearest([toY < 0 ? frame.y : frame.y + frame.height], targets.y, reach);
  return {
    by: { x: x ? x[0] : 0, y: y ? y[0] : 0 },
    guides: [
      ...(x ? [{ axis: "x" as const, at: x[1] }] : []),
      ...(y ? [{ axis: "y" as const, at: y[1] }] : []),
    ],
  };
}

export const arrangements = ["left", "center", "right", "top", "middle", "bottom"] as const;
export type Arrangement = (typeof arrangements)[number];

/** How far each has to move. One object lines up with the slide, more with each other. */
export function align(bounds: Frame[], how: Arrangement, size: Size): Point[] {
  const all =
    bounds.length > 1
      ? boundsOf(bounds.map((frame) => ({ frame, rotation: 0 })))
      : { x: 0, y: 0, ...size };
  return bounds.map(({ x, y, width, height }) => {
    const part = { left: 0, center: 0.5, right: 1, top: 0, middle: 0.5, bottom: 1 }[how];
    return how === "left" || how === "center" || how === "right"
      ? { x: all.x + (all.width - width) * part - x, y: 0 }
      : { x: 0, y: all.y + (all.height - height) * part - y };
  });
}

/** Makes the gaps equal. The first and the last one stay. */
export function distribute(bounds: Frame[], axis: "x" | "y"): Point[] {
  const length = axis === "x" ? "width" : "height";
  const order = bounds
    .map((_, index) => index)
    .toSorted((a, b) => bounds[a]![axis] - bounds[b]![axis]);
  const first = bounds[order[0]!];
  const last = bounds[order.at(-1)!];
  const moves = bounds.map(() => ({ x: 0, y: 0 }));
  if (!first || !last || bounds.length < 3) return moves;
  const room = last[axis] + last[length] - first[axis];
  const filled = bounds.reduce((sum, frame) => sum + frame[length], 0);
  const gap = (room - filled) / (bounds.length - 1);
  let at = first[axis];
  for (const index of order) {
    moves[index]![axis] = at - bounds[index]![axis];
    at += bounds[index]![length] + gap;
  }
  return moves;
}

/** Both ends of a line, the left one first. */
export function lineEndsOf({ frame, rotation }: Placed, rising: boolean): [Point, Point] {
  const { x, y, width, height } = frame;
  const middle = centerOf(frame);
  return [
    turn({ x, y: rising ? y + height : y }, rotation, middle),
    turn({ x: x + width, y: rising ? y : y + height }, rotation, middle),
  ];
}

/** A line between two points. It is turned around when its ends change sides. */
export function lineBetween(from: Point, to: Point) {
  const turned = from.x > to.x;
  const [left, right] = turned ? [to, from] : [from, to];
  return {
    frame: roundFrame({
      x: left.x,
      y: Math.min(left.y, right.y),
      width: right.x - left.x,
      height: Math.abs(right.y - left.y),
    }),
    rising: right.y < left.y,
    turned,
  };
}

/** Holds a line at the nearest step of 45 degrees. */
export function straighten(from: Point, to: Point): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const step = Math.PI / 4;
  const angle = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / step) * step;
  return { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
}
