import type { BoxObject, Frame, PathStep, Shape, Size } from "./model";

/** Points on a square from 0 to 1. */
const outlines: Partial<Record<Shape, [number, number][]>> = {
  triangle: [
    [0.5, 0],
    [1, 1],
    [0, 1],
  ],
  rightTriangle: [
    [0, 0],
    [1, 1],
    [0, 1],
  ],
  diamond: [
    [0.5, 0],
    [1, 0.5],
    [0.5, 1],
    [0, 0.5],
  ],
  pentagon: ring(5),
  hexagon: [
    [0.25, 0],
    [0.75, 0],
    [1, 0.5],
    [0.75, 1],
    [0.25, 1],
    [0, 0.5],
  ],
  octagon: [
    [0.29, 0],
    [0.71, 0],
    [1, 0.29],
    [1, 0.71],
    [0.71, 1],
    [0.29, 1],
    [0, 0.71],
    [0, 0.29],
  ],
  star: star(5, 0.4),
  // Longer at the bottom, as the cross in a church.
  cross: [
    [0.36, 0],
    [0.64, 0],
    [0.64, 0.24],
    [1, 0.24],
    [1, 0.46],
    [0.64, 0.46],
    [0.64, 1],
    [0.36, 1],
    [0.36, 0.46],
    [0, 0.46],
    [0, 0.24],
    [0.36, 0.24],
  ],
};

function ring(count: number): [number, number][] {
  return stretchOut(circlePoints(count, () => 1));
}

function star(count: number, inner: number): [number, number][] {
  return stretchOut(circlePoints(count * 2, (index) => (index % 2 === 0 ? 1 : inner)));
}

function circlePoints(count: number, radius: (index: number) => number): [number, number][] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
    return [Math.cos(angle) * radius(index), Math.sin(angle) * radius(index)];
  });
}

/** Makes points fill the square, so that a star touches all sides of its frame. */
function stretchOut(points: [number, number][]): [number, number][] {
  const fill = (values: number[]) => {
    const low = Math.min(...values);
    const range = Math.max(...values) - low;
    return values.map((value) => (value - low) / range);
  };
  const [xs, ys] = [fill(points.map(([x]) => x)), fill(points.map(([, y]) => y))];
  return xs.map((x, index) => [x, ys[index]!]);
}

/** How far a side slants, or how long the head of an arrow is, as a part of the shorter side. */
const SLANT = 0.25;
const ARROW = 0.5;

const number = (value: number) => `${Math.round(value * 100) / 100}`;

function polygon(points: [number, number][]): string {
  return `M${points.map(([x, y]) => `${number(x)} ${number(y)}`).join("L")}Z`;
}

function roundedPath(width: number, height: number, corner: number): string {
  const r = number(corner);
  const arc = (x: number, y: number) => `A${r} ${r} 0 0 1 ${number(x)} ${number(y)}`;
  return [
    `M${r} 0H${number(width - corner)}`,
    arc(width, corner),
    `V${number(height - corner)}`,
    arc(width - corner, height),
    `H${r}`,
    arc(0, height - corner),
    `V${r}`,
    arc(corner, 0),
    "Z",
  ].join("");
}

const circle = (width: number, height: number, part = 1, sweep = 1): string => {
  const [rx, ry] = [(width / 2) * part, (height / 2) * part];
  const [left, right] = [width / 2 - rx, width / 2 + rx].map(number);
  const middle = number(height / 2);
  const arc = (x: string) => `A${number(rx)} ${number(ry)} 0 1 ${sweep} ${x} ${middle}`;
  return `M${left} ${middle}${arc(right!)}${arc(left!)}Z`;
};

/** An arrow to the right. The others are this one, turned. */
function arrow(length: number, breadth: number, both: boolean): [number, number][] {
  const head = Math.min(breadth * ARROW, length * (both ? 0.5 : 1));
  const [top, bottom] = [breadth * 0.25, breadth * 0.75];
  const tip: [number, number][] = [
    [length - head, top],
    [length - head, 0],
    [length, breadth / 2],
    [length - head, breadth],
    [length - head, bottom],
  ];
  if (!both) return [[0, top], ...tip, [0, bottom]];
  return [[head, top], ...tip, [head, bottom], [head, breadth], [0, breadth / 2], [head, 0]];
}

export interface Outline {
  shape: Shape;
  path?: PathStep[];
  round?: number;
}

/** The outline as an SVG path, in points. */
export function outlinePath({ shape, path, round }: Outline, { width, height }: Size): string {
  if (path) return drawPath(path, width, height);
  const short = Math.min(width, height);
  const slant = short * SLANT;
  switch (shape) {
    case "rectangle":
      return polygon([
        [0, 0],
        [width, 0],
        [width, height],
        [0, height],
      ]);
    case "rounded":
      return roundedPath(width, height, short * (round ?? 0.16));
    case "ellipse":
      return circle(width, height);
    case "ring":
      // The other way round, so that the inside stays open.
      return circle(width, height) + circle(width, height, 0.72, 0);
    case "arch": {
      const rise = Math.min(width / 2, height);
      return `M0 ${number(height)}V${number(rise)}A${number(width / 2)} ${number(rise)} 0 0 1 ${number(width)} ${number(rise)}V${number(height)}Z`;
    }
    case "parallelogram":
      return polygon([
        [slant, 0],
        [width, 0],
        [width - slant, height],
        [0, height],
      ]);
    case "trapezoid":
      return polygon([
        [slant, 0],
        [width - slant, 0],
        [width, height],
        [0, height],
      ]);
    case "chevron": {
      const point = Math.min(height * ARROW, width);
      return polygon([
        [0, 0],
        [width - point, 0],
        [width, height / 2],
        [width - point, height],
        [0, height],
        [point, height / 2],
      ]);
    }
    case "arrowRight":
    case "arrowBoth":
      return polygon(arrow(width, height, shape === "arrowBoth"));
    case "arrowLeft":
      return polygon(arrow(width, height, false).map(([x, y]) => [width - x, y]));
    case "arrowDown":
      return polygon(arrow(height, width, false).map(([x, y]) => [y, x]));
    case "arrowUp":
      return polygon(arrow(height, width, false).map(([x, y]) => [y, height - x]));
    case "heart":
      return drawPath(heart, width, height);
    case "speech":
      return drawPath(speech, width, height);
    default:
      return polygon(outlines[shape]!.map(([x, y]) => [x * width, y * height]));
  }
}

const heart: PathStep[] = [
  ["M", 0.5, 1],
  ["C", 0.2, 0.74, 0, 0.54, 0, 0.29],
  ["C", 0, 0.12, 0.12, 0, 0.27, 0],
  ["C", 0.37, 0, 0.46, 0.06, 0.5, 0.16],
  ["C", 0.54, 0.06, 0.63, 0, 0.73, 0],
  ["C", 0.88, 0, 1, 0.12, 1, 0.29],
  ["C", 1, 0.54, 0.8, 0.74, 0.5, 1],
  ["Z"],
];

const speech: PathStep[] = [
  ["M", 0.08, 0],
  ["L", 0.92, 0],
  ["C", 0.965, 0, 1, 0.05, 1, 0.11],
  ["L", 1, 0.69],
  ["C", 1, 0.75, 0.965, 0.8, 0.92, 0.8],
  ["L", 0.42, 0.8],
  ["L", 0.22, 1],
  ["L", 0.24, 0.8],
  ["L", 0.08, 0.8],
  ["C", 0.035, 0.8, 0, 0.75, 0, 0.69],
  ["L", 0, 0.11],
  ["C", 0, 0.05, 0.035, 0, 0.08, 0],
  ["Z"],
];

export function drawPath(path: PathStep[], width: number, height: number): string {
  return path
    .map(([letter, ...places]) => {
      const scaled = places.map((place, index) => number(place * (index % 2 ? height : width)));
      return letter + scaled.join(" ");
    })
    .join("");
}

/** Where words fit inside a shape, as parts of the frame: left, top, right, bottom. */
const insides: Partial<Record<Shape, [number, number, number, number]>> = {
  ellipse: [0.146, 0.146, 0.146, 0.146],
  ring: [0.25, 0.25, 0.25, 0.25],
  triangle: [0.25, 0.5, 0.25, 0],
  rightTriangle: [0.08, 0.55, 0.42, 0.05],
  diamond: [0.25, 0.25, 0.25, 0.25],
  star: [0.31, 0.38, 0.31, 0.24],
  heart: [0.16, 0.16, 0.16, 0.34],
  speech: [0, 0, 0, 0.2],
  pentagon: [0.18, 0.24, 0.18, 0],
  hexagon: [0.14, 0.1, 0.14, 0.1],
  octagon: [0.12, 0.12, 0.12, 0.12],
  arrowRight: [0, 0.25, 0.1, 0.25],
  arrowLeft: [0.1, 0.25, 0, 0.25],
  arrowBoth: [0.1, 0.25, 0.1, 0.25],
  arrowUp: [0.25, 0.1, 0.25, 0],
  arrowDown: [0.25, 0, 0.25, 0.1],
  parallelogram: [0.1, 0.05, 0.1, 0.05],
  trapezoid: [0.12, 0.1, 0.12, 0],
  chevron: [0.2, 0, 0.2, 0],
  cross: [0.36, 0.24, 0.36, 0],
  arch: [0.08, 0.2, 0.08, 0],
};

/** Room for words, with the space that the box itself asks for. */
export function insideOf(
  { shape, path, inset }: Pick<BoxObject, "shape" | "path" | "inset">,
  { width, height }: Pick<Frame, "width" | "height">,
): [number, number, number, number] {
  const [left, top, right, bottom] = (!path && insides[shape]) || [0, 0, 0, 0];
  const [a, b, c, d] = inset ?? [7.2, 3.6, 7.2, 3.6];
  return [left * width + a, top * height + b, right * width + c, bottom * height + d];
}
