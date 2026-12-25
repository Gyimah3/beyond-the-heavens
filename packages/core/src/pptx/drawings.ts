import type { Crop, Frame, LineEnd, Point, Stroke } from "../slides/model";
import type {
  DrawnBox,
  DrawnCell,
  DrawnFill,
  DrawnLine,
  DrawnParagraph,
  DrawnPicture,
  DrawnRun,
  DrawnTable,
  DrawnText,
} from "../slides/page";
import { mix } from "../slides/colors";
import type { Outline } from "../slides/shapes";
import { outlinePath } from "../slides/shapes";
import { customShape, emu } from "./geometry";
import { escapeXml } from "./xml";

/** What every computer with an Office has, and what looks most like the fonts of the app. */
const fonts: Record<string, string> = { clear: "Arial", serif: "Georgia", wide: "Verdana" };
export const officeFont = (font: string): string => fonts[font] ?? font;

const percent = (part: number): number => Math.round(part * 100_000);
const degrees = (angle: number): number => Math.round((((angle % 360) + 360) % 360) * 60_000);

export function color(hex: string, opacity = 100): string {
  const alpha = opacity < 100 ? `<a:alpha val="${percent(opacity / 100)}"/>` : "";
  return `<a:srgbClr val="${hex.replace("#", "").toUpperCase()}">${alpha}</a:srgbClr>`;
}
export const solid = (hex: string, opacity?: number): string =>
  `<a:solidFill>${color(hex, opacity)}</a:solidFill>`;

function fillXml(fill: DrawnFill | undefined): string {
  if (!fill) return "<a:noFill/>";
  const { color: from, to, angle = 0, opacity } = fill;
  if (!to) return solid(from, opacity);
  return (
    `<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0">${color(from, opacity)}</a:gs>` +
    `<a:gs pos="100000">${color(to, opacity)}</a:gs></a:gsLst><a:lin ang="${degrees(angle)}" scaled="1"/></a:gradFill>`
  );
}

const ends: Record<LineEnd, string> = { none: "none", arrow: "triangle", dot: "oval" };

function strokeXml(stroke: Stroke | undefined, start?: LineEnd, end?: LineEnd): string {
  if (!stroke) return "<a:ln><a:noFill/></a:ln>";
  const dash = stroke.dash
    ? `<a:prstDash val="${stroke.dash === "dash" ? "dash" : "sysDot"}"/>`
    : "";
  const tips =
    (start ? `<a:headEnd type="${ends[start]}"/>` : "") +
    (end ? `<a:tailEnd type="${ends[end]}"/>` : "");
  return `<a:ln w="${emu(stroke.width)}">${solid(stroke.color)}${dash}<a:round/>${tips}</a:ln>`;
}

/** The same shadow as on the screen. */
const shadowXml = (has: true | undefined): string =>
  has
    ? `<a:effectLst><a:outerShdw blurRad="${emu(8)}" dist="${emu(3)}" dir="5400000" algn="t" rotWithShape="0">${color("#000000", 40)}</a:outerShdw></a:effectLst>`
    : "";

export function transform(
  { x, y, width, height }: Frame,
  rotation = 0,
  flip?: DrawnBox["flip"],
  name = "a:xfrm",
): string {
  const turned = rotation === 0 ? "" : ` rot="${degrees(rotation)}"`;
  const across = flip === "x" || flip === "both" ? ' flipH="1"' : "";
  const down = flip === "y" || flip === "both" ? ' flipV="1"' : "";
  return (
    `<${name}${turned}${across}${down}><a:off x="${emu(x)}" y="${emu(y)}"/>` +
    `<a:ext cx="${Math.max(emu(width), 0)}" cy="${Math.max(emu(height), 0)}"/></${name}>`
  );
}

type Room = [left: number, top: number, right: number, bottom: number];

interface Geometry {
  xml: string;
  /** How much room the shape itself keeps free around the words: left, top, right, bottom. */
  room: Room;
}

/** The usual shapes stay what they are, so that they can be changed. The others are drawn. */
function geometry(outline: Outline, frame: Frame): Geometry {
  const { shape, path, round = 0.16 } = outline;
  const { width, height } = frame;
  const preset = (name: string, values = "") =>
    `<a:prstGeom prst="${name}"><a:avLst>${values}</a:avLst></a:prstGeom>`;
  if (!path && shape === "rectangle") return { xml: preset("rect"), room: [0, 0, 0, 0] };
  if (!path && shape === "ellipse") {
    const [x, y] = [width * 0.1464, height * 0.1464];
    return { xml: preset("ellipse"), room: [x, y, x, y] };
  }
  if (!path && shape === "rounded") {
    const corner = Math.min(round, 0.5);
    const free = Math.min(width, height) * corner * 0.2929;
    const value = `<a:gd name="adj" fmla="val ${percent(corner)}"/>`;
    return { xml: preset("roundRect", value), room: [free, free, free, free] };
  }
  return { xml: customShape(outlinePath(outline, frame), frame), room: [0, 0, 0, 0] };
}

export interface Named {
  /** The number of the shape on its slide. */
  id: number;
  name: string;
  about?: string | undefined;
  /** The place on the layout that it fills. */
  place?: string | undefined;
}

const properties = (kind: string, { id, name, about, place = "" }: Named, locks: string) =>
  `<p:nv${kind}Pr><p:cNvPr id="${id}" name="${escapeXml(name)}"${about ? ` descr="${escapeXml(about)}"` : ""}/>` +
  `${locks}<p:nvPr>${place}</p:nvPr></p:nv${kind}Pr>`;

export function boxXml(box: DrawnBox, named: Named, fit = 1): string {
  const { frame, rotation, flip, fill, stroke, shadow, text } = box;
  const { xml, room } = geometry(box, frame);
  const isPlainText = !fill && !stroke && !named.place;
  const locks = isPlainText ? '<p:cNvSpPr txBox="1"/>' : "<p:cNvSpPr/>";
  // The words of a mirrored shape stay readable here, and the file would turn them upside down.
  const turn = flip === "y" || flip === "both" ? ' rot="10800000"' : "";
  return (
    `<p:sp>${properties("Sp", named, locks)}<p:spPr>${transform(frame, rotation, flip)}${xml}` +
    `${fillXml(fill)}${strokeXml(stroke)}${shadowXml(shadow)}</p:spPr>` +
    `<p:txBody>${wordsXml(text, room, fit, turn)}</p:txBody></p:sp>`
  );
}

const anchors = { top: "t", middle: "ctr", bottom: "b" };

function wordsXml(
  text: DrawnText | undefined,
  room: Geometry["room"],
  fit: number,
  turn = "",
): string {
  if (!text)
    return '<a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p>';
  const { inset, anchor } = text;
  const [left, top, right, bottom] = inset.map((side, index) =>
    emu(Math.max(side - room[index]!, 0)),
  );
  return (
    `<a:bodyPr${turn} wrap="square" lIns="${left}" tIns="${top}" rIns="${right}" bIns="${bottom}" rtlCol="0" anchor="${anchors[anchor]}">` +
    `${text.fit === "none" ? "<a:noAutofit/>" : "<a:normAutofit/>"}</a:bodyPr><a:lstStyle/>${linesXml(text, fit)}`
  );
}

const sides = { left: "l", center: "ctr", right: "r", justify: "just" };
/** Our lines are 1.2 times as high as their letters, and those of Arial and its like 1.15 times. */
const LINE = 1.2 / 1.15;

const linesXml = (text: DrawnText, fit: number): string =>
  text.paragraphs.map((paragraph) => lineXml(paragraph, text, fit)).join("");

export function lineStyle(line: DrawnParagraph, fit: number, name = "a:pPr"): string {
  const { align, level, marker, spacing, before, runs } = line;
  const first = runs[0]!.size * fit;
  const isEmpty = runs.every(({ text }) => text === "");
  const isNumber = marker !== undefined && marker.length > 1;
  const hang = marker === undefined ? 0 : first * (isNumber ? 1.35 : 0.85);
  // In the middle, a bullet stands right before its words.
  const isBeside = align === "left" || align === "justify";
  const margin = isBeside ? hang * (level + 1) : 0;
  const bullet =
    marker === undefined || isEmpty
      ? "<a:buNone/>"
      : isNumber
        ? `<a:buFont typeface="+mj-lt"/><a:buAutoNum type="${/\d/.test(marker) ? "arabicPeriod" : "alphaLcPeriod"}"/>`
        : `<a:buFont typeface="Arial"/><a:buChar char="${escapeXml(marker)}"/>`;
  return (
    `<${name} marL="${emu(margin)}"${level > 0 ? ` lvl="${level}"` : ""} indent="${emu(isBeside ? -hang : 0)}" algn="${sides[align]}">` +
    `<a:lnSpc><a:spcPct val="${percent(spacing * LINE)}"/></a:lnSpc><a:spcBef><a:spcPts val="${Math.round(before * fit * 100)}"/></a:spcBef>` +
    `${bullet}`
  );
}

function lineXml(line: DrawnParagraph, text: DrawnText, fit: number): string {
  const { runs } = line;
  const written = runs
    .filter((run) => run.text !== "")
    .map((run) => {
      const style = runStyle("a:rPr", run, text, fit);
      return run.text
        .split("\n")
        .map((part) => part && `<a:r>${style}<a:t>${escapeXml(part)}</a:t></a:r>`)
        .join(`<a:br>${style}</a:br>`);
    })
    .join("");
  return `<a:p>${lineStyle(line, fit)}</a:pPr>${written}${runStyle("a:endParaRPr", runs.at(-1)!, text, fit)}</a:p>`;
}

export function runStyle(name: string, run: DrawnRun, text: DrawnText, fit: number): string {
  const { size, weight, italic, underline, strike, capitals, raised } = run;
  const { shadow, shadowColor = "#000000", outline } = text;
  // Between 1 and 4000 points is what the file allows.
  const letters = Math.min(Math.max(Math.round(size * fit * 100), 100), 400_000);
  const font = escapeXml(officeFont(run.font));
  const attributes = [
    name === "a:defRPr" ? "" : ' lang="en-US"',
    ` sz="${letters}"`,
    ` b="${weight >= 600 ? 1 : 0}"`,
    ` i="${italic ? 1 : 0}"`,
    underline ? ' u="sng"' : "",
    strike ? ' strike="sngStrike"' : "",
    capitals ? ' cap="all"' : "",
    raised ? ` baseline="${raised === "up" ? 30_000 : -25_000}"` : "",
  ].join("");
  return (
    `<${name}${attributes}>${outline ? `<a:ln w="${emu(size * fit * 0.04)}">${solid(outline)}</a:ln>` : ""}` +
    `${solid(run.color)}${
      shadow
        ? `<a:effectLst><a:outerShdw blurRad="${emu(4)}" dist="${emu(1)}" dir="5400000" algn="t" rotWithShape="0">${color(shadowColor, 60)}</a:outerShdw></a:effectLst>`
        : ""
    }<a:latin typeface="${font}"/><a:ea typeface="${font}"/><a:cs typeface="${font}"/></${name}>`
  );
}

export function lineShapeXml(object: DrawnLine, named: Named): string {
  const { frame, rotation, rising, stroke, start, end } = object;
  return (
    `<p:cxnSp>${properties("CxnSp", named, "<p:cNvCxnSpPr/>")}<p:spPr>${transform(frame, rotation, rising && "y")}` +
    `<a:prstGeom prst="line"><a:avLst/></a:prstGeom>${strokeXml(stroke, start, end)}</p:spPr></p:cxnSp>`
  );
}

interface Seen {
  frame: Frame;
  crop: Crop;
}

/** Which part of a picture is seen, and where. The file knows no way to fill or fit a frame. */
export function seenPart(
  {
    frame,
    fit,
    focus = { x: 50, y: 50 },
    crop,
  }: Pick<DrawnPicture, "frame" | "fit" | "focus" | "crop">,
  size: { width: number; height: number },
): Seen {
  const none = { left: 0, top: 0, right: 0, bottom: 0 };
  if (fit === "stretch") return { frame, crop: crop ?? none };
  const scales = [frame.width / size.width, frame.height / size.height];
  const scale = fit === "cover" ? Math.max(...scales) : Math.min(...scales);
  const at: Point = { x: focus.x / 100, y: focus.y / 100 };
  const [width, height] = [size.width * scale, size.height * scale];
  if (fit === "contain") {
    const x = frame.x + (frame.width - width) * at.x;
    const y = frame.y + (frame.height - height) * at.y;
    return { frame: { x, y, width, height }, crop: none };
  }
  const [across, down] = [1 - frame.width / width, 1 - frame.height / height];
  return {
    frame,
    crop: {
      left: across * at.x,
      right: across * (1 - at.x),
      top: down * at.y,
      bottom: down * (1 - at.y),
    },
  };
}

export function pictureXml(
  object: DrawnPicture,
  named: Named,
  relation: string,
  size: { width: number; height: number },
): string {
  const { rotation, stroke, shadow, opacity = 100, shape = "rectangle" } = object;
  const { frame, crop } = seenPart(object, size);
  const { left, top, right, bottom } = crop;
  const veil = opacity < 100 ? `<a:alphaModFix amt="${percent(opacity / 100)}"/>` : "";
  return (
    `<p:pic>${properties("Pic", { ...named, about: object.about }, '<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>')}` +
    `<p:blipFill><a:blip r:embed="${relation}">${veil}</a:blip>` +
    `<a:srcRect l="${percent(left)}" t="${percent(top)}" r="${percent(right)}" b="${percent(bottom)}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr>${transform(frame, rotation)}${geometry({ ...object, shape }, frame).xml}${stroke ? strokeXml(stroke) : ""}${shadowXml(shadow)}</p:spPr></p:pic>`
  );
}

/** Which cells lie under a larger one, and in which direction from it. */
function coveredBy(rows: DrawnTable["rows"]): Map<string, string> {
  const covered = new Map<string, string>();
  for (const [row, cells] of rows.entries()) {
    for (const [column, cell] of cells.entries()) {
      const { across = 1, down = 1 } = cell ?? {};
      for (let y = 0; y < down; y += 1) {
        for (let x = 0; x < across; x += 1) {
          if (x === 0 && y === 0) continue;
          const merged = (x > 0 ? ' hMerge="1"' : "") + (y > 0 ? ' vMerge="1"' : "");
          covered.set(`${row + y} ${column + x}`, merged);
        }
      }
    }
  }
  return covered;
}

/** Many programs do not know cells that one can look through, so what lies behind is mixed in. */
const cellFill = (fill: DrawnFill | undefined, back: string): DrawnFill | undefined =>
  fill && { color: mix(back, fill.color, (fill.opacity ?? 100) / 100) };

export function tableXml(object: DrawnTable, named: Named, back: string): string {
  const { frame, rotation, columns, rows, line } = object;
  const share = (parts: number[], whole: number) => {
    const sum = parts.reduce((all, part) => all + part, 0);
    return parts.map((part) => emu((part / sum) * whole));
  };
  const widths = share(columns, frame.width);
  const parts = object.heights?.length === rows.length ? object.heights : rows.map(() => 1);
  const heights = share(parts, frame.height);
  const covered = coveredBy(rows);
  const cellXml = (cell: DrawnCell | null, row: number, column: number) => {
    if (!cell) {
      const merged = covered.get(`${row} ${column}`) ?? "";
      return `<a:tc${merged}><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></a:txBody><a:tcPr/></a:tc>`;
    }
    const { text, fill, across = 1, down = 1 } = cell;
    const [left, top, right, bottom] = text.inset.map(emu);
    const spans =
      (across > 1 ? ` gridSpan="${across}"` : "") + (down > 1 ? ` rowSpan="${down}"` : "");
    const none = (side: string) => `<a:ln${side} w="0"><a:noFill/></a:ln${side}>`;
    return (
      `<a:tc${spans}><a:txBody><a:bodyPr/><a:lstStyle/>${linesXml(text, 1)}</a:txBody>` +
      `<a:tcPr marL="${left}" marR="${right}" marT="${top}" marB="${bottom}" anchor="${anchors[text.anchor]}">` +
      `${none("L")}${none("R")}${none("T")}<a:lnB w="${emu(1)}">${solid(line, 45)}</a:lnB>${fillXml(cellFill(fill, back))}</a:tcPr></a:tc>`
    );
  };
  return (
    `<p:graphicFrame>${properties("GraphicFrame", named, '<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr>')}` +
    `${transform(frame, rotation, undefined, "p:xfrm")}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">` +
    `<a:tbl><a:tblPr/><a:tblGrid>${widths.map((width) => `<a:gridCol w="${width}"/>`).join("")}</a:tblGrid>` +
    `${rows.map((cells, row) => `<a:tr h="${heights[row]}">${cells.map((cell, column) => cellXml(cell, row, column)).join("")}</a:tr>`).join("")}` +
    `</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`
  );
}
