import type { PathStep, Shape } from "../slides/model";
import { numberOf } from "./paint";
import type { Xml } from "./xml";
import { all, child, find } from "./xml";

export interface FileOutline {
  shape: Shape;
  path?: PathStep[];
  round?: number;
  /** We draw something simpler. */
  isSimpler?: true;
}

type Dot = [number, number];

const same: Record<string, Shape> = {
  rect: "rectangle",
  flowChartProcess: "rectangle",
  ellipse: "ellipse",
  flowChartConnector: "ellipse",
  diamond: "diamond",
  flowChartDecision: "diamond",
  pentagon: "pentagon",
  octagon: "octagon",
  heart: "heart",
  donut: "ring",
  leftRightArrow: "arrowBoth",
  rtTriangle: "rightTriangle",
  star5: "star",
  hexagon: "hexagon",
};

const polygon = (points: Dot[]): PathStep[] => [
  ...points.map(([x, y], index): PathStep => [index === 0 ? "M" : "L", x, y]),
  ["Z"],
];

const lines = (...points: Dot[]): PathStep[] => polygon(points).slice(0, -1);

function starOf(points: number, inner: number): PathStep[] {
  return polygon(
    Array.from({ length: points * 2 }, (_, index): Dot => {
      const angle = (index / points) * Math.PI - Math.PI / 2;
      const radius = index % 2 === 0 ? 0.5 : inner;
      return [0.5 + Math.cos(angle) * radius, 0.5 + Math.sin(angle) * radius];
    }),
  );
}

/** A part of an ellipse as curves. Angles are in degrees, clockwise from the right. */
export function arcSteps(
  center: Dot,
  radius: Dot,
  start: number,
  sweep: number,
): Extract<PathStep, ["C", ...unknown[]]>[] {
  const count = Math.max(Math.ceil(Math.abs(sweep) / 90 - 1e-6), 1);
  const turn = (sweep / count / 180) * Math.PI;
  const reach = (4 / 3) * Math.tan(turn / 4);
  return Array.from({ length: count }, (_, index) => {
    const from = (start / 180) * Math.PI + turn * index;
    const to = from + turn;
    const dot = (cos: number, sin: number): Dot => [
      center[0] + radius[0] * cos,
      center[1] + radius[1] * sin,
    ];
    return [
      "C",
      ...dot(Math.cos(from) - reach * Math.sin(from), Math.sin(from) + reach * Math.cos(from)),
      ...dot(Math.cos(to) + reach * Math.sin(to), Math.sin(to) - reach * Math.cos(to)),
      ...dot(Math.cos(to), Math.sin(to)),
    ];
  });
}

/** Corners that are round or cut: top left, top right, bottom right, bottom left. */
function corners(width: number, height: number, sizes: number[], isCut: boolean): PathStep[] {
  const [x, y] = [1 / width, 1 / height];
  const [a, b, c, d] = sizes as [number, number, number, number];
  const turn = (center: Dot, radius: number, start: number, end: Dot): PathStep[] =>
    radius === 0
      ? []
      : isCut
        ? [["L", ...end]]
        : arcSteps(center, [radius * x, radius * y], start, 90);
  return [
    ["M", a * x, 0],
    ["L", 1 - b * x, 0],
    ...turn([1 - b * x, b * y], b, -90, [1, b * y]),
    ["L", 1, 1 - c * y],
    ...turn([1 - c * x, 1 - c * y], c, 0, [1 - c * x, 1]),
    ["L", d * x, 1],
    ...turn([d * x, 1 - d * y], d, 90, [0, 1 - d * y]),
    ["L", 0, a * y],
    ...turn([a * x, a * y], a, 180, [a * x, 0]),
    ["Z"],
  ];
}

const arrows: Record<string, "arrowRight" | "arrowLeft" | "arrowUp" | "arrowDown"> = {
  rightArrow: "arrowRight",
  leftArrow: "arrowLeft",
  upArrow: "arrowUp",
  downArrow: "arrowDown",
};

function arrow(name: string, width: number, height: number, shaft: number, head: number) {
  const isAcross = name === "rightArrow" || name === "leftArrow";
  const [length, breadth] = isAcross ? [width, height] : [height, width];
  const neck = 1 - Math.min((Math.min(width, height) * head) / length, 1);
  const side = (1 - Math.min(shaft, 1)) / 2;
  const points: Dot[] = [
    [0, side],
    [neck, side],
    [neck, 0],
    [1, 0.5],
    [neck, 1],
    [neck, 1 - side],
    [0, 1 - side],
  ];
  const turned: Record<string, (dot: Dot) => Dot> = {
    leftArrow: ([along, across]) => [1 - along, across],
    downArrow: ([along, across]) => [across, along],
    upArrow: ([along, across]) => [across, 1 - along],
  };
  return breadth > 0 ? polygon(points.map(turned[name] ?? ((dot) => dot))) : [];
}

/** The tail of a speech bubble goes to where the person has put it. */
function callout(tip: Dot): PathStep[] {
  const [x, y] = [tip[0] - 0.5, tip[1] - 0.5];
  const isFlat = Math.abs(x) > Math.abs(y);
  const at = (value: number) => (value < 0 ? [0.17, 0.42] : [0.58, 0.83]);
  const [from, to] = at(isFlat ? y : x) as Dot;
  const corner: Dot[] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const side = isFlat ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0;
  const tail: Dot[][] = [
    [[from, 0], tip, [to, 0]],
    [[1, from], tip, [1, to]],
    [[to, 1], tip, [from, 1]],
    [[0, to], tip, [0, from]],
  ];
  return polygon(corner.flatMap((dot, index) => (index === side ? [dot, ...tail[side]!] : [dot])));
}

/** The shape of PowerPoint with this name, as close as we can draw it. */
function preset(
  name: string,
  adjust: Record<string, number>,
  width: number,
  height: number,
): FileOutline {
  const value = (key: string, usual: number) => (adjust[key] ?? usual) / 100_000;
  const short = Math.min(width, height);
  const drawn = (path: PathStep[]): FileOutline => ({ shape: "rectangle", path });
  const known = same[name];
  if (known) return { shape: known };
  const points = Number(/^star(\d+)$/.exec(name)?.[1] ?? 0);
  if (points > 0 && points <= 32) return drawn(starOf(points, points === 4 ? 0.19 : 0.375));
  switch (name) {
    case "roundRect":
    case "flowChartAlternateProcess":
      return { shape: "rounded", round: Math.min(Math.max(value("adj", 16_667), 0), 0.5) };
    case "flowChartTerminator":
      return { shape: "rounded", round: 0.5 };
    case "round1Rect":
      return drawn(corners(width, height, [0, short * value("adj", 16_667), 0, 0], false));
    case "round2SameRect": {
      const [top, bottom] = [short * value("adj1", 16_667), short * value("adj2", 0)];
      return drawn(corners(width, height, [top, top, bottom, bottom], false));
    }
    case "round2DiagRect": {
      const [one, other] = [short * value("adj1", 16_667), short * value("adj2", 0)];
      return drawn(corners(width, height, [one, other, one, other], false));
    }
    case "snip1Rect":
      return drawn(corners(width, height, [0, short * value("adj", 16_667), 0, 0], true));
    case "snip2SameRect": {
      const [top, bottom] = [short * value("adj1", 16_667), short * value("adj2", 0)];
      return drawn(corners(width, height, [top, top, bottom, bottom], true));
    }
    case "snip2DiagRect": {
      const [one, other] = [short * value("adj1", 0), short * value("adj2", 16_667)];
      return drawn(corners(width, height, [one, other, one, other], true));
    }
    case "triangle":
    case "flowChartExtract": {
      const top = value("adj", 50_000);
      return top === 0.5
        ? { shape: "triangle" }
        : drawn(
            polygon([
              [top, 0],
              [1, 1],
              [0, 1],
            ]),
          );
    }
    case "parallelogram":
    case "flowChartInputOutput": {
      const lean = Math.min((short * value("adj", 25_000)) / width, 1);
      return drawn(
        polygon([
          [lean, 0],
          [1, 0],
          [1 - lean, 1],
          [0, 1],
        ]),
      );
    }
    case "trapezoid": {
      const lean = Math.min((short * value("adj", 25_000)) / width, 0.5);
      return drawn(
        polygon([
          [lean, 0],
          [1 - lean, 0],
          [1, 1],
          [0, 1],
        ]),
      );
    }
    case "homePlate": {
      const neck = 1 - Math.min((short * value("adj", 50_000)) / width, 1);
      return drawn(
        polygon([
          [0, 0],
          [neck, 0],
          [1, 0.5],
          [neck, 1],
          [0, 1],
        ]),
      );
    }
    case "chevron": {
      const point = Math.min((short * value("adj", 50_000)) / width, 1);
      return drawn(
        polygon([
          [0, 0],
          [1 - point, 0],
          [1, 0.5],
          [1 - point, 1],
          [0, 1],
          [point, 0.5],
        ]),
      );
    }
    case "plus":
    case "mathPlus": {
      const part = name === "plus" ? value("adj", 25_000) : 0.38;
      const [x, y] = [(short * part) / width, (short * part) / height];
      const half: Dot[] = [
        [x, 0],
        [1 - x, 0],
        [1 - x, y],
        [1, y],
        [1, 1 - y],
        [1 - x, 1 - y],
      ];
      return drawn(polygon([...half, [1 - x, 1], [x, 1], [x, 1 - y], [0, 1 - y], [0, y], [x, y]]));
    }
    case "frame": {
      const [x, y] = [
        (short * value("adj1", 12_500)) / width,
        (short * value("adj1", 12_500)) / height,
      ];
      const inside = polygon([
        [x, y],
        [x, 1 - y],
        [1 - x, 1 - y],
        [1 - x, y],
      ]);
      return drawn([
        ...polygon([
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ]),
        ...inside,
      ]);
    }
    case "rightArrow":
    case "leftArrow":
    case "upArrow":
    case "downArrow": {
      const [shaft, head] = [value("adj1", 50_000), value("adj2", 50_000)];
      if (shaft === 0.5 && head === 0.5) return { shape: arrows[name]! };
      return drawn(arrow(name, width, height, shaft, head));
    }
    case "wedgeRectCallout":
    case "wedgeRoundRectCallout":
      return drawn(callout([0.5 + value("adj1", -20_833), 0.5 + value("adj2", 62_500)]));
    case "bentConnector3": {
      const middle = value("adj1", 50_000);
      return drawn(lines([0, 0], [middle, 0], [middle, 1], [1, 1]));
    }
    case "bentConnector2":
      return drawn(lines([0, 0], [1, 0], [1, 1]));
    case "curvedConnector3": {
      const middle = value("adj1", 50_000);
      return drawn([
        ["M", 0, 0],
        ["C", middle, 0, middle, 1, 1, 1],
      ]);
    }
    case "arc": {
      const [start, end] = [
        (adjust["adj1"] ?? 16_200_000) / 60_000,
        (adjust["adj2"] ?? 0) / 60_000,
      ];
      const steps = arcSteps(
        [0.5, 0.5],
        [0.5, 0.5],
        start,
        (((end - start) % 360) + 360) % 360 || 360,
      );
      const angle = (start / 180) * Math.PI;
      return drawn([["M", 0.5 + Math.cos(angle) / 2, 0.5 + Math.sin(angle) / 2], ...steps]);
    }
    case "leftBracket":
    case "leftBrace":
      return drawn([
        ["M", 1, 0],
        ["C", 0.3, 0, 0, 0.05, 0, 0.12],
        ["L", 0, 0.88],
        ["C", 0, 0.95, 0.3, 1, 1, 1],
      ]);
    case "rightBracket":
    case "rightBrace":
      return drawn([
        ["M", 0, 0],
        ["C", 0.7, 0, 1, 0.05, 1, 0.12],
        ["L", 1, 0.88],
        ["C", 1, 0.95, 0.7, 1, 0, 1],
      ]);
    case "wedgeEllipseCallout":
    case "cloudCallout":
      return { shape: "speech", isSimpler: true };
    case "cloud":
    case "irregularSeal1":
    case "irregularSeal2":
    case "pie":
    case "chord":
    case "sun":
    case "smileyFace":
      return { shape: "ellipse", isSimpler: true };
    default:
      return { shape: "rectangle", isSimpler: true };
  }
}

type Known = Record<string, number>;

/** Names that every formula may use. Angles are in 60000ths of a degree. */
function usualNames(w: number, h: number): Known {
  const ss = Math.min(w, h);
  const known: Known = { w, h, ss, ls: Math.max(w, h), l: 0, t: 0, r: w, b: h };
  Object.assign(known, { hc: w / 2, vc: h / 2, cd2: 10_800_000, cd4: 5_400_000, cd8: 2_700_000 });
  Object.assign(known, {
    "3cd4": 16_200_000,
    "3cd8": 8_100_000,
    "5cd8": 13_500_000,
    "7cd8": 18_900_000,
  });
  for (const part of [2, 3, 4, 5, 6, 8, 10, 16, 32]) {
    known[`wd${part}`] = w / part;
    known[`hd${part}`] = h / part;
    known[`ssd${part}`] = ss / part;
  }
  return known;
}

const radians = (angle: number) => (angle / 60_000 / 180) * Math.PI;

function calculate(formula: string, read: (name: string) => number): number {
  const [how, ...names] = formula.trim().split(/\s+/);
  const [x, y, z] = [names[0] ?? "0", names[1] ?? "0", names[2] ?? "0"].map(read) as [
    number,
    number,
    number,
  ];
  switch (how) {
    case "*/":
      return (x * y) / z;
    case "+-":
      return x + y - z;
    case "+/":
      return (x + y) / z;
    case "?:":
      return x > 0 ? y : z;
    case "abs":
      return Math.abs(x);
    case "at2":
      return (Math.atan2(y, x) / Math.PI) * 180 * 60_000;
    case "cat2":
      return x * Math.cos(Math.atan2(z, y));
    case "sat2":
      return x * Math.sin(Math.atan2(z, y));
    case "cos":
      return x * Math.cos(radians(y));
    case "sin":
      return x * Math.sin(radians(y));
    case "tan":
      return x * Math.tan(radians(y));
    case "max":
      return Math.max(x, y);
    case "min":
      return Math.min(x, y);
    case "mod":
      return Math.hypot(x, y, z);
    case "pin":
      return Math.min(Math.max(y, x), z);
    case "sqrt":
      return Math.sqrt(x);
    default:
      return x;
  }
}

/** As many as our data may have, with room for the last curve. */
const MOST_STEPS = 3900;

/** A drawing that someone made with the pen, or that a program wrote. */
function custom(node: Xml, width: number, height: number): FileOutline {
  const known = usualNames(width, height);
  const read = (name: string): number => {
    const number = Number(name);
    return Number.isFinite(number) ? number : (known[name] ?? 0);
  };
  for (const list of ["avLst", "gdLst"]) {
    for (const { attributes } of all(child(node, list), "gd")) {
      const result = calculate(attributes["fmla"] ?? "", read);
      known[attributes["name"] ?? ""] = Number.isFinite(result) ? result : 0;
    }
  }
  const steps: PathStep[] = [];
  for (const path of all(child(node, "pathLst"), "path")) {
    const w = numberOf(path.attributes["w"]) || width;
    const h = numberOf(path.attributes["h"]) || height;
    steps.push(...drawPath(path, read, w, h));
    if (steps.length > MOST_STEPS) return { shape: "rectangle", isSimpler: true };
  }
  return steps.some(([kind]) => kind !== "M")
    ? { shape: "rectangle", path: steps }
    : { shape: "rectangle" };
}

function drawPath(path: Xml, read: (name: string) => number, w: number, h: number): PathStep[] {
  const steps: PathStep[] = [];
  let [atX, atY] = [0, 0];
  const limit = (value: number) => Math.min(Math.max(Number.isFinite(value) ? value : 0, -20), 20);
  const dots = (step: Xml): Dot[] =>
    all(step, "pt").map(({ attributes: { x = "0", y = "0" } }) => [read(x), read(y)]);
  const add = (kind: "M" | "L" | "C", points: Dot[]) => {
    const parts = points.flatMap(([x, y]) => [limit(x / w), limit(y / h)]);
    if (parts.length !== (kind === "C" ? 6 : 2)) return;
    steps.push([kind, ...parts] as PathStep);
    [atX, atY] = points.at(-1)!;
  };
  for (const step of path.children) {
    // A path that begins without a place begins at its corner.
    if (steps.length === 0 && step.name !== "moveTo") steps.push(["M", 0, 0]);
    const points = dots(step);
    if (step.name === "moveTo") add("M", points);
    else if (step.name === "lnTo") add("L", points);
    else if (step.name === "cubicBezTo") add("C", points);
    else if (step.name === "quadBezTo" && points.length === 2) {
      const [[midX, midY], [endX, endY]] = points as [Dot, Dot];
      add("C", [
        [atX + ((midX - atX) * 2) / 3, atY + ((midY - atY) * 2) / 3],
        [endX + ((midX - endX) * 2) / 3, endY + ((midY - endY) * 2) / 3],
        [endX, endY],
      ]);
    } else if (step.name === "arcTo") {
      const { wR = "0", hR = "0", stAng = "0", swAng = "0" } = step.attributes;
      const [rx, ry] = [read(wR), read(hR)];
      const start = degreesOnEllipse(read(stAng) / 60_000, rx, ry);
      const end = degreesOnEllipse((read(stAng) + read(swAng)) / 60_000, rx, ry);
      const angle = (start / 180) * Math.PI;
      const center: Dot = [atX - rx * Math.cos(angle), atY - ry * Math.sin(angle)];
      for (const [, ...curve] of arcSteps(center, [rx, ry], start, limitTurn(end - start))) {
        const [a, b, c, d, e, f] = curve;
        add("C", [
          [a, b],
          [c, d],
          [e, f],
        ]);
      }
    } else if (step.name === "close") steps.push(["Z"]);
  }
  return steps;
}

const limitTurn = (degrees: number) => Math.min(Math.max(degrees, -360), 360);

/** An angle as we see it, turned into the angle that draws an ellipse. Whole turns stay. */
function degreesOnEllipse(degrees: number, rx: number, ry: number): number {
  if (rx === ry || rx === 0 || ry === 0) return degrees;
  const turns = Math.round(degrees / 360) * 360;
  const angle = ((degrees - turns) / 180) * Math.PI;
  return (Math.atan2(Math.sin(angle) * rx, Math.cos(angle) * ry) / Math.PI) * 180 + turns;
}

/** Null when nobody said what shape it is. */
export function readOutline(
  properties: Xml | undefined,
  width: number,
  height: number,
): FileOutline | null {
  const [w, h] = [Math.max(width, 1), Math.max(height, 1)];
  const drawing = child(properties, "custGeom");
  if (drawing) return custom(drawing, w, h);
  const named = child(properties, "prstGeom");
  if (!named) return null;
  const adjust = Object.fromEntries(
    all(find(named, "avLst"), "gd").map(({ attributes }) => [
      attributes["name"] ?? "",
      numberOf(/^val (-?\d+)$/.exec(attributes["fmla"] ?? "")?.[1]),
    ]),
  );
  const { prst = "rect" } = named.attributes;
  return preset(prst, adjust, w, h);
}
