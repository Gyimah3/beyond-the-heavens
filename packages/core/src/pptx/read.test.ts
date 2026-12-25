import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import type { BoxObject, LineObject, PictureObject, TableObject } from "../slides/model";
import { drawPage, slideLines } from "../slides/page";
import { counter } from "../slides/testing";
import { readPowerPoint, withMedia } from "./read";
import type { TestSlide } from "./testing";
import { at, contentLayout, fileOf, layoutXml, line, partsOf, shape } from "./testing";
import { FileProblem, writeZip } from "./zip";

const read = async (...slides: TestSlide[]) => readPowerPoint(await fileOf({ slides }), counter());
const objectsOf = async (slide: TestSlide) => (await read(slide)).slides[0]!.objects;
const first = async (shapes: string, slide: TestSlide = {}) =>
  (await objectsOf({ shapes, ...slide }))[0];
const box = async (parts: Parameters<typeof shape>[0]) => (await first(shape(parts))) as BoxObject;
const solid = (color: string) => `<a:solidFill>${color}</a:solidFill>`;
const rectangle = `${at(10, 20, 100, 50)}<a:prstGeom prst="rect"/>`;

describe("words", () => {
  test("take their place, size, font and list from the slide, the layout and the master", async () => {
    const { slides, design, size } = await read({
      shapes:
        shape({ id: 2, place: '<p:ph type="title"/>', text: line("Grace") }) +
        shape({
          id: 3,
          place: '<p:ph idx="1"/>',
          text:
            line("One") +
            line("Smaller", "", '<a:pPr lvl="1"/>') +
            line("No point", "", "<a:pPr><a:buNone/></a:pPr>"),
        }),
    });
    expect(size).toEqual({ width: 960, height: 540 });
    const [title, body] = slides[0]!.objects as [BoxObject, BoxObject];
    expect(title).toMatchObject({
      slot: "title",
      frame: { x: 60, y: 20, width: 840, height: 90 },
      size: 44,
      anchor: "middle",
      fit: "shrink",
    });
    expect(title.words).toEqual([
      { align: "left", list: "none", runs: [{ text: "Grace", color: "text", bold: false }] },
    ]);
    expect(body).toMatchObject({ slot: "body", size: 28, anchor: "top", fit: "none" });
    expect(body.words.map(({ list, level }) => [list, level])).toEqual([
      ["bullet", undefined],
      ["bullet", 1],
      ["none", undefined],
    ]);
    expect(body.words[0]!.before).toBeCloseTo(6.7);
    expect(body.words[1]!.runs[0]!.size).toBe(24);
    expect(design.fonts).toEqual({ heading: "Cambria", body: "Calibri" });
    expect(design.colors).toMatchObject({ back: "#ffffff", text: "#101010", accent1: "#4f81bd" });
  });

  test("keep every style of their letters", async () => {
    const { words, size } = await box({
      properties: rectangle,
      text:
        `<a:p><a:pPr algn="ctr"><a:lnSpc><a:spcPct val="150000"/></a:lnSpc><a:spcAft><a:spcPts val="600"/></a:spcAft></a:pPr>` +
        `<a:r><a:rPr sz="3000" b="1" i="1" u="sng" strike="sngStrike" baseline="30000">${solid('<a:srgbClr val="FF0000"/>')}<a:latin typeface="Verdana"/></a:rPr><a:t>Grace </a:t></a:r>` +
        `<a:r><a:rPr sz="3000" cap="all"/><a:t>and</a:t></a:r><a:br/><a:fld type="slidenum"><a:t>9</a:t></a:fld></a:p>` +
        `<a:p><a:pPr><a:lnSpc><a:spcPts val="3600"/></a:lnSpc><a:buAutoNum type="arabicPeriod"/></a:pPr><a:endParaRPr sz="3000"/></a:p>`,
    });
    expect(size).toBe(30);
    expect(words[0]).toMatchObject({ align: "center", spacing: 1.5 });
    expect(words[0]!.runs).toEqual([
      {
        text: "Grace ",
        bold: true,
        italic: true,
        underline: true,
        strike: true,
        raised: "up",
        color: "#ff0000",
        font: "Verdana",
      },
      { text: "AND", bold: false, color: "text" },
      { text: "\n1", size: 18, bold: false, color: "text" },
    ]);
    expect(words[1]).toMatchObject({ list: "number", before: 6, runs: [{ text: "" }] });
  });

  test("a link looks like one, but goes nowhere", async () => {
    const slide = {
      shapes: shape({
        properties: rectangle,
        text: '<a:p><a:r><a:rPr><a:hlinkClick r:id="link"/></a:rPr><a:t>Our page</a:t></a:r></a:p>',
      }),
      relations: { link: ["hyperlink", "https://example.org/"] as [string, string] },
    };
    const file = await read(slide);
    const [link] = file.slides[0]!.objects as [BoxObject];
    expect(link.words[0]!.runs[0]).toMatchObject({ underline: true, color: "#0000ff" });
    expect(JSON.stringify(file)).not.toContain("example.org");
  });

  test("that are turned, or that never break, keep their place", async () => {
    const turned = await box({
      properties: at(100, 100, 40, 200),
      body: '<a:bodyPr vert="vert270" lIns="0"/>',
      text: line("Up"),
    });
    expect(turned).toMatchObject({
      rotation: 270,
      frame: { x: 20, y: 180, width: 200, height: 40 },
    });
    expect(turned.inset).toEqual([0, 3.6, 7.2, 3.6]);
    const open = await box({
      properties: at(100, 100, 100, 20),
      body: '<a:bodyPr wrap="none"/>',
      text: line("Long", "", '<a:pPr algn="r"/>'),
    });
    expect(open.frame).toEqual({ x: 70, y: 100, width: 130, height: 20 });
  });

  test("an empty place is a place for the editor, and is never shown", async () => {
    const { slides, design, size } = await read({
      shapes:
        shape({ place: '<p:ph type="title"/>', text: "<a:p/>" }) +
        shape({ place: '<p:ph type="ftr"/>' }),
    });
    expect(slides[0]!.objects).toHaveLength(1);
    expect(drawPage({ ...slides[0]!, decor: "none" }, design, size).objects).toEqual([]);
  });
});

describe("shapes", () => {
  test("take fill, line and shadow from themselves or from their style", async () => {
    const own = await box({
      properties: `${at(10, 20, 100, 50, 'rot="2700000" flipH="1"')}<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 50000"/></a:avLst></a:prstGeom>${solid('<a:schemeClr val="accent1"><a:lumMod val="60000"/><a:lumOff val="40000"/><a:alpha val="50000"/></a:schemeClr>')}<a:ln w="38100">${solid('<a:prstClr val="black"/>')}<a:prstDash val="sysDot"/></a:ln>`,
    });
    expect(own).toMatchObject({
      shape: "rounded",
      round: 0.5,
      rotation: 45,
      flip: "x",
      fill: { color: "accent1:40", opacity: 50 },
      stroke: { color: "#000000", width: 3, dash: "dot" },
    });
    const styled = await box({
      properties: rectangle,
      style:
        '<a:lnRef idx="1"><a:schemeClr val="accent2"/></a:lnRef><a:fillRef idx="2"><a:schemeClr val="accent1"/></a:fillRef><a:effectRef idx="1"/><a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef>',
      text: line("On it"),
    });
    expect(styled).toMatchObject({
      fill: { color: "accent1", angle: 90 },
      stroke: { color: "accent2", width: 2 },
      shadow: true,
      words: [{ runs: [{ color: "back" }] }],
    });
    // Someone took the colour away, so the style has no say.
    const none = await box({
      properties: `${rectangle}<a:noFill/><a:ln><a:noFill/></a:ln>`,
      style: '<a:lnRef idx="1"/><a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef>',
      text: line("Bare"),
    });
    expect(none.fill).toBeUndefined();
    expect(none.stroke).toBeUndefined();
  });

  test("lines know where they go and where their arrows are", async () => {
    const connector = (flip: string) =>
      `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="4"/><p:nvPr/></p:nvCxnSpPr><p:spPr>${at(10, 20, 100, 50, flip)}<a:prstGeom prst="line"/><a:ln>${solid('<a:schemeClr val="tx1"/>')}<a:tailEnd type="triangle"/><a:headEnd type="oval"/></a:ln></p:spPr></p:cxnSp>`;
    expect(await first(connector(""))).toMatchObject({ kind: "line", start: "dot", end: "arrow" });
    const back = (await first(connector('flipH="1"'))) as LineObject;
    expect(back).toMatchObject({ rising: true, start: "arrow", end: "dot" });
  });

  test("groups are taken apart where they stand, and stay together", async () => {
    const inner = shape({
      properties: `${at(0, 0, 50, 50)}<a:prstGeom prst="ellipse"/><a:grpFill/>`,
    });
    const group = `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="8"/></p:nvGrpSpPr><p:grpSpPr><a:xfrm rot="5400000"><a:off x="1270000" y="1270000"/><a:ext cx="2540000" cy="1270000"/><a:chOff x="0" y="0"/><a:chExt cx="1270000" cy="635000"/></a:xfrm>${solid('<a:srgbClr val="00FF00"/>')}</p:grpSpPr>${inner}${inner}</p:grpSp>`;
    const [one, two] = (await objectsOf({ shapes: group })) as BoxObject[];
    // Twice as large, and turned by a quarter around the middle of the group.
    expect(one).toMatchObject({
      frame: { x: 150, y: 50, width: 100, height: 100 },
      rotation: 90,
      fill: { color: "#00ff00" },
    });
    expect(one!.group).toBeDefined();
    expect(one!.group).toBe(two!.group);
  });

  test("a drawing of its own is drawn again, with its formulas", async () => {
    const path = `<a:custGeom><a:gdLst><a:gd name="half" fmla="*/ w 1 2"/></a:gdLst><a:pathLst><a:path><a:moveTo><a:pt x="0" y="0"/></a:moveTo><a:lnTo><a:pt x="half" y="b"/></a:lnTo><a:arcTo wR="wd2" hR="hd2" stAng="cd4" swAng="-5400000"/><a:quadBezTo><a:pt x="r" y="0"/><a:pt x="0" y="0"/></a:quadBezTo><a:close/></a:path></a:pathLst></a:custGeom>`;
    const { path: steps } = await box({
      properties: `${at(0, 0, 100, 100)}${path}${solid('<a:srgbClr val="00FF00"/>')}`,
    });
    expect(steps!.map(([kind]) => kind).join("")).toBe("MLCCZ");
    expect(steps![1]).toEqual(["L", 0.5, 1]);
    const [x, y] = steps![2]!.slice(-2) as [number, number];
    expect([x, y]).toEqual([expect.closeTo(1), expect.closeTo(0.5)]);
  });

  test("a shape that we do not have is told", async () => {
    const { missing, slides } = await read({
      shapes: shape({
        properties: `${at(0, 0, 100, 100)}<a:prstGeom prst="funnel"/>${solid('<a:srgbClr val="00FF00"/>')}`,
      }),
    });
    expect(slides[0]!.objects[0]).toMatchObject({ shape: "rectangle" });
    expect(missing).toEqual([{ what: "shape", slides: [1] }]);
  });
});

const png = new Uint8Array([1, 2, 3]);
const picture = (blip: string, own = "", properties = rectangle) =>
  `<p:pic><p:nvPicPr><p:cNvPr id="5" descr="A bridge"/><p:nvPr>${own}</p:nvPr></p:nvPicPr><p:blipFill>${blip}</p:blipFill><p:spPr>${properties}</p:spPr></p:pic>`;

describe("pictures and films", () => {
  const media = { "ppt/media/a.png": png, "ppt/media/b.emf": png, "ppt/media/c.mp4": png };
  const relations = {
    a: ["image", "../media/a.png"],
    b: ["image", "../media/b.emf"],
    c: ["video", "../media/c.mp4"],
    out: ["image", "https://example.org/x.png"],
  } satisfies TestSlide["relations"];
  const readWith = async (shapes: string) =>
    readPowerPoint(await fileOf({ slides: [{ shapes, relations }], parts: media }), counter());

  test("are cut as in the file, and get the name under which we keep them", async () => {
    const file = await readWith(
      picture(
        '<a:blip r:embed="a"><a:alphaModFix amt="50000"/></a:blip><a:srcRect l="10000" b="25000"/>',
      ),
    );
    expect(file.media).toEqual(["ppt/media/a.png"]);
    expect(new Uint8Array(await (await file.open("ppt/media/a.png"))!.arrayBuffer())).toEqual(png);
    const kept = withMedia(file, new Map([["ppt/media/a.png", "kept.webp"]]));
    expect(kept.slides[0]!.objects[0]).toMatchObject({
      kind: "picture",
      picture: "kept.webp",
      about: "A bridge",
      opacity: 50,
      fit: "stretch",
      crop: { left: 0.1, top: 0, right: 0, bottom: 0.25 },
    });
    // One that could not be shown is taken out, and not left as a hole.
    expect(withMedia(file, new Map()).slides[0]!.objects).toEqual([]);
  });

  test("a film in the file is a film here", async () => {
    const own =
      '<a:videoFile r:link="c"/><p:extLst><p:ext><p14:media r:embed="c"/></p:ext></p:extLst>';
    const file = await readWith(picture('<a:blip r:embed="a"/>', own));
    expect((file.slides[0]!.objects[0] as PictureObject).picture).toBe("ppt/media/c.mp4");
  });

  test("a shape filled with a picture keeps its words above it", async () => {
    const filled = shape({
      properties: `${at(0, 0, 100, 100)}<a:prstGeom prst="ellipse"/><a:blipFill><a:blip r:embed="a"/></a:blipFill>`,
      text: line("Above"),
    });
    const { slides } = await readWith(filled);
    expect(slides[0]!.objects).toMatchObject([
      { kind: "picture", shape: "ellipse", picture: "ppt/media/a.png" },
      { kind: "box", words: [{ runs: [{ text: "Above" }] }] },
    ]);
  });

  test("what cannot come along is told, and nothing is asked from the internet", async () => {
    const file = await readWith(
      picture('<a:blip r:embed="b"/>') +
        picture('<a:blip r:link="out"/>') +
        picture('<a:blip r:embed="missing"/>') +
        picture('<a:blip r:embed="a"/>', '<a:audioFile r:link="x"/>') +
        picture('<a:blip r:embed="a"/>', '<a:videoFile r:link="out"/>'),
    );
    expect(file.missing.map(({ what }) => what)).toEqual([
      "picture",
      "outsidePicture",
      "media",
      "sound",
    ]);
    expect(JSON.stringify(file)).not.toContain("example.org");
  });
});

test("a table keeps its columns, its colours and the cells that were joined", async () => {
  const cell = (text: string, more = "") =>
    `<a:tc ${more}><a:txBody><a:bodyPr/>${line(text)}</a:txBody><a:tcPr/></a:tc>`;
  const table = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="6"/></p:nvGraphicFramePr>${at(50, 60, 300, 90).replaceAll("a:xfrm", "p:xfrm")}<a:graphic><a:graphicData><a:tbl><a:tblPr firstRow="1" bandRow="1"><a:tableStyleId>{1}</a:tableStyleId></a:tblPr><a:tblGrid><a:gridCol w="1270000"/><a:gridCol w="2540000"/></a:tblGrid><a:tr h="381000">${cell("Day")}${cell("What")}</a:tr><a:tr h="381000">${cell("Sabbath", 'gridSpan="2"')}${cell("", 'hMerge="1"')}</a:tr><a:tr h="381000">${cell("a")}${cell("b")}</a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  const tables = (await first(table)) as TableObject;
  expect(tables).toMatchObject({
    kind: "table",
    columns: [100, 200],
    heights: [30, 30, 30],
    header: true,
    frame: { x: 50, y: 60, width: 300, height: 90 },
  });
  expect(tables.rows[0]![0]).toMatchObject({
    fill: { color: "accent1" },
    words: [{ runs: [{ bold: true, color: "back" }] }],
  });
  expect(tables.rows[1]).toMatchObject([{ across: 2, fill: { color: "#dddddd" } }, null]);
  expect(tables.rows[2]![0]!.fill).toEqual({ color: "#eeeeee" });
});

describe("the slide itself", () => {
  test("notes, hidden slides, transitions and steps come along", async () => {
    const effect = (kind: string, spid: number, point = "", node = "clickEffect") =>
      `<p:par><p:cTn presetClass="${kind}" presetID="10" nodeType="${node}"><p:childTnLst><p:set><p:tgtEl><p:spTgt spid="${spid}">${point}</p:spTgt></p:tgtEl></p:set></p:childTnLst></p:cTn></p:par>`;
    const { slides, missing } = await read({
      shapes:
        shape({ id: 2, place: '<p:ph type="title"/>', text: line("Grace") }) +
        shape({ id: 3, place: '<p:ph idx="1"/>', text: line("One") + line("Two") }),
      attributes: 'show="0"',
      after: `<mc:AlternateContent><mc:Choice><p:transition spd="slow" p14:dur="1500"><p14:prism/></p:transition></mc:Choice><mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent><p:timing>${effect("entr", 3, "<p:txEl><p:pRg/></p:txEl>")}${effect("entr", 2, "", "withEffect")}${effect("exit", 2)}</p:timing>`,
      notes: line("Speak slowly") + line("Then pray"),
    });
    const [slide] = slides;
    const [title, body] = slide!.objects;
    expect(slide).toMatchObject({
      notes: "Speak slowly\nThen pray",
      hidden: true,
      transition: { kind: "push", time: 1.5 },
      builds: [
        { object: body!.id, effect: "fade", byPoint: true },
        { object: title!.id, effect: "fade", together: true },
      ],
    });
    expect(missing).toEqual([{ what: "motion", slides: [1] }]);
  });

  test("what the master draws lies behind, and is not in the way while editing", async () => {
    const { slides, design, size } = await read({ shapes: "" }, { attributes: 'showMasterSp="0"' });
    expect(slides[0]!.objects).toEqual([]);
    const [behind] = drawPage(slides[0]!, design, size).objects;
    expect(behind).toMatchObject({ fill: { color: "#c0504d" }, frame: { y: 500 } });
    expect(drawPage(slides[1]!, design, size).objects).toEqual([]);
    expect(design.slots!.content!["title"]).toMatchObject({ frame: { x: 60, y: 20 }, size: 44 });
  });

  test("paper of one colour, of two, and light words on a dark slide", async () => {
    const paper = (fill: string) => `<p:bg><p:bgPr>${fill}</p:bgPr></p:bg>`;
    const gradient = `<a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="112233"/></a:gs><a:gs pos="100000"><a:srgbClr val="445566"/></a:gs></a:gsLst><a:lin ang="0"/></a:gradFill>`;
    const { slides, design, size } = await read(
      { before: paper(solid('<a:srgbClr val="112233"/>')) },
      { before: paper(gradient) },
      { before: '<p:bg><p:bgRef idx="1002"><a:schemeClr val="accent1"/></p:bgRef></p:bg>' },
      {
        shapes: shape({ place: '<p:ph type="title"/>', text: line("Light") }),
        after:
          '<p:clrMapOvr><a:overrideClrMapping bg1="dk1" tx1="lt1" bg2="dk2" tx2="lt2"/></p:clrMapOvr>',
      },
    );
    expect(slides[0]!.background).toEqual({ color: "#112233" });
    const [sheet] = drawPage(slides[1]!, design, size).objects;
    expect(sheet).toMatchObject({
      fill: { color: "#112233", to: "#445566", angle: 0 },
      frame: { width: 960 },
    });
    expect(drawPage(slides[2]!, design, size).objects[0]).toMatchObject({
      fill: { color: "#4f81bd", to: "#000000" },
    });
    expect(slides[3]).toMatchObject({
      background: { color: "#101010" },
      objects: [{ words: [{ runs: [{ color: "#ffffff" }] }] }],
    });
  });

  test("smart drawings are read from the drawing that they keep of themselves", async () => {
    const frame = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="6"/></p:nvGraphicFramePr>${at(100, 100, 300, 90).replaceAll("a:xfrm", "p:xfrm")}<a:graphic><a:graphicData><dgm:relIds r:dm="d"/></a:graphicData></a:graphic></p:graphicFrame>`;
    const slide: TestSlide = {
      shapes: frame,
      relations: {
        d: ["diagramData", "../diagrams/data1.xml"],
        w: ["diagramDrawing", "../diagrams/drawing1.xml"],
      },
    };
    const drawing = `<dsp:drawing><dsp:spTree>${shape({ properties: rectangle, text: line("Step") }).replaceAll("p:", "dsp:")}</dsp:spTree></dsp:drawing>`;
    const file = await fileOf({ slides: [slide], parts: { "ppt/diagrams/drawing1.xml": drawing } });
    const { slides } = await readPowerPoint(file, counter());
    expect(slides[0]!.objects[0]).toMatchObject({
      frame: { x: 110, y: 120 },
      words: [{ runs: [{ text: "Step" }] }],
    });
    // Without the drawing there is nothing to read.
    expect((await read(slide)).missing).toEqual([{ what: "shape", slides: [1] }]);
  });

  test("charts, ink, formulas, macros and comments are told", async () => {
    const chart =
      "<p:graphicFrame><a:graphic><a:graphicData><c:chart/></a:graphicData></a:graphic></p:graphicFrame>";
    const object =
      "<p:graphicFrame><a:graphic><a:graphicData><p:oleObj/></a:graphicData></a:graphic></p:graphicFrame>";
    const choice = `<mc:AlternateContent><mc:Choice><p:contentPart/></mc:Choice><mc:Fallback/></mc:AlternateContent>`;
    const formula = shape({ properties: rectangle, text: "<a:p><a14:m/></a:p>" });
    const file = await fileOf({
      slides: [{ shapes: chart }, { shapes: chart + object + choice + formula }],
      parts: { "ppt/vbaProject.bin": "x", "ppt/comments/comment1.xml": "<c/>" },
    });
    expect((await readPowerPoint(file, counter())).missing).toEqual([
      { what: "chart", slides: [1, 2] },
      { what: "embedded", slides: [2] },
      { what: "ink", slides: [2] },
      { what: "formula", slides: [2] },
      { what: "macros", slides: [] },
      { what: "comments", slides: [] },
    ]);
  });

  test.each([
    ["title", "title"],
    ["secHead", "section"],
    ["twoObj", "two"],
    ["blank", "blank"],
  ])("a layout of the kind %s is our %s", async (type, ours) => {
    const file = await fileOf({ slides: [{}], layout: layoutXml(type, "") });
    expect((await readPowerPoint(file, counter())).slides[0]!.layout).toBe(ours);
  });

  test("a layout of no kind is known by its places", async () => {
    const places = (...types: string[]) =>
      layoutXml("cust", types.map((type) => shape({ place: `<p:ph type="${type}"/>` })).join(""));
    const ours = async (layout: string) =>
      (await readPowerPoint(await fileOf({ slides: [{}], layout }), counter())).slides[0]!.layout;
    expect(await ours(places("ctrTitle"))).toBe("title");
    expect(await ours(places("title", "body", "obj"))).toBe("two");
    expect(await ours(places("title", "body", "body", "obj", "obj"))).toBe("compare");
    expect(await ours(places("title"))).toBe("heading");
    expect(await ours(places("title", "subTitle"))).toBe("title");
    expect(await ours(places("pic"))).toBe("blank");
  });
});

describe("files that are damaged or mean harm", () => {
  const problem = async (file: Blob) =>
    readPowerPoint(file, counter()).then(
      () => "opened",
      (error: unknown) => (error instanceof FileProblem ? error.reason : `${error}`),
    );
  const slides = [{ shapes: shape({ place: '<p:ph type="title"/>', text: line("Grace") }) }];

  test("an old file, a file with a password, and something else", async () => {
    expect(await problem(new Blob([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2])]))).toBe("old");
    expect(await problem(new Blob(["hello"]))).toBe("damaged");
    expect(await problem(new Blob([await writeZip({ "word/document.xml": "<w/>" })]))).toBe(
      "other",
    );
  });

  test("one bad slide does not cost the others", async () => {
    const bomb = '<!DOCTYPE x [<!ENTITY a "aa">]><p:sld>&a;</p:sld>';
    const file = await fileOf({
      slides: [...slides, {}, {}],
      parts: { "ppt/slides/slide2.xml": bomb },
    });
    const opened = await readPowerPoint(file, counter());
    expect(opened.slides).toHaveLength(2);
    expect(opened.missing).toEqual([{ what: "slide", slides: [2] }]);
    expect(await problem(await fileOf({ slides, parts: { "ppt/slides/slide1.xml": bomb } }))).toBe(
      "damaged",
    );
  });

  test("a path that wants to leave the file finds nothing", async () => {
    const file = await fileOf({
      slides: [
        {
          shapes: picture('<a:blip r:embed="x"/>'),
          relations: { x: ["image", "../../../../../etc/secret.png"] },
        },
      ],
    });
    const opened = await readPowerPoint(file, counter());
    expect(opened.media).toEqual(["etc/secret.png"]);
    expect(await opened.open("etc/secret.png")).toBeNull();
  });

  test("numbers without sense stay inside what a slide can hold", async () => {
    const wild = shape({
      properties: `<a:xfrm rot="99999999999"><a:off x="9e99" y="-9e99"/><a:ext cx="NaN" cy="1e300"/></a:xfrm><a:prstGeom prst="star999"/>${solid('<a:srgbClr val="nothing"/>')}`,
      text: line("Wild", 'sz="99999999"', '<a:pPr lvl="99"/>'),
    });
    const [object] = (await objectsOf({ shapes: wild })) as [BoxObject];
    expect(object.frame).toEqual({ x: 20_000, y: -20_000, width: 0, height: 20_000 });
    expect(object.fill).toEqual({ color: "#000000" });
    expect(object.words[0]).toMatchObject({ level: 4 });
  });

  test("more objects than a slide can hold are left out, and that is told", async () => {
    const { slides: made, missing } = await read({
      shapes: shape({ properties: rectangle, text: line("a") }).repeat(450),
    });
    expect(made[0]!.objects).toHaveLength(400);
    expect(missing).toEqual([{ what: "many", slides: [1] }]);
  });

  test("whatever is broken, the answer is a file or a reason, and never a crash", async () => {
    const parts = partsOf({
      slides: [{ ...slides[0]!, notes: line("Pray") }],
      layout: contentLayout,
    });
    const names = Object.keys(parts).filter(
      (name) => name.endsWith("xml") || name.endsWith("rels"),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...names),
        fc.nat(),
        fc.nat(60),
        fc.constantFrom("", "<", '"', "&", "</a:p>", "0", "-", "rId9"),
        async (name, from, length, instead) => {
          const text = `${parts[name as keyof typeof parts]}`;
          const start = from % (text.length + 1);
          const broken = text.slice(0, start) + instead + text.slice(start + length);
          const file = new Blob([await writeZip({ ...parts, [name]: broken })]);
          expect(["opened", "damaged", "other", "large"]).toContain(await problem(file));
        },
      ),
      { numRuns: 400 },
    );
    // 400 whole files take a while on a busy computer.
  }, 30_000);
});

test("the words of a whole file can be found again", async () => {
  const { slides } = await read({
    shapes: shape({ place: '<p:ph type="title"/>', text: line("Grace &amp; peace") }),
  });
  expect(slideLines(slides[0]!)).toEqual(["Grace & peace"]);
});
