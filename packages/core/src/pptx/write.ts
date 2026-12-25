import { isBlankObject, newSlide } from "../slides/edit";
import type { Slot } from "../slides/layouts";
import { slotsOf } from "../slides/layouts";
import type {
  Design,
  Frame,
  Presentation,
  PresentationSlide,
  Size,
  SlideLayout,
  SlideObject,
} from "../slides/model";
import { sizeOf, slideLayouts } from "../slides/model";
import type { DrawnObject, DrawnText } from "../slides/page";
import { backgroundOf, drawPage } from "../slides/page";
import type { Look } from "../theme";
import type { Named } from "./drawings";
import {
  boxXml,
  lineShapeXml,
  lineStyle,
  officeFont,
  pictureXml,
  runStyle,
  solid,
  tableXml,
  transform,
} from "./drawings";
import { emu } from "./geometry";
import { timingXml, transitionXml } from "./timing";
import { escapeXml } from "./xml";
import { writeZip } from "./zip";

/** A picture in a form that every Office can read. */
export interface OfficePicture {
  bytes: Uint8Array<ArrayBuffer>;
  type: "png" | "jpeg" | "gif";
  width: number;
  height: number;
}

export interface WriteOptions {
  presentation: Presentation;
  design: Design;
  /** Null when it is lost. */
  picture: (id: string) => Promise<OfficePicture | null>;
  /** What lies behind the words, painted. Null when one colour is all there is. */
  background: (look: Look, size: Size) => Promise<OfficePicture | null>;
  /** How much smaller the words of an object are, so that they fit. Only a page can measure that. */
  fit: (slide: string, object: string) => number;
  /** What an empty place on a layout asks for. */
  prompt: (object: SlideObject, slot: Slot) => string;
}

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const SPACES =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const KINDS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TYPES = "application/vnd.openxmlformats-officedocument.presentationml";
/** The room for notes: a sheet of paper, upright. */
const PAPER = { width: 540, height: 720 };

const layoutTypes: Partial<Record<SlideLayout, string>> = {
  title: "title",
  content: "obj",
  section: "secHead",
  two: "twoObj",
  compare: "twoTxTwoObj",
  heading: "titleOnly",
  blank: "blank",
};
const layoutNames: Record<SlideLayout, string> = {
  title: "Title Slide",
  content: "Title and Content",
  section: "Section Header",
  two: "Two Content",
  compare: "Comparison",
  heading: "Title Only",
  side: "Picture and Text",
  picture: "Picture",
  statement: "Big Words",
  blank: "Blank",
};

/** The mark that ties an object on a slide to its place on the layout. */
function placeXml(layout: SlideLayout, slot: string | undefined): string | undefined {
  const slots = slotsOf(layout);
  const found = slot === undefined ? undefined : slots[slot];
  if (!found) return undefined;
  if (found.kind === "title") {
    return layout === "title" ? '<p:ph type="ctrTitle"/>' : '<p:ph type="title"/>';
  }
  const index = Object.keys(slots).indexOf(slot!) + 9;
  const type =
    found.kind === "picture"
      ? "pic"
      : slot === "subtitle" && layout === "title"
        ? "subTitle"
        : "body";
  return `<p:ph type="${type}" idx="${index}"/>`;
}

const relationsXml = (list: [id: string, kind: string, target: string][]) =>
  `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list
    .map(([id, kind, target]) => `<Relationship Id="${id}" Type="${kind}" Target="${target}"/>`)
    .join("")}</Relationships>`;

const treeXml = (background: string, shapes: string) =>
  `<p:cSld${background}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
  `<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes}</p:spTree></p:cSld>`;

/** The pictures of one page, with the names under which it knows them. */
class Used {
  readonly relations: [string, string, string][] = [];
  add(kind: string, target: string): string {
    const known = this.relations.find(([, , one]) => one === target);
    if (known) return known[0];
    const id = `rId${this.relations.length + 1}`;
    this.relations.push([id, `${KINDS}/${kind}`, target]);
    return id;
  }
}

type Files = Record<string, string | Uint8Array<ArrayBuffer>>;

export async function writePowerPoint(options: WriteOptions): Promise<Uint8Array<ArrayBuffer>> {
  const { presentation, design, prompt } = options;
  const size = sizeOf(presentation);
  const files: Files = {};
  const types: string[] = [];
  const part = (path: string, type: string, xml: string) => {
    files[path] = HEAD + xml;
    types.push(`<Override PartName="/${path}" ContentType="${TYPES}.${type}+xml"/>`);
  };
  const media = createMedia(files, options, size);

  const shapesXml = async (
    objects: ToWrite[],
    used: Used,
    fit: (object: string) => number,
    nextId: () => number,
  ) => {
    const parts: Written[] = [];
    for (const one of objects) {
      if ("xml" in one) {
        parts.push(one);
        continue;
      }
      const { drawn, named, group } = one;
      const xml = await shapeXml(drawn, named, {
        used,
        fit: fit(drawn.id),
        open: media.picture,
        back: design.colors.back,
      });
      if (xml) parts.push({ xml, frame: drawn.frame, group });
    }
    return grouped(parts, nextId);
  };

  const layouts = new Map<string, { slide: PresentationSlide; name: string }>();
  const layoutKey = ({ layout, decor }: PresentationSlide) => `${layout} ${decor ?? ""}`;
  for (const layout of slideLayouts) {
    const slide = newSlide(layout, () => "place");
    layouts.set(layoutKey(slide), { slide, name: layoutNames[layout] });
  }
  for (const { layout, decor } of presentation.slides) {
    if (decor === undefined || layouts.has(`${layout} ${decor}`)) continue;
    const slide = { ...newSlide(layout, () => "place"), decor };
    layouts.set(layoutKey(slide), { slide, name: `${layoutNames[layout]} ${layouts.size + 1}` });
  }

  const paper = await media.background(
    backgroundOf(
      newSlide("blank", () => ""),
      design,
    ),
  );
  const numbers = new Map([...layouts.keys()].map((key, index) => [key, index + 1]));
  for (const [key, { slide, name }] of layouts) {
    const used = new Used();
    used.add("slideMaster", "../slideMasters/slideMaster1.xml");
    let last = 1;
    const nextId = () => (last += 1);
    // Every place has an id of its own, so that it is found again after drawing.
    const places = { ...slide, objects: slide.objects.map((one) => ({ ...one, id: one.slot! })) };
    const page = drawPage(places, design, size, { prompt });
    const isDecor = ({ id }: DrawnObject) => id.startsWith("decor ");
    const behind = page.objects.filter(isDecor).map((drawn) => {
      return { drawn, named: { id: nextId(), name: "Decoration" } };
    });
    const drawings = await shapesXml(behind, used, () => 1, nextId);
    const own = page.objects
      .filter((drawn) => !isDecor(drawn))
      .map((drawn) => placeholderXml(drawn, slide.layout, nextId()))
      .join("");
    const type = layoutTypes[slide.layout];
    const number = numbers.get(key)!;
    part(
      `ppt/slideLayouts/slideLayout${number}.xml`,
      "slideLayout",
      `<p:sldLayout ${SPACES}${type ? ` type="${type}"` : ""} preserve="1"${type ? "" : ' userDrawn="1"'}>` +
        `${treeXml(` name="${escapeXml(name)}">`, drawings + own)}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`,
    );
    files[`ppt/slideLayouts/_rels/slideLayout${number}.xml.rels`] = relationsXml(used.relations);
  }

  writeMaster(part, files, { layouts: layouts.size, design, size, paper });

  const hasNotes = presentation.slides.some(({ notes }) => notes.trim() !== "");
  if (hasNotes) writeNotesMaster(part, files, design);
  for (const [index, slide] of presentation.slides.entries()) {
    const number = index + 1;
    const used = new Used();
    used.add("slideLayout", `../slideLayouts/slideLayout${numbers.get(layoutKey(slide))}.xml`);
    const page = drawPage(slide, design, size);
    const shapes = new Map<string, number>();
    let last = 1;
    const nextId = () => (last += 1);
    const objects = slide.objects.flatMap((object): ToWrite[] => {
      const drawn = page.objects.find((one) => one.id === object.id);
      const place = placeXml(slide.layout, object.slot);
      const isWaiting = !drawn && !object.hidden && place !== undefined && isBlankObject(object);
      if (!drawn && !isWaiting) return [];
      const id = nextId();
      shapes.set(object.id, id);
      const name = object.name ?? (object.slot ? `${object.slot} ${id}` : `${object.kind} ${id}`);
      const named = { id, name, place };
      if (drawn) return [{ drawn, named, group: object.group }];
      return [{ xml: emptyPlaceXml(object, named) }];
    });
    const xml = await shapesXml(objects, used, (id) => options.fit(slide.id, id), nextId);
    const own = slide.background ? await media.background(backgroundOf(slide, design)) : null;
    const transition = slide.transition ?? { kind: design.look.fade ? "fade" : "none", time: 0.7 };
    if (slide.notes.trim() !== "") {
      used.add("notesSlide", `../notesSlides/notesSlide${number}.xml`);
      writeNotes(part, files, slide.notes, number);
    }
    part(
      `ppt/slides/slide${number}.xml`,
      "slide",
      `<p:sld ${SPACES}${slide.hidden ? ' show="0"' : ""}>${treeXml(`>${own ? own(used) : ""}`, xml)}` +
        `<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${transitionXml(transition)}${timingXml(page, shapes)}</p:sld>`,
    );
    files[`ppt/slides/_rels/slide${number}.xml.rels`] = relationsXml(used.relations);
  }

  const slides = presentation.slides.map(
    (_, index) => `<p:sldId id="${256 + index}" r:id="rId${index + 3}"/>`,
  );
  part(
    "ppt/presentation.xml",
    "presentation.main",
    `<p:presentation ${SPACES}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
      `${hasNotes ? '<p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst>' : ""}<p:sldIdLst>${slides.join("")}</p:sldIdLst>` +
      `<p:sldSz cx="${emu(size.width)}" cy="${emu(size.height)}"/><p:notesSz cx="${emu(PAPER.width)}" cy="${emu(PAPER.height)}"/></p:presentation>`,
  );
  files["ppt/_rels/presentation.xml.rels"] = relationsXml([
    ["rId1", `${KINDS}/slideMaster`, "slideMasters/slideMaster1.xml"],
    ...(hasNotes
      ? [
          ["rId2", `${KINDS}/notesMaster`, "notesMasters/notesMaster1.xml"] as [
            string,
            string,
            string,
          ],
        ]
      : []),
    ...presentation.slides.map((_, index): [string, string, string] => [
      `rId${index + 3}`,
      `${KINDS}/slide`,
      `slides/slide${index + 1}.xml`,
    ]),
  ]);
  files["docProps/core.xml"] =
    `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(presentation.title)}</dc:title></cp:coreProperties>`;
  files["_rels/.rels"] = relationsXml([
    ["rId1", `${KINDS}/officeDocument`, "ppt/presentation.xml"],
    [
      "rId2",
      "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties",
      "docProps/core.xml",
    ],
  ]);
  const theme = "application/vnd.openxmlformats-officedocument.theme+xml";
  const themes = [1, ...(hasNotes ? [2] : [])].map(
    (number) => `<Override PartName="/ppt/theme/theme${number}.xml" ContentType="${theme}"/>`,
  );
  const contents =
    `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    `${["png", "jpeg", "gif"].map((type) => `<Default Extension="${type}" ContentType="image/${type}"/>`).join("")}` +
    `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${types.join("")}${themes.join("")}</Types>`;
  // Office expects the list of contents first.
  return writeZip({ "[Content_Types].xml": contents, ...files });
}

/** Something that is drawn, or a place that still waits for words. */
type ToWrite = { drawn: DrawnObject; named: Named; group?: string | undefined } | { xml: string };
interface Written {
  xml: string;
  frame?: Frame;
  group?: string | undefined;
}

/** Office asks for words there as we do, and shows nothing of it to the church. */
const emptyPlaceXml = ({ frame, rotation }: SlideObject, { id, name, place }: Named): string =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXml(name)}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>${place}</p:nvPr></p:nvSpPr>` +
  `<p:spPr>${frame ? transform(frame, rotation) : ""}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`;

type Media = ReturnType<typeof createMedia>;

/** Every picture is in the file only once. */
function createMedia(files: Files, options: WriteOptions, size: Size) {
  const kept = new Map<string, Promise<(OfficePicture & { target: string }) | null>>();
  let count = 0;
  const keep = (key: string, read: () => Promise<OfficePicture | null>) => {
    const known =
      kept.get(key) ??
      read().then((picture) => {
        if (!picture) return null;
        count += 1;
        const name = `media/image${count}.${picture.type}`;
        files[`ppt/${name}`] = picture.bytes;
        return { ...picture, target: `../${name}` };
      });
    kept.set(key, known);
    return known;
  };
  return {
    picture: (id: string) => keep(`picture ${id}`, () => options.picture(id)),
    background: async (look: Look) => {
      const { background, glow, picture, dim, color } = look;
      const key = JSON.stringify([background, glow, picture, dim, color]);
      const painted = await keep(key, () => options.background(look, size));
      return (used: Used) => {
        const paint = painted
          ? `<a:blipFill dpi="0" rotWithShape="1"><a:blip r:embed="${used.add("image", painted.target)}"/><a:stretch><a:fillRect/></a:stretch></a:blipFill>`
          : solid(background);
        return `<p:bg><p:bgPr>${paint}<a:effectLst/></p:bgPr></p:bg>`;
      };
    },
  };
}

interface Around {
  used: Used;
  fit: number;
  open: Media["picture"];
  back: string;
}

async function shapeXml(drawn: DrawnObject, named: Named, around: Around): Promise<string> {
  const { used, fit, open, back } = around;
  switch (drawn.kind) {
    case "box":
      return boxXml(drawn, named, fit);
    case "line":
      return lineShapeXml(drawn, named);
    case "table":
      return tableXml(drawn, named, back);
    case "picture": {
      const picture = drawn.picture ? await open(drawn.picture) : null;
      return picture ? pictureXml(drawn, named, used.add("image", picture.target), picture) : "";
    }
  }
}

/** Objects that belong together and lie next to each other become a group of the file. */
function grouped(parts: Written[], nextId: () => number): string {
  let xml = "";
  for (let from = 0; from < parts.length;) {
    const { group } = parts[from]!;
    let to = from + 1;
    if (group !== undefined) {
      const end = parts.findIndex((one, index) => index > from && one.group !== group);
      to = end === -1 ? parts.length : end;
    }
    const members = parts.slice(from, to);
    const inside = members.map((one) => one.xml).join("");
    from = to;
    if (members.length < 2) {
      xml += inside;
      continue;
    }
    const frames = members.flatMap(({ frame }) => frame ?? []);
    const x = Math.min(...frames.map((frame) => frame.x));
    const y = Math.min(...frames.map((frame) => frame.y));
    const width = Math.max(...frames.map((frame) => frame.x + frame.width)) - x;
    const height = Math.max(...frames.map((frame) => frame.y + frame.height)) - y;
    const id = nextId();
    const place = transform({ x, y, width, height }).replace(
      "</a:xfrm>",
      `<a:chOff x="${emu(x)}" y="${emu(y)}"/><a:chExt cx="${emu(width)}" cy="${emu(height)}"/></a:xfrm>`,
    );
    xml +=
      `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${id}" name="Group ${id}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
      `<p:grpSpPr>${place}</p:grpSpPr>${inside}</p:grpSp>`;
  }
  return xml;
}

/** A place on a layout. It says how words look there, for slides that are made in Office later. */
function placeholderXml(drawn: DrawnObject, layout: SlideLayout, id: number): string {
  const text: DrawnText | undefined =
    drawn.kind === "box" ? drawn.text : drawn.kind === "picture" ? drawn.prompt : undefined;
  if (!text) return "";
  const { frame, id: slot } = drawn;
  const [line] = text.paragraphs;
  const [run] = line!.runs;
  const { inset, anchor } = text;
  const sides = ["lIns", "tIns", "rIns", "bIns"].map((name, at) => `${name}="${emu(inset[at]!)}"`);
  const style = `${lineStyle(line!, 1, "a:lvl1pPr")}${runStyle("a:defRPr", run!, text, 1)}</a:lvl1pPr>`;
  const words = text.paragraphs.map(({ runs }) => runs.map((one) => one.text).join("")).join(" ");
  return (
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXml(slot)}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>${placeXml(layout, slot)}</p:nvPr></p:nvSpPr>` +
    `<p:spPr>${transform(frame)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>` +
    `<p:txBody><a:bodyPr ${sides.join(" ")} anchor="${{ top: "t", middle: "ctr", bottom: "b" }[anchor]}"><a:normAutofit/></a:bodyPr><a:lstStyle>${style}</a:lstStyle>` +
    `<a:p><a:r><a:rPr lang="en-US"/><a:t>${escapeXml(words)}</a:t></a:r></a:p></p:txBody></p:sp>`
  );
}

type AddPart = (path: string, type: string, xml: string) => void;

const MAP =
  '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';

interface MasterParts {
  layouts: number;
  design: Design;
  size: Size;
  paper: (used: Used) => string;
}

function writeMaster(part: AddPart, files: Files, { layouts, design, size, paper }: MasterParts) {
  const used = new Used();
  const list = Array.from({ length: layouts }, (_, index) => {
    const id = used.add("slideLayout", `../slideLayouts/slideLayout${index + 1}.xml`);
    return `<p:sldLayoutId id="${2_147_483_649 + index}" r:id="${id}"/>`;
  });
  used.add("theme", "../theme/theme1.xml");
  const background = paper(used);
  const words = (font: string) =>
    Array.from({ length: 5 }, (_, level) => {
      const letters = [28, 24, 22, 20, 20][level]!;
      return (
        `<a:lvl${level + 1}pPr marL="${emu(level * 24)}" algn="l"><a:buNone/><a:defRPr sz="${letters * 100}"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill>` +
        `<a:latin typeface="${font}"/><a:ea typeface="${font}"/><a:cs typeface="${font}"/></a:defRPr></a:lvl${level + 1}pPr>`
      );
    }).join("");
  const place = (id: number, type: string, y: number, height: number) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${type}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="${type}"${type === "body" ? ' idx="1"' : ""}/></p:nvPr></p:nvSpPr>` +
    `<p:spPr>${transform({ x: size.width / 16, y: size.height * y, width: size.width * 0.875, height: size.height * height })}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>` +
    `<p:txBody><a:bodyPr><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>${type === "title" ? "Title" : "Text"}</a:t></a:r></a:p></p:txBody></p:sp>`;
  part(
    "ppt/slideMasters/slideMaster1.xml",
    "slideMaster",
    `<p:sldMaster ${SPACES}>${treeXml(`>${background}`, place(2, "title", 0.06, 0.17) + place(3, "body", 0.25, 0.68))}${MAP}` +
      `<p:sldLayoutIdLst>${list.join("")}</p:sldLayoutIdLst><p:txStyles><p:titleStyle>${words("+mj-lt")}</p:titleStyle>` +
      `<p:bodyStyle>${words("+mn-lt")}</p:bodyStyle><p:otherStyle>${words("+mn-lt")}</p:otherStyle></p:txStyles></p:sldMaster>`,
  );
  files["ppt/slideMasters/_rels/slideMaster1.xml.rels"] = relationsXml(used.relations);
  files["ppt/theme/theme1.xml"] = themeXml(design);
}

/** The colours and fonts to choose from in Office. */
function themeXml({ name, colors, fonts }: Design): string {
  const named = {
    dk1: colors.text,
    lt1: colors.back,
    dk2: colors.soft,
    lt2: colors.panel,
    accent1: colors.accent1,
    accent2: colors.accent2,
    accent3: colors.accent3,
    accent4: colors.accent4,
    accent5: colors.accent5,
    accent6: colors.accent6,
    hlink: colors.accent2,
    folHlink: colors.accent5,
  };
  const palette = Object.entries(named).map(
    ([key, hex]) => `<a:${key}><a:srgbClr val="${hex.slice(1).toUpperCase()}"/></a:${key}>`,
  );
  const font = (face: string) =>
    `<a:latin typeface="${escapeXml(officeFont(face))}"/><a:ea typeface=""/><a:cs typeface=""/>`;
  // Office wants three of each kind, also when nothing uses them.
  const three = (xml: string) => xml.repeat(3);
  const plain = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const title = escapeXml(name || "Slides");
  return (
    `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${title}"><a:themeElements>` +
    `<a:clrScheme name="${title}">${palette.join("")}</a:clrScheme><a:fontScheme name="${title}"><a:majorFont>${font(fonts.heading)}</a:majorFont><a:minorFont>${font(fonts.body)}</a:minorFont></a:fontScheme>` +
    `<a:fmtScheme name="${title}"><a:fillStyleLst>${three(plain)}</a:fillStyleLst><a:lnStyleLst>${three(`<a:ln w="12700">${plain}</a:ln>`)}</a:lnStyleLst>` +
    `<a:effectStyleLst>${three("<a:effectStyle><a:effectLst/></a:effectStyle>")}</a:effectStyleLst><a:bgFillStyleLst>${three(plain)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`
  );
}

const notesPlace = (words: string) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr>` +
  `<p:spPr>${transform({ x: 54, y: 54, width: 432, height: 243 })}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp>` +
  `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>` +
  `<p:spPr>${transform({ x: 54, y: 324, width: 432, height: 342 })}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${words}</p:txBody></p:sp>`;

function writeNotesMaster(part: AddPart, files: Files, design: Design) {
  part(
    "ppt/notesMasters/notesMaster1.xml",
    "notesMaster",
    `<p:notesMaster ${SPACES}>${treeXml(`><p:bg><p:bgPr>${solid("#ffffff")}<a:effectLst/></p:bgPr></p:bg>`, notesPlace('<a:p><a:endParaRPr lang="en-US"/></a:p>'))}${MAP}</p:notesMaster>`,
  );
  files["ppt/notesMasters/_rels/notesMaster1.xml.rels"] = relationsXml([
    ["rId1", `${KINDS}/theme`, "../theme/theme2.xml"],
  ]);
  // Notes are printed on white paper.
  const colors = { ...design.colors, back: "#ffffff", text: "#000000" };
  files["ppt/theme/theme2.xml"] = themeXml({ ...design, colors });
}

function writeNotes(part: AddPart, files: Files, notes: string, number: number) {
  const words = notes
    .split("\n")
    .map((line) =>
      line === ""
        ? '<a:p><a:endParaRPr lang="en-US"/></a:p>'
        : `<a:p><a:r><a:rPr lang="en-US"/><a:t>${escapeXml(line)}</a:t></a:r></a:p>`,
    );
  part(
    `ppt/notesSlides/notesSlide${number}.xml`,
    "notesSlide",
    `<p:notes ${SPACES}>${treeXml(">", notesPlace(words.join("")))}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`,
  );
  files[`ppt/notesSlides/_rels/notesSlide${number}.xml.rels`] = relationsXml([
    ["rId1", `${KINDS}/notesMaster`, "../notesMasters/notesMaster1.xml"],
    ["rId2", `${KINDS}/slide`, `../slides/slide${number}.xml`],
  ]);
}
