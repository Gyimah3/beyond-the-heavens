import { expect, test } from "vitest";
import { builtInDesigns, designOf } from "../slides/designs";
import { newSlide } from "../slides/edit";
import type { Presentation, PresentationSlide, SlideObject } from "../slides/model";
import { classicSize, shapes, slideLayouts, wideSize } from "../slides/model";
import { drawPage } from "../slides/page";
import { counter } from "../slides/testing";
import { builtInThemes } from "../theme";
import { seenPart } from "./drawings";
import { readPowerPoint } from "./read";
import type { WriteOptions } from "./write";
import { writePowerPoint } from "./write";
import { parseXml } from "./xml";
import { openZip } from "./zip";

const picture = { bytes: Uint8Array.of(1, 2, 3), type: "png" as const, width: 200, height: 100 };
const slide = (
  objects: SlideObject[],
  part: Partial<PresentationSlide> = {},
): PresentationSlide => ({
  id: "one",
  layout: "blank",
  notes: "",
  objects,
  ...part,
});
const box = (
  id: string,
  part: Partial<Extract<SlideObject, { kind: "box" }>> = {},
): SlideObject => ({
  id,
  kind: "box",
  shape: "rectangle",
  frame: { x: 100, y: 100, width: 300, height: 80 },
  words: [{ runs: [{ text: "Grace" }] }],
  ...part,
});

async function write(
  slides: PresentationSlide[],
  part: Partial<WriteOptions> & { size?: Presentation["size"] } = {},
) {
  const { size, ...options } = part;
  const bytes = await writePowerPoint({
    presentation: { id: "p", title: "Harvest & thanks", slides, ...(size && { size }) },
    design: builtInDesigns[0]!,
    picture: () => Promise.resolve(picture),
    background: () => Promise.resolve(null),
    fit: () => 1,
    prompt: () => "Write here",
    ...options,
  });
  const file = new Blob([bytes]);
  const zip = await openZip(file);
  const text = async (name: string) => (await zip.file(name))!.text();
  return { file, zip, text, read: await readPowerPoint(file, counter("read")) };
}

test("everything on a slide comes back when the file is opened again", async () => {
  const words: SlideObject = box("words", {
    rotation: 20,
    fill: { color: "accent1", to: "accent2", angle: 90 },
    stroke: { color: "#ff0000", width: 3, dash: "dash" },
    shadow: true,
    anchor: "bottom",
    words: [
      {
        align: "right",
        runs: [
          { text: "Grace & ", bold: true, size: 40, color: "#00ff00" },
          { text: "peace", italic: true, underline: true, strike: true, font: "Courier New" },
          { text: "2", raised: "up" },
        ],
      },
      { list: "bullet", level: 1, spacing: 1.5, before: 6, runs: [{ text: "One\nTwo" }] },
      { list: "number", runs: [{ text: "First" }] },
      { runs: [{ text: "" }] },
    ],
  });
  const line: SlideObject = {
    id: "line",
    kind: "line",
    rising: true,
    frame: { x: 10, y: 20, width: 100, height: 50 },
    stroke: { color: "accent1", width: 2 },
    start: "dot",
    end: "arrow",
  };
  const table: SlideObject = {
    id: "table",
    kind: "table",
    frame: { x: 50, y: 300, width: 400, height: 100 },
    columns: [1, 3],
    heights: [1, 1],
    header: true,
    rows: [
      [{ across: 2, words: [{ runs: [{ text: "Sabbath" }] }] }, null],
      [{ words: [{ runs: [{ text: "9:00" }] }] }, { words: [{ runs: [{ text: "Study" }] }] }],
    ],
  };
  const { read } = await write([
    slide([words, line, table], { notes: "Greet\n\nWait", hidden: true }),
  ]);
  expect(read.missing).toEqual([]);
  const [back] = read.slides;
  expect(back).toMatchObject({ notes: "Greet\n\nWait", hidden: true });
  const [first, second, third] = back!.objects;
  expect(first).toMatchObject({
    kind: "box",
    rotation: 20,
    frame: { x: 100, y: 100, width: 300, height: 80 },
    fill: { angle: 90 },
    stroke: { color: "#ff0000", width: 3, dash: "dash" },
    shadow: true,
    anchor: "bottom",
  });
  if (first?.kind !== "box") throw new Error("A box became something else");
  const [grace, points, number, empty] = first.words;
  expect(grace).toMatchObject({ align: "right" });
  expect(grace!.runs).toMatchObject([
    { text: "Grace & ", bold: true, color: "#00ff00" },
    { text: "peace", italic: true, underline: true, strike: true, font: "Courier New" },
    { text: "2", raised: "up" },
  ]);
  // The most usual size is the one of the box.
  expect(first.size).toBe(40);
  expect(points).toMatchObject({ list: "bullet", level: 1, before: 6 });
  expect(points!.runs.map(({ text }) => text).join("")).toBe("One\nTwo");
  expect(number).toMatchObject({ list: "number" });
  expect(empty!.runs[0]!.text).toBe("");
  expect(second).toMatchObject({ kind: "line", rising: true, start: "dot", end: "arrow" });
  expect(third).toMatchObject({
    kind: "table",
    rows: [
      [{ across: 2, words: [{ runs: [{ text: "Sabbath" }] }] }, null],
      [{}, {}],
    ],
  });
});

test("each shape keeps its outline", async () => {
  const all = shapes.map((shape, index) =>
    box(shape, { shape, fill: { color: "accent1" }, flip: index % 2 ? "x" : "y", round: 0.3 }),
  );
  const own = box("own", {
    path: [["M", 0, 0], ["C", 0.2, 0, 1, 0.5, 1, 1], ["L", 0, 1], ["Z"]],
    fill: { color: "accent1", opacity: 50 },
  });
  const { read, text } = await write([slide([...all, own])]);
  const objects = read.slides[0]!.objects;
  expect(objects).toHaveLength(shapes.length + 1);
  for (const [index, object] of objects.entries()) {
    if (object.kind !== "box") throw new Error("A shape became something else");
    const isUsual = ["rectangle", "rounded", "ellipse"].includes(shapes[index] ?? "");
    expect([shapes[index], object.path === undefined]).toEqual([shapes[index], isUsual]);
  }
  expect(objects.at(-1)).toMatchObject({ fill: { opacity: 50 } });
  // The words stay where they were, inside the narrow part of a triangle too.
  const [before, after] = [all[shapes.indexOf("triangle")]!, objects[shapes.indexOf("triangle")]!];
  const insetOf = (object: SlideObject) => {
    const drawn = drawPage(slide([object]), builtInDesigns[0]!, wideSize).objects.at(-1)!;
    return drawn.kind === "box" ? drawn.text!.inset.map(Math.round) : [];
  };
  expect(insetOf(after)).toEqual(insetOf(before));
  // An ellipse of the file keeps room around its words by itself, so that must not count twice.
  const xml = await text("ppt/slides/slide1.xml");
  const room = Number(/prst="ellipse".*?lIns="(\d+)"/s.exec(xml)?.[1]) / 12_700;
  expect(room).toBeCloseTo(7.2, 0);
});

test("pictures are in the file once, and show the same part", async () => {
  const frame = { x: 0, y: 0, width: 100, height: 100 };
  const one: SlideObject = {
    id: "a",
    kind: "picture",
    picture: "x",
    about: "A field",
    fit: "cover",
    frame,
  };
  const lost: SlideObject = { id: "b", kind: "picture", picture: "lost", fit: "cover", frame };
  const { read, zip, text } = await write([slide([one, { ...one, id: "c", opacity: 40 }, lost])], {
    picture: (id) => Promise.resolve(id === "lost" ? null : picture),
  });
  expect([...zip.names].filter((name) => name.includes("media/"))).toEqual([
    "ppt/media/image1.png",
  ]);
  expect(read.slides[0]!.objects).toMatchObject([
    { kind: "picture", about: "A field", crop: { left: 0.25, right: 0.25, top: 0, bottom: 0 } },
    { kind: "picture", opacity: 40 },
  ]);
  expect(await text("ppt/slides/_rels/slide1.xml.rels")).toContain("../media/image1.png");

  const part = { frame, focus: { x: 0, y: 100 } };
  const size = { width: 200, height: 100 };
  expect(seenPart({ ...part, fit: "cover" }, size).crop).toMatchObject({ left: 0, right: 0.5 });
  expect(seenPart({ ...part, fit: "contain" }, size).frame).toEqual({
    x: 0,
    y: 50,
    width: 100,
    height: 50,
  });
  expect(seenPart({ ...part, fit: "stretch" }, size)).toEqual({
    frame,
    crop: { left: 0, top: 0, right: 0, bottom: 0 },
  });
});

test("a place without words waits in the file too", async () => {
  const empty = newSlide("content", counter());
  const { read, text } = await write([empty]);
  expect(await text("ppt/slides/slide1.xml")).not.toContain("<a:t>");
  expect(read.slides[0]!.objects.map(({ slot }) => slot)).toEqual(["title", "body"]);
});

test("the background is painted when it is more than one color", async () => {
  const slides = [slide([]), slide([], { id: "two", background: { color: "#ff0000" } })];
  const asked: string[] = [];
  const { zip, text } = await write(slides, {
    background: (look) => {
      asked.push(look.background);
      return Promise.resolve(look.background === "#ff0000" ? null : picture);
    },
  });
  expect(asked).toHaveLength(2);
  expect(zip.names.has("ppt/media/image1.png")).toBe(true);
  expect(await text("ppt/slides/slide2.xml")).toContain(
    '<p:bg><p:bgPr><a:solidFill><a:srgbClr val="FF0000">',
  );
  expect(await text("ppt/slides/slide1.xml")).not.toContain("<p:bg>");
});

test("steps, groups and the change to the next slide come along", async () => {
  const points = box("points", { words: ["One", "Two"].map((text) => ({ runs: [{ text }] })) });
  const grouped = [
    box("a", { group: "g" }),
    box("b", { group: "g", frame: { x: 500, y: 0, width: 50, height: 60 } }),
  ];
  const { read } = await write([
    slide([points, ...grouped], {
      transition: { kind: "push", time: 0.7 },
      builds: [
        { object: "points", effect: "fade", byPoint: true },
        { object: "a", effect: "appear" },
        { object: "b", effect: "appear", together: true },
      ],
    }),
  ]);
  const [back] = read.slides;
  const [first, a, b] = back!.objects;
  expect(back!.transition).toEqual({ kind: "push", time: 0.7 });
  expect(back!.builds).toEqual([
    { object: first!.id, effect: "fade", byPoint: true },
    { object: a!.id, effect: "appear" },
    { object: b!.id, effect: "appear", together: true },
  ]);
  expect(a!.group).toBe(b!.group);
  expect(a!.group).toBeDefined();
  expect(first!.group).toBeUndefined();
  expect(b!.frame).toEqual({ x: 500, y: 0, width: 50, height: 60 });
});

test("all designs and layouts can be written, with titles where Office looks for them", async () => {
  for (const design of [...builtInDesigns, designOf(builtInThemes[0]!)]) {
    const next = counter();
    const slides = slideLayouts.map((layout) => {
      const made = newSlide(layout, next);
      made.objects = made.objects.map((object) =>
        object.kind === "box" ? { ...object, words: [{ runs: [{ text: "Hope" }] }] } : object,
      );
      return { ...made, id: next(), ...(layout === "two" && { decor: "none" }) };
    });
    const { zip, read, text } = await write(slides, { design, size: classicSize, fit: () => 0.5 });
    for (const name of zip.names) {
      if (/\.(xml|rels)$/.test(name)) parseXml(await text(name));
    }
    expect(read.missing).toEqual([]);
    expect(read.size).toEqual(classicSize);
    expect(read.slides.map(({ layout }) => layout).slice(0, 6)).toEqual(slideLayouts.slice(0, 6));
    expect(await text("ppt/slides/slide1.xml")).toContain('<p:ph type="ctrTitle"/>');
    // Nothing that only the operator sees may be in it.
    expect(await text("ppt/slides/slide9.xml")).not.toContain("Write here");
    const title = drawPage(read.slides[1]!, read.design, read.size).objects.find(
      (object) => object.kind === "box" && object.text?.paragraphs[0]!.runs[0]!.text === "Hope",
    );
    expect(title).toBeDefined();
  }
}, 30_000);
