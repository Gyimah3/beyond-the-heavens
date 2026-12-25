import { describe, expect, test } from "vitest";
import type { PathStep } from "../slides/model";
import { readOutline } from "./outline";
import { parseXml } from "./xml";

const outline = (xml: string, width = 200, height = 100) =>
  readOutline(parseXml(`<spPr>${xml}</spPr>`), width, height);
const preset = (name: string, adjust: Record<string, number> = {}, width = 200, height = 100) => {
  const list = Object.entries(adjust).map(
    ([key, value]) => `<gd name="${key}" fmla="val ${value}"/>`,
  );
  return outline(
    `<prstGeom prst="${name}"><avLst>${list.join("")}</avLst></prstGeom>`,
    width,
    height,
  )!;
};
const corners = (path: PathStep[] = []) =>
  path.flatMap(([kind, ...parts]) =>
    kind === "Z"
      ? []
      : [(parts as number[]).slice(-2).map((part) => Math.round(part * 1000) / 1000)],
  );
/** Where the drawing reaches, so that nothing hangs out of its frame. */
const reach = (path: PathStep[] = []) => {
  const all = corners(path).flat();
  return [Math.min(...all), Math.max(...all)];
};

describe("shapes with a name", () => {
  test.each([
    ["rect", { shape: "rectangle" }],
    ["ellipse", { shape: "ellipse" }],
    ["star5", { shape: "star" }],
    ["roundRect", { shape: "rounded", round: 0.166_67 }],
    ["flowChartTerminator", { shape: "rounded", round: 0.5 }],
    ["triangle", { shape: "triangle" }],
    ["rightArrow", { shape: "arrowRight" }],
    ["downArrow", { shape: "arrowDown" }],
    ["cloudCallout", { shape: "speech", isSimpler: true }],
    ["cloud", { shape: "ellipse", isSimpler: true }],
    ["funnel", { shape: "rectangle", isSimpler: true }],
  ])("%s", (name, expected) => {
    expect(preset(name)).toEqual(expected);
  });

  test("nobody said what it is", () => {
    expect(outline("")).toBeNull();
  });

  test.each([
    [
      "triangle",
      { adj: 0 },
      [
        [0, 0],
        [1, 1],
        [0, 1],
      ],
    ],
    [
      "parallelogram",
      { adj: 50_000 },
      [
        [0.25, 0],
        [1, 0],
        [0.75, 1],
        [0, 1],
      ],
    ],
    [
      "trapezoid",
      { adj: 50_000 },
      [
        [0.25, 0],
        [0.75, 0],
        [1, 1],
        [0, 1],
      ],
    ],
    [
      "homePlate",
      {},
      [
        [0, 0],
        [0.75, 0],
        [1, 0.5],
        [0.75, 1],
        [0, 1],
      ],
    ],
    [
      "chevron",
      {},
      [
        [0, 0],
        [0.75, 0],
        [1, 0.5],
        [0.75, 1],
        [0, 1],
        [0.25, 0.5],
      ],
    ],
    [
      "bentConnector3",
      { adj1: 25_000 },
      [
        [0, 0],
        [0.25, 0],
        [0.25, 1],
        [1, 1],
      ],
    ],
    [
      "bentConnector2",
      {},
      [
        [0, 0],
        [1, 0],
        [1, 1],
      ],
    ],
    [
      "curvedConnector3",
      {},
      [
        [0, 0],
        [1, 1],
      ],
    ],
    [
      "snip1Rect",
      { adj: 50_000 },
      [
        [0, 0],
        [0.75, 0],
        [1, 0.5],
        [1, 1],
        [0, 1],
        [0, 0],
      ],
    ],
  ])("%s goes through its corners", (name, adjust, expected) => {
    expect(corners(preset(name, adjust as Record<string, number>).path)).toEqual(expected);
  });

  test("arrows point where their name says", () => {
    const adjust = { adj1: 60_000, adj2: 100_000 };
    const tip = (name: string) => corners(preset(name, adjust, 100, 100).path)[3];
    expect(tip("rightArrow")).toEqual([1, 0.5]);
    expect(tip("leftArrow")).toEqual([0, 0.5]);
    expect(tip("upArrow")).toEqual([0.5, 0]);
    expect(tip("downArrow")).toEqual([0.5, 1]);
  });

  test.each([
    [
      [-100_000, 0],
      [-0.5, 0.5],
    ],
    [
      [100_000, 0],
      [1.5, 0.5],
    ],
    [
      [0, -100_000],
      [0.5, -0.5],
    ],
    [
      [0, 100_000],
      [0.5, 1.5],
    ],
  ])("a speech bubble with its tail at %j", ([adj1, adj2], tip) => {
    const { path } = preset("wedgeRectCallout", { adj1: adj1!, adj2: adj2! });
    expect(corners(path)).toContainEqual(tip);
    expect(corners(path)).toHaveLength(7);
  });

  test.each([
    "round1Rect",
    "round2SameRect",
    "round2DiagRect",
    "snip2SameRect",
    "snip2DiagRect",
    "plus",
    "mathPlus",
    "frame",
    "arc",
    "leftBrace",
    "rightBracket",
    "star4",
    "star8",
    "star24",
  ])("%s stays inside its frame", (name) => {
    const { path, isSimpler } = preset(name);
    expect(isSimpler).toBeUndefined();
    const [low, high] = reach(path);
    expect(low).toBeGreaterThanOrEqual(0);
    expect(high).toBeLessThanOrEqual(1);
  });
});

describe("drawings of their own", () => {
  const drawn = (steps: string, guides = "", size = 'w="100" h="100"') =>
    outline(
      `<custGeom><gdLst>${guides}</gdLst><pathLst><path ${size}>${steps}</path></pathLst></custGeom>`,
      100,
      100,
    )!;
  const to = (x: string, y: string) => `<lnTo><pt x="${x}" y="${y}"/></lnTo>`;

  test.each([
    ["*/ 50 2 4", 25],
    ["+- 50 20 10", 60],
    ["+/ 50 10 2", 30],
    ["?: 0 1 30", 30],
    ["?: 1 40 30", 40],
    ["abs -20", 20],
    ["at2 1 1", 2_700_000],
    ["cat2 50 3 4", 30],
    ["sat2 50 3 4", 40],
    ["cos 50 0", 50],
    ["sin 50 5400000", 50],
    ["tan 50 2700000", 50],
    ["max 20 30", 30],
    ["min 20 30", 20],
    ["mod 3 4 12", 13],
    ["pin 10 5 30", 10],
    ["sqrt 400", 20],
    ["val 35", 35],
    ["*/ 1 1 0", 0],
  ])("works out %s", (formula, expected) => {
    const { path } = drawn(to("a", "0"), `<gd name="a" fmla="${formula}"/>`);
    // Places far outside are brought near.
    expect((path![1] as number[])[1]).toBeCloseTo(Math.min(expected / 100, 20));
  });

  test("a curve, and an arc of an ellipse, end where they should", () => {
    const { path } = drawn(
      '<moveTo><pt x="100" y="50"/></moveTo><arcTo wR="50" hR="25" stAng="0" swAng="10800000"/><cubicBezTo><pt x="0" y="0"/><pt x="0" y="0"/><pt x="50" y="0"/></cubicBezTo><close/>',
    );
    expect(corners(path)).toEqual([
      [1, 0.5],
      [0.5, 0.75],
      [0, 0.5],
      [0.5, 0],
    ]);
  });

  test("steps with missing points are left out, and an endless drawing is a rectangle", () => {
    expect(drawn("<moveTo/><cubicBezTo/>").path).toBeUndefined();
    expect(drawn(to("1", "1").repeat(5000))).toEqual({ shape: "rectangle", isSimpler: true });
    expect(drawn(to("50", "50"), "", "").path).toEqual([
      ["M", 0, 0],
      ["L", 0.5, 0.5],
    ]);
  });
});
