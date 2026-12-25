import { describe, expect, test } from "vitest";
import { builtInThemes, contrast } from "../theme";
import { builtInDesigns, designOf, findDesign } from "./designs";
import type { Design, PresentationSlide } from "./model";
import { wideSize } from "./model";
import type { DrawnBox } from "./page";
import { backgroundOf, drawPage, presentationSlides, slideName } from "./page";
import { box, inSlot, slideWith } from "./testing";
import { emptyParagraph } from "./words";

const sapphire = designOf(builtInThemes[0]!);
const draw = (slide: PresentationSlide, design = sapphire) => drawPage(slide, design, wideSize);
const first = (slide: PresentationSlide, design?: Design) =>
  draw(slide, design).objects[0] as DrawnBox;

describe("what the church can see", () => {
  const slide = slideWith(
    [
      inSlot("a", "title"),
      { ...inSlot("b", "body", "Grace"), prompt: "Your first point" },
      { ...box("c", "Not yet"), hidden: true },
      { id: "d", kind: "picture", slot: "picture", fit: "cover", frame: wideSizeFrame() },
      box("e"),
    ],
    { notes: "Tell the story of the boat" },
  );

  test("no notes, prompts, empty places or hidden objects", () => {
    const [made] = presentationSlides({ id: "p", title: "", slides: [slide] }, sapphire);
    expect(made!.page!.objects.map(({ id }) => id)).toEqual(["b"]);
    const all = JSON.stringify(made);
    for (const secret of ["boat", "first point", "Not yet"]) expect(all).not.toContain(secret);
  });

  test("the one who edits sees what to do in the empty places", () => {
    const prompt = () => "Click to add title";
    const { objects } = drawPage(slide, sapphire, wideSize, { prompt });
    const title = objects.find(({ id }) => id === "a") as DrawnBox;
    expect(title.text!.isPrompt).toBe(true);
    expect(title.text!.paragraphs[0]!.runs[0]!.text).toBe("Click to add title");
    expect(objects.map(({ id }) => id)).toEqual(["a", "b", "e"]);
  });

  test("a place for a picture asks for one", () => {
    const waiting = slideWith([{ id: "a", kind: "picture", slot: "picture", fit: "cover" }], {
      layout: "side",
    });
    const prompt = () => "Click to add a picture";
    const [picture] = drawPage(waiting, sapphire, wideSize, { prompt }).objects;
    expect(picture).toMatchObject({ kind: "picture", prompt: { isPrompt: true } });
    expect(draw(waiting).objects).toEqual([]);
  });
});

function wideSizeFrame() {
  return { x: 0, y: 0, ...wideSize };
}

describe("style", () => {
  test("comes from the letters, then the box, then the layout, then the design", () => {
    const { text } = first(slideWith([inSlot("a", "body", "x")]));
    expect(text!.paragraphs[0]).toMatchObject({ align: "left", marker: "•" });
    expect(text!.paragraphs[0]!.runs[0]).toMatchObject({ size: 34, color: "#f8fafe", weight: 600 });
    const own = { ...inSlot("a", "body"), size: 50 };
    own.words = [{ runs: [{ text: "x" }, { text: "y", size: 12, color: "accent1", bold: false }] }];
    const { runs } = first(slideWith([own])).text!.paragraphs[0]!;
    expect(runs.map(({ size }) => size)).toEqual([50, 12]);
    expect(runs[1]).toMatchObject({ color: sapphire.colors.accent1, weight: 400 });
  });

  test("a change of design reaches words that chose nothing themselves", () => {
    const slide = slideWith([inSlot("a", "title", "x")]);
    const [one, two] = [builtInDesigns[0]!, builtInDesigns[1]!].map((design) => {
      return (draw(slide, design).objects.at(-1) as DrawnBox).text!.paragraphs[0]!.runs[0]!;
    });
    expect(one!.color).not.toBe(two!.color);
    expect(one!.font).not.toBe(two!.font);
  });

  test("words on a shape are readable on its colour", () => {
    const white = first(slideWith([box("a", "x", { fill: { color: "#ffffff" } })]));
    expect(white.text!.paragraphs[0]!.runs[0]!.color).toBe(sapphire.colors.back);
    const dark = first(slideWith([box("a", "x", { fill: { color: "#000000" } })]));
    expect(dark.text!.paragraphs[0]!.runs[0]!.color).toBe(sapphire.colors.text);
  });

  test("numbers count on each level, and start again after a point", () => {
    const item = (list: "number" | "bullet", level = 0) => ({
      list,
      level,
      runs: [{ text: "x" }],
    });
    const words = [
      item("number"),
      item("number", 1),
      item("number", 1),
      item("number"),
      item("bullet"),
      item("number"),
    ];
    const markers = first(slideWith([box("a", "", { words })])).text!.paragraphs;
    expect(markers.map(({ marker }) => marker)).toEqual(["1.", "a.", "b.", "2.", "•", "1."]);
  });

  test("small words of a look are small on layouts too", () => {
    const small = { ...sapphire, look: { ...sapphire.look, size: 50 } };
    const slide = slideWith([inSlot("a", "body", "x")]);
    expect(first(slide, small).text!.paragraphs[0]!.runs[0]!.size).toBe(17);
  });
});

describe("steps", () => {
  const points = inSlot("points", "body", "One\nTwo\nThree");
  points.words[1]!.level = 1;

  test("objects and points come one after the other, small points with their own", () => {
    const page = draw(
      slideWith([inSlot("title", "title", "T"), points, box("x", "x"), box("y", "y")], {
        builds: [
          { object: "points", effect: "fade", byPoint: true },
          { object: "x", effect: "appear" },
          { object: "y", effect: "appear", together: true },
        ],
      }),
    );
    expect(page.steps).toBe(3);
    const [title, body, x, y] = page.objects as DrawnBox[];
    expect(title!.step).toBeUndefined();
    expect(body!.text!.paragraphs.map(({ step }) => step)).toEqual([1, 1, 2]);
    expect([x!.step, y!.step]).toEqual([3, 3]);
  });

  test("an empty place is not a step", () => {
    const slide = slideWith([inSlot("a", "body")], { builds: [{ object: "a", effect: "fade" }] });
    expect(draw(slide).steps).toBe(0);
  });
});

test("a table draws its words, its first row and cells that are joined", () => {
  const cell = (text: string) => ({ words: [{ runs: [{ text }] }] });
  const page = draw(
    slideWith([
      {
        id: "t",
        kind: "table",
        frame: wideSizeFrame(),
        columns: [1, 2],
        header: true,
        bands: true,
        rows: [
          [{ ...cell("Day"), across: 2 }, null],
          [cell("a"), cell("b")],
          [cell("c"), { ...cell("d"), fill: { color: "accent2" }, down: 1 }],
        ],
      },
      {
        id: "l",
        kind: "line",
        frame: wideSizeFrame(),
        rising: true,
        start: "dot",
        end: "arrow",
        stroke: { color: "accent1", width: 2 },
      },
    ]),
  );
  const [table, line] = page.objects;
  expect(table).toMatchObject({ kind: "table", rows: [[{ across: 2 }, null], {}, {}] });
  expect(line).toMatchObject({ rising: true, end: "arrow", stroke: { color: "#f4bd3f" } });
});

test("a slide may have a background and a drawing of its own", () => {
  const daybreak = builtInDesigns[0]!;
  const slide = slideWith([], { background: { color: "accent1", glow: "back", dim: 10 } });
  expect(backgroundOf(slide, daybreak)).toMatchObject({ background: "#ffd27a", glow: "#2b2350" });
  expect(backgroundOf(slide, daybreak).picture).toBeUndefined();
  expect(backgroundOf(slideWith([]), daybreak).picture).toBe("starter:sunrise");
  expect(draw(slideWith([]), daybreak).objects.length).toBeGreaterThan(0);
  expect(draw(slideWith([], { decor: "none" }), daybreak).objects).toEqual([]);
});

test("a slide is called by its title, or by its first words", () => {
  expect(slideName(slideWith([box("a", "Two"), inSlot("b", "title", " One\nof us ")]))).toBe(
    "One of us",
  );
  expect(slideName(slideWith([box("a", "\nTwo")]))).toBe("Two");
  expect(slideName(slideWith([{ ...box("a"), words: [emptyParagraph()] }]))).toBe("");
});

describe("designs", () => {
  test("a presentation finds its own, ours, a look, and else the one of the church", () => {
    const own = { ...builtInDesigns[1]!, id: "file" };
    const find = (part: object) => findDesign(part, builtInThemes, "forest").id;
    expect(find({})).toBe("forest");
    expect(find({ theme: "river" })).toBe("river");
    expect(find({ theme: "design:olive" })).toBe("design:olive");
    expect(find({ theme: "gone" })).toBe("forest");
    expect(find({ design: own })).toBe("file");
    expect(find({ design: own, theme: "file" })).toBe("file");
    expect(find({ design: own, theme: "river" })).toBe("river");
  });

  test.each([...builtInDesigns, ...builtInThemes.map(designOf)])(
    "words of $name can be read from the last row",
    ({ colors, heading }) => {
      const behind = colors.back;
      expect(contrast(colors.text, behind)).toBeGreaterThanOrEqual(7);
      expect(contrast(colors.soft, behind)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.accent1, behind)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.text, colors.panel)).toBeGreaterThanOrEqual(4.5);
      expect(["accent1", undefined]).toContain(heading?.color);
    },
  );
});
