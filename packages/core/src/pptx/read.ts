import { newSlide } from "../slides/edit";
import { slotsOf } from "../slides/layouts";
import type {
  BoxObject,
  Build,
  Design,
  Frame,
  PictureObject,
  PresentationSlide,
  Size,
  SlideBackground,
  SlideLayout,
  SlideObject,
  SlotChange,
  TableCell,
  TableObject,
  Transition,
  TransitionKind,
} from "../slides/model";
import { isEmpty } from "../slides/words";
import { plainLook } from "../theme";
import { readOutline } from "./outline";
import type { FilePaint, FileTheme } from "./paint";
import {
  numberOf,
  paletteOfFile,
  percentOf,
  readColor,
  readPaint,
  readStroke,
  readTheme,
  styled,
} from "./paint";
import type { Parts, Relations } from "./parts";
import { openParts, relationOf } from "./parts";
import type { TextStyles } from "./text";
import { readBody, readWords } from "./text";
import type { Xml } from "./xml";
import { all, child, find, textOfXml } from "./xml";
import { FileProblem, openZip } from "./zip";

/** What we could not take over. Each has a sentence in the words of the app. */
export const missingParts = [
  "chart",
  "picture",
  "outsidePicture",
  "media",
  "sound",
  "embedded",
  "ink",
  "formula",
  "shape",
  "motion",
  "macros",
  "comments",
  "slide",
  "many",
] as const;
export type MissingPart = (typeof missingParts)[number];

export interface Missing {
  what: MissingPart;
  /** Numbers of slides, from 1. Empty when it is about the whole file. */
  slides: number[];
}

export interface ReadFile {
  slides: PresentationSlide[];
  size: Size;
  design: Design;
  missing: Missing[];
  /** Pictures and videos that the slides use. Their objects have these names instead of an id. */
  media: string[];
  open: (name: string) => Promise<Blob | null>;
}

const POINT = 12_700;
const MOST_SLIDES = 500;
const MOST_OBJECTS = 400;
const FURTHEST = 20_000;
const OLD_OFFICE = [0xd0, 0xcf, 0x11, 0xe0];

/** Reads slides from a PowerPoint file. Nothing in it is run, loaded from elsewhere or written. */
export async function readPowerPoint(file: Blob, nextId: () => string): Promise<ReadFile> {
  const start = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  // Files from before 2007, and files with a password, begin like this.
  if (OLD_OFFICE.every((byte, index) => start[index] === byte)) throw new FileProblem("old");
  const zip = await openZip(file);
  const parts = openParts(zip);
  const main = relationOf(await parts.relations(""), "officeDocument")?.target;
  const root = main ? await parts.xml(main) : null;
  if (!main || root?.name !== "presentation") throw new FileProblem("other");

  const reader = await openReader(parts, main, root, nextId);
  const slides: PresentationSlide[] = [];
  const list = all(child(root, "sldIdLst"), "sldId");
  for (const [index, { attributes }] of list.slice(0, MOST_SLIDES).entries()) {
    const path = reader.relations.get(attributes["r:id"] ?? "")?.target;
    try {
      const slide = path && (await readSlide(reader, path, index + 1));
      if (slide) slides.push(slide);
      else reader.miss("slide", index + 1);
    } catch (error) {
      // One damaged slide does not cost the others.
      if (!(error instanceof FileProblem) || error.reason === "large") throw error;
      reader.miss("slide", index + 1);
    }
  }
  if (list.length > MOST_SLIDES) reader.miss("many");
  if (list.length > 0 && slides.length === 0) throw new FileProblem("damaged");
  if ([...zip.names].some((name) => /vbaProject\.bin$/i.test(name))) reader.miss("macros");
  if ([...zip.names].some((name) => /\/comments\//.test(name))) reader.miss("comments");
  return {
    slides,
    size: reader.size,
    design: await reader.design(),
    missing: reader.missing(),
    media: [...reader.media],
    open: zip.file,
  };
}

interface Master {
  path: string;
  root: Xml;
  theme: FileTheme;
  relations: Relations;
}

interface Layout {
  path: string;
  root: Xml;
  relations: Relations;
  master: Master;
  /** The one of our layouts that is most like it. */
  ours: SlideLayout;
}

interface Reader {
  parts: Parts;
  relations: Relations;
  size: Size;
  /** What the file says about text that nothing else speaks about. */
  text: Xml | undefined;
  tables: Xml | null;
  nextId: () => string;
  layout: (path: string) => Promise<Layout>;
  /** The name under which the design keeps what lies behind this layout. */
  decor: (layout: Layout) => string;
  own: (key: string, objects: SlideObject[]) => void;
  design: () => Promise<Design>;
  miss: (what: MissingPart, slide?: number) => void;
  missing: () => Missing[];
  media: Set<string>;
}

async function openReader(
  parts: Parts,
  main: string,
  root: Xml,
  nextId: () => string,
): Promise<Reader> {
  const relations = await parts.relations(main);
  const { cx, cy } = child(root, "sldSz")?.attributes ?? {};
  const side = (value: string | undefined, usual: number) =>
    Math.min(Math.max(numberOf(value, usual * POINT) / POINT, 100), 5000);
  const size = { width: side(cx, 960), height: side(cy, 540) };
  const tables = relationOf(relations, "tableStyles");
  const found = new Map<MissingPart, Set<number>>();
  const media = new Set<string>();
  const masters = new Map<string, Promise<Master>>();
  const layouts = new Map<string, Promise<Layout>>();
  const decor = new Map<string, SlideObject[]>();
  const drawn = new Map<Layout, string>();
  let first: Master | undefined;

  const readMaster = async (path: string): Promise<Master> => {
    const master = await parts.xml(path);
    if (!master) throw new FileProblem("damaged");
    const own = await parts.relations(path);
    const themePath = relationOf(own, "theme")?.target;
    const themeRoot = themePath ? await parts.xml(themePath) : null;
    const map = child(master, "clrMap")?.attributes ?? {};
    first ??= { path, root: master, theme: readTheme(themeRoot, map, true), relations: own };
    if (first.path === path) return first;
    return { path, root: master, theme: readTheme(themeRoot, map, false), relations: own };
  };
  const readLayout = async (path: string): Promise<Layout> => {
    const layout = await parts.xml(path);
    const own = await parts.relations(path);
    const masterPath = relationOf(own, "slideMaster")?.target;
    if (!layout || !masterPath) throw new FileProblem("damaged");
    const known = masters.get(masterPath) ?? readMaster(masterPath);
    masters.set(masterPath, known);
    return { path, root: layout, relations: own, master: await known, ours: likeOurs(layout) };
  };

  const reader: Reader = {
    parts,
    relations,
    size,
    text: child(root, "defaultTextStyle"),
    tables: tables ? await parts.xml(tables.target).catch(() => null) : null,
    nextId,
    media,
    layout: (path) => {
      const known = layouts.get(path) ?? readLayout(path);
      layouts.set(path, known);
      return known;
    },
    decor: (layout) => {
      const known = drawn.get(layout);
      if (known) return known;
      // The first layout of each kind is what new slides of that kind get.
      const key = decor.has(layout.ours) ? `file ${drawn.size + 1}` : layout.ours;
      drawn.set(layout, key);
      decor.set(key, drawBehind(reader, layout));
      return key;
    },
    own: (key, objects) => decor.set(key, objects),
    miss: (what, slide) => {
      const slides = found.get(what) ?? new Set();
      if (slide !== undefined) slides.add(slide);
      found.set(what, slides);
    },
    missing: () =>
      missingParts.flatMap((what) => {
        const slides = found.get(what);
        return slides ? [{ what, slides: [...slides].toSorted((a, b) => a - b) }] : [];
      }),
    design: async () => {
      const paths = [...relations.values()].filter(({ type }) => type === "slideMaster");
      if (!first && paths[0]) first = await readMaster(paths[0].target);
      const master = first;
      if (!master) throw new FileProblem("damaged");
      for (const { type, target } of master.relations.values()) {
        if (type !== "slideLayout") continue;
        const layout = await reader.layout(target).catch(() => null);
        if (layout && !decor.has(layout.ours)) reader.decor(layout);
      }
      const known = [...drawn].map(([layout, key]) => ({ layout, key }));
      const usual = known.filter(({ layout, key }) => key === layout.ours);
      return makeDesign(master, size, decor, usual, reader);
    },
  };
  return reader;
}

const typesOfLayouts: Record<string, SlideLayout> = {
  title: "title",
  ctrTitle: "title",
  obj: "content",
  tx: "content",
  secHead: "section",
  twoObj: "two",
  twoColTx: "two",
  twoTxTwoObj: "compare",
  titleOnly: "heading",
  blank: "blank",
};

function likeOurs(layout: Xml): SlideLayout {
  const known = typesOfLayouts[layout.attributes["type"] ?? ""];
  if (known) return known;
  const kinds = placeholdersOf(layout).map(({ type }) => type);
  const has = (...names: string[]) => kinds.filter((kind) => names.includes(kind)).length;
  if (has("ctrTitle")) return "title";
  const bodies = has("body", "obj");
  if (!has("title")) return "blank";
  if (has("subTitle")) return "title";
  if (bodies === 0) return "heading";
  if (bodies === 2) return "two";
  return bodies === 4 ? "compare" : "content";
}

interface Placeholder {
  type: string;
  index: string | undefined;
  node: Xml;
}

const shapeKinds = ["sp", "pic", "graphicFrame", "cxnSp"];

function placeholderOf(node: Xml): Placeholder | null {
  const own = node.children.find(({ name }) => /^nv.*Pr$/.test(name));
  const found = find(own, "nvPr", "ph");
  if (!found) return null;
  return { type: found.attributes["type"] ?? "obj", index: found.attributes["idx"], node };
}

const placeholdersOf = (page: Xml): Placeholder[] =>
  (find(page, "cSld", "spTree")?.children ?? [])
    .filter(({ name }) => shapeKinds.includes(name))
    .flatMap((node) => placeholderOf(node) ?? []);

const family = (type: string) =>
  type === "ctrTitle" ? "title" : ["title", "dt", "ftr", "sldNum"].includes(type) ? type : "body";

/** The same place on the layout and on the master, which say what the slide leaves out. */
function ancestors({ type, index }: Placeholder, layout: Layout, isOnLayout: boolean): Xml[] {
  const onMaster = placeholdersOf(layout.master.root).find((one) => one.type === family(type));
  const places = isOnLayout ? [] : placeholdersOf(layout.root);
  const onLayout =
    places.find((one) => index !== undefined && one.index === index) ??
    places.find((one) => one.type === type) ??
    places.find((one) => family(one.type) === family(type) && family(type) !== "body");
  return [onLayout?.node, onMaster?.node].filter((one) => one !== undefined);
}

/** Where a shape is. Angles are in degrees. */
interface Place {
  frame: Frame;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
}

function readPlace(transform: Xml | undefined): Place | null {
  const [off, ext] = [child(transform, "off"), child(transform, "ext")];
  if (!transform || !off || !ext) return null;
  const { rot, flipH, flipV } = transform.attributes;
  const isOn = (value: string | undefined) => value === "1" || value === "true";
  return {
    frame: {
      x: numberOf(off.attributes["x"]) / POINT,
      y: numberOf(off.attributes["y"]) / POINT,
      width: Math.abs(numberOf(ext.attributes["cx"])) / POINT,
      height: Math.abs(numberOf(ext.attributes["cy"])) / POINT,
    },
    rotation: numberOf(rot) / 60_000,
    flipX: isOn(flipH),
    flipY: isOn(flipV),
  };
}

interface Group extends Place {
  /** The space in which its children are placed. */
  inside: Frame;
}

/** Puts a child of a group where it is on the slide. */
function outOf(group: Group, { frame, rotation, flipX, flipY }: Place): Place {
  const { frame: outer, inside } = group;
  const [across, down] = [
    inside.width > 0 ? outer.width / inside.width : 1,
    inside.height > 0 ? outer.height / inside.height : 1,
  ];
  const isLying = Math.abs((((rotation % 180) + 180) % 180) - 90) < 45;
  const width = frame.width * (isLying ? down : across);
  const height = frame.height * (isLying ? across : down);
  const center = { x: outer.x + outer.width / 2, y: outer.y + outer.height / 2 };
  let dx = outer.x + (frame.x + frame.width / 2 - inside.x) * across - center.x;
  let dy = outer.y + (frame.y + frame.height / 2 - inside.y) * down - center.y;
  if (group.flipX) dx = -dx;
  if (group.flipY) dy = -dy;
  const angle = (group.rotation / 180) * Math.PI;
  const [x, y] = [
    center.x + dx * Math.cos(angle) - dy * Math.sin(angle),
    center.y + dx * Math.sin(angle) + dy * Math.cos(angle),
  ];
  const isMirrored = group.flipX !== group.flipY;
  return {
    frame: { x: x - width / 2, y: y - height / 2, width, height },
    rotation: (isMirrored ? -rotation : rotation) + group.rotation,
    flipX: flipX !== group.flipX,
    flipY: flipY !== group.flipY,
  };
}

const keepNear = (value: number) =>
  Math.round(Math.min(Math.max(value, -FURTHEST), FURTHEST) * 100) / 100;

function placed({ frame, rotation }: Place): { frame: Frame; rotation?: number } {
  const { x, y, width, height } = frame;
  const turned = Math.round((((rotation % 360) + 360) % 360) * 100) / 100;
  return {
    frame: { x: keepNear(x), y: keepNear(y), width: keepNear(width), height: keepNear(height) },
    ...(turned !== 0 && { rotation: turned }),
  };
}

interface Drawing {
  reader: Reader;
  layout: Layout;
  relations: Relations;
  /** Zero for what lies behind a slide. */
  slide: number;
  isOnLayout: boolean;
  groups: Group[];
  groupPaint?: FilePaint | undefined;
  groupId?: string;
  /** Drawings that SmartArt keeps of itself. */
  drawings: Map<string, Xml>;
  /** Which of our objects came from a shape. */
  ids: Map<string, string[]>;
  /** Our places on the layout that are still free. */
  free: string[];
}

/** What a master and a layout draw behind every slide. Their placeholders are only examples. */
function drawBehind(reader: Reader, layout: Layout): SlideObject[] {
  const { master } = layout;
  const draw = (page: Xml, relations: Relations) =>
    readShapes(
      (find(page, "cSld", "spTree")?.children ?? []).filter((one) => !placeholderOf(one)),
      { ...plainDrawing(reader, layout, relations), isOnLayout: true },
    );
  const hidesMaster = isOff(layout.root.attributes["showMasterSp"]);
  return [
    ...drawPaper(reader, layout, layout.root, 0),
    ...(hidesMaster ? [] : draw(master.root, master.relations)),
    ...draw(layout.root, layout.relations),
  ].slice(0, MOST_OBJECTS);
}

const isOff = (value: string | undefined) => value === "0" || value === "false";

const plainDrawing = (reader: Reader, layout: Layout, relations: Relations): Drawing => ({
  reader,
  layout,
  relations,
  slide: 0,
  isOnLayout: false,
  groups: [],
  drawings: new Map(),
  ids: new Map(),
  free: [],
});

function backgroundPaint(page: Xml, { master: { theme } }: Layout): FilePaint | undefined {
  const background = find(page, "cSld", "bg");
  const reference = child(background, "bgRef");
  if (!reference) return readPaint(child(background, "bgPr"), theme, undefined);
  const index = numberOf(reference.attributes["idx"]);
  const list = index > 1000 ? theme.backgrounds : theme.fills;
  const node = styled(list, { ...reference, attributes: { idx: `${index % 1000}` } });
  const paint = readColor(reference, theme) ?? undefined;
  if (!node) return paint && { fill: { color: paint.color } };
  return readPaint(
    { name: "", attributes: {}, children: [node], text: "" },
    theme,
    undefined,
    paint,
  );
}

/** The paper itself, where it is more than one colour. */
function drawPaper(reader: Reader, layout: Layout, page: Xml, slide: number): SlideObject[] {
  const { master, relations } = layout;
  const own = backgroundPaint(page, layout);
  const paint = own ?? backgroundPaint(master.root, layout);
  const from = own ? relations : master.relations;
  if (!paint) return [];
  const frame = { x: 0, y: 0, ...reader.size };
  const id = reader.nextId();
  if ("fill" in paint) {
    if (!own && !paint.fill.to) return [];
    return [{ id, kind: "box", shape: "rectangle", frame, words: [], fill: paint.fill }];
  }
  const drawing = { ...plainDrawing(reader, layout, from), slide };
  const picture = readBlip(paint.picture, drawing);
  return picture ? [{ id, kind: "picture", frame, fit: "stretch", ...picture }] : [];
}

const pictureNames = /\.(png|jpe?g|jfif|gif|bmp|webp|svg)$/i;
const videoNames = /\.(mp4|m4v|webm)$/i;

/** The picture inside a fill. Null when it cannot be shown. */
function readBlip(
  holder: Xml | undefined,
  { reader, relations, slide }: Drawing,
): Pick<PictureObject, "picture" | "crop" | "opacity"> | null {
  const blip = child(holder, "blip");
  const relation = relations.get(blip?.attributes["r:embed"] ?? "");
  if (!relation || relation.isOutside) {
    const isOutside = relation?.isOutside || blip?.attributes["r:link"] !== undefined;
    reader.miss(isOutside ? "outsidePicture" : "picture", slide || undefined);
    return null;
  }
  if (!pictureNames.test(relation.target)) {
    reader.miss("picture", slide || undefined);
    return null;
  }
  reader.media.add(relation.target);
  const { l, t, r, b } = child(holder, "srcRect")?.attributes ?? {};
  const cut = (value: string | undefined) => Math.min(Math.max(percentOf(value), 0), 0.99);
  const crop = { left: cut(l), top: cut(t), right: cut(r), bottom: cut(b) };
  const isCropped = Object.values(crop).some((part) => part > 0);
  const alpha = child(blip, "alphaModFix")?.attributes["amt"];
  return {
    picture: relation.target,
    ...(isCropped && crop.left + crop.right < 1 && crop.top + crop.bottom < 1 && { crop }),
    ...(alpha && { opacity: Math.min(Math.max(Math.round(percentOf(alpha) * 100), 0), 100) }),
  };
}

function readShapes(nodes: Xml[], drawing: Drawing): SlideObject[] {
  return nodes.flatMap((node): SlideObject[] => {
    switch (node.name) {
      case "sp":
        return readShape(node, drawing);
      case "pic":
        return readPicture(node, drawing);
      case "cxnSp":
        return readShape(node, drawing);
      case "grpSp":
        return readGroup(node, drawing);
      case "graphicFrame":
        return readGraphic(node, drawing);
      case "contentPart":
        drawing.reader.miss("ink", drawing.slide || undefined);
        return [];
      case "AlternateContent": {
        // The fallback is what older programs can draw, and so can we.
        const old = child(node, "Fallback");
        const chosen = old?.children.length ? old : child(node, "Choice");
        return readShapes(chosen?.children ?? [], drawing);
      }
      default:
        return [];
    }
  });
}

function identify(node: Xml, drawing: Drawing, ids: string[]): void {
  const own = node.children.find(({ name }) => /^nv.*Pr$/.test(name));
  const id = child(own, "cNvPr")?.attributes["id"];
  if (id !== undefined) drawing.ids.set(id, ids);
}

function basics(node: Xml, drawing: Drawing) {
  const own = node.children.find(({ name }) => /^nv.*Pr$/.test(name));
  const { name, hidden, descr } = child(own, "cNvPr")?.attributes ?? {};
  const isHidden = hidden === "1" || hidden === "true";
  return {
    base: {
      id: drawing.reader.nextId(),
      ...(name && { name: name.slice(0, 300) }),
      ...(isHidden && { hidden: true as const }),
      ...(drawing.groupId && { group: drawing.groupId }),
    },
    about: descr?.slice(0, 1000),
  };
}

const moved = (place: Place, { groups }: Drawing) =>
  groups.reduceRight((inner, group) => outOf(group, inner), place);

function readGroup(node: Xml, drawing: Drawing): SlideObject[] {
  const properties = child(node, "grpSpPr");
  const transform = child(properties, "xfrm");
  const place = readPlace(transform);
  const [off, ext] = [child(transform, "chOff"), child(transform, "chExt")];
  const inside = {
    x: numberOf(off?.attributes["x"]) / POINT,
    y: numberOf(off?.attributes["y"]) / POINT,
    width: numberOf(ext?.attributes["cx"]) / POINT,
    height: numberOf(ext?.attributes["cy"]) / POINT,
  };
  const { theme } = drawing.layout.master;
  const objects = readShapes(node.children, {
    ...drawing,
    groups: place ? [...drawing.groups, { ...place, inside }] : drawing.groups,
    groupPaint: readPaint(properties, theme, drawing.groupPaint) ?? drawing.groupPaint,
    groupId: drawing.groupId ?? drawing.reader.nextId(),
  });
  identify(
    node,
    drawing,
    objects.map(({ id }) => id),
  );
  return objects;
}

const lineKinds = ["line", "straightConnector1"];

function styleOf(node: Xml, name: string, theme: FileTheme) {
  const reference = find(node, "style", name);
  return { reference, paint: readColor(reference, theme) ?? undefined };
}

const wrap = (node: Xml | undefined): Xml | undefined =>
  node && { name: "", attributes: {}, children: [node], text: "" };

function hasShadow(properties: Xml | undefined, node: Xml, theme: FileTheme): boolean {
  const own = child(properties, "effectLst");
  if (own) return child(own, "outerShdw") !== undefined;
  const { reference } = styleOf(node, "effectRef", theme);
  return find(styled(theme.effects, reference), "effectLst", "outerShdw") !== undefined;
}

function readShape(node: Xml, drawing: Drawing): SlideObject[] {
  const { reader, layout, slide } = drawing;
  const { theme } = layout.master;
  const properties = child(node, "spPr");
  const holder = placeholderOf(node);
  const older = holder ? ancestors(holder, layout, drawing.isOnLayout) : [];
  const sources = [properties, ...older.map((one) => child(one, "spPr"))];
  const place = sources.map((one) => readPlace(child(one, "xfrm"))).find(Boolean);
  if (!place) return [];
  const { base } = basics(node, drawing);
  const on = moved(place, drawing);
  const { reference: lineStyle, paint: lineColor } = styleOf(node, "lnRef", theme);
  const stroke = readStroke(
    // What this shape says itself, then its style, and only then its place on the layout.
    [
      child(properties, "ln"),
      styled(theme.lines, lineStyle),
      ...older.map((one) => find(one, "spPr", "ln")),
    ],
    theme,
    lineColor,
  );
  const kind = find(properties, "prstGeom")?.attributes["prst"] ?? "";
  if (lineKinds.includes(kind)) {
    if (!stroke) return [];
    identify(node, drawing, [base.id]);
    return [readLine(on, stroke, sources, base)];
  }

  const { reference: fillStyle, paint: fillColor } = styleOf(node, "fillRef", theme);
  const isConnector = node.name === "cxnSp";
  // Null means that someone took the colour away, so whoever comes later has no say.
  const paint = isConnector
    ? null
    : [
        readPaint(properties, theme, drawing.groupPaint),
        readPaint(wrap(styled(theme.fills, fillStyle)), theme, undefined, fillColor),
        ...older.map((one) => readPaint(child(one, "spPr"), theme, undefined)),
      ].find((one) => one !== undefined);
  const outline = sources
    .map((one) => readOutline(one, place.frame.width, place.frame.height))
    .find((one) => one !== null) ?? { shape: "rectangle" as const };
  if (outline.isSimpler) reader.miss("shape", slide || undefined);
  const { isSimpler: _isSimpler, ...shape } = outline;

  const body = child(node, "txBody");
  const slot = holder && !drawing.isOnLayout ? takeSlot(holder, drawing) : undefined;
  const isTitle = holder !== null && family(holder.type) === "title";
  const styles: TextStyles = {
    own: child(body, "lstStyle"),
    reference: styleOf(node, "fontRef", theme).paint ?? null,
    inherited: [
      ...older.map((one) => find(one, "txBody", "lstStyle")),
      find(layout.master.root, "txStyles", textStyleOf(holder)),
      reader.text,
    ],
  };
  const { words, size } = readWords(body, styles, {
    theme,
    relations: drawing.relations,
    slideNumber: slide,
    usualFont: isTitle && slot ? theme.fonts.heading : theme.fonts.body,
    onMissing: (what) => reader.miss(what, slide || undefined),
  });
  const hasWords = !isEmpty(words);
  const isPlace = holder !== null && !hasWords;
  // Nobody sees an empty place during a slide show.
  if (isPlace && !slot) return [];
  if (!hasWords && !paint && !stroke && !slot) return [];
  const { turned, wraps, anchor, fit, inset } = readBody([
    body,
    ...older.map((one) => child(one, "txBody")),
  ]);
  const picture = paint && "picture" in paint ? readBlip(paint.picture, drawing) : null;
  const flip = on.flipX && on.flipY ? "both" : on.flipX ? "x" : on.flipY ? "y" : undefined;
  const position = placed(turned ? turnedPlace(on, turned) : on);
  const box: BoxObject = {
    ...base,
    kind: "box",
    ...position,
    ...(turned ? { shape: "rectangle" } : shape),
    ...(slot && { slot }),
    ...(flip && !turned && { flip }),
    ...(paint && "fill" in paint && !isPlace && { fill: paint.fill }),
    ...(stroke && !picture && !isPlace && { stroke }),
    ...(hasShadow(properties, node, theme) && (paint || stroke) && { shadow: true }),
    words,
    size,
    anchor,
    fit: fit!,
    inset: inset!,
  };
  if (!wraps && !box.fill && !box.stroke) widen(box);
  if (!picture) {
    identify(node, drawing, [box.id]);
    return [box];
  }
  const below: PictureObject = {
    ...base,
    id: reader.nextId(),
    kind: "picture",
    ...placed(on),
    ...shape,
    fit: "stretch",
    ...picture,
    ...(stroke && { stroke }),
  };
  identify(node, drawing, [below.id, box.id]);
  return hasWords ? [below, box] : [below];
}

/** Words that never break get more room, because our letters may be a little wider. */
function widen(box: BoxObject): void {
  const { frame, words } = box;
  if (!frame) return;
  const more = frame.width * 0.3;
  const align = words.find(({ runs }) => runs.some(({ text }) => text.trim()))?.align;
  const left = align === "right" ? more : align === "center" ? more / 2 : 0;
  box.frame = { ...frame, x: keepNear(frame.x - left), width: keepNear(frame.width + more) };
}

/** Words that are turned in their shape become a shape that is turned. */
function turnedPlace({ frame, rotation, ...rest }: Place, by: number): Place {
  const { x, y, width, height } = frame;
  return {
    ...rest,
    rotation: rotation + by,
    frame: {
      x: x + (width - height) / 2,
      y: y + (height - width) / 2,
      width: height,
      height: width,
    },
  };
}

function textStyleOf(place: Placeholder | null): string {
  if (!place) return "otherStyle";
  const kind = family(place.type);
  return kind === "title" ? "titleStyle" : kind === "body" ? "bodyStyle" : "otherStyle";
}

/** Which place on our own layout this one is. */
function takeSlot({ type }: Placeholder, drawing: Drawing): string | undefined {
  const kind = family(type);
  if (["dt", "ftr", "sldNum"].includes(type)) return undefined;
  const wanted = kind === "title" ? ["title"] : drawing.free.filter((one) => one !== "title");
  const slot = wanted.find((one) => drawing.free.includes(one));
  if (slot) drawing.free.splice(drawing.free.indexOf(slot), 1);
  return slot;
}

type Base = ReturnType<typeof basics>["base"];

function readLine(
  place: Place,
  stroke: NonNullable<ReturnType<typeof readStroke>>,
  properties: (Xml | undefined)[],
  base: Base,
): SlideObject {
  const end = (name: string) => {
    const found = properties.map((one) => find(one, "ln", name)?.attributes["type"]).find(Boolean);
    if (!found || found === "none") return undefined;
    return found === "oval" || found === "diamond" ? ("dot" as const) : ("arrow" as const);
  };
  const ends = [end("headEnd"), end("tailEnd")];
  // Ours go from left to right.
  const [start, stop] = place.flipX ? ends.toReversed() : ends;
  return {
    ...base,
    kind: "line",
    ...placed(place),
    stroke,
    ...(place.flipX !== place.flipY && { rising: true }),
    ...(start && { start }),
    ...(stop && { end: stop }),
  };
}

function readPicture(node: Xml, drawing: Drawing): SlideObject[] {
  const { reader, layout, relations, slide } = drawing;
  const { theme } = layout.master;
  const holder = placeholderOf(node);
  const older = holder ? ancestors(holder, layout, drawing.isOnLayout) : [];
  const properties = child(node, "spPr");
  const place = [properties, ...older.map((one) => child(one, "spPr"))]
    .map((one) => readPlace(child(one, "xfrm")))
    .find(Boolean);
  if (!place) return [];
  const { base, about } = basics(node, drawing);
  const at = slide || undefined;
  const own = find(node, "nvPicPr", "nvPr");
  if (child(own, "audioFile") ?? child(own, "wavAudioFile")) reader.miss("sound", at);
  let picture = readBlip(child(node, "blipFill"), drawing);
  const video = readVideo(own, relations);
  if (video) {
    reader.media.add(video);
    picture = { picture: video };
  } else if (child(own, "videoFile")) reader.miss("media", at);
  if (!picture) return [];
  const { width, height } = place.frame;
  const outline = readOutline(properties, width, height) ?? { shape: "rectangle" as const };
  const { isSimpler: _isSimpler, ...shape } = outline;
  const stroke = readStroke([child(properties, "ln")], theme);
  const slot = holder && layout.ours === "side" ? takeSlot(holder, drawing) : undefined;
  identify(node, drawing, [base.id]);
  return [
    {
      ...base,
      kind: "picture",
      ...placed(moved(place, drawing)),
      fit: "stretch",
      ...picture,
      ...(about && { about }),
      ...(slot && { slot }),
      ...(shape.shape !== "rectangle" || shape.path ? shape : {}),
      ...(stroke && { stroke }),
      ...(hasShadow(properties, node, theme) && { shadow: true }),
    },
  ];
}

/** A film inside the file. One that is only linked stays where it is. */
function readVideo(own: Xml | undefined, relations: Relations): string | null {
  if (!child(own, "videoFile")) return null;
  const media = all(child(own, "extLst"), "ext")
    .map((one) => child(one, "media"))
    .find(Boolean);
  const ids = [media?.attributes["r:embed"], child(own, "videoFile")?.attributes["r:link"]];
  const found = ids.map((id) => relations.get(id ?? "")).find((one) => one && !one.isOutside);
  return found && videoNames.test(found.target) ? found.target : null;
}

function readGraphic(node: Xml, drawing: Drawing): SlideObject[] {
  const { reader, slide } = drawing;
  const at = slide || undefined;
  const data = find(node, "graphic", "graphicData");
  const table = child(data, "tbl");
  if (table) return readTable(node, table, drawing);
  if (child(data, "relIds")) {
    const { relations } = drawing;
    const drawn = [...drawing.drawings.values()];
    const id = child(data, "relIds")!.attributes["r:dm"] ?? "";
    const own = drawing.drawings.get(relations.get(id)?.target ?? "") ?? drawn[0];
    const place = readPlace(child(node, "xfrm"));
    if (!own || !place) {
      reader.miss("shape", at);
      return [];
    }
    const { width, height } = place.frame;
    const objects = readShapes(child(own, "spTree")?.children ?? [], {
      ...drawing,
      groups: [...drawing.groups, { ...place, inside: { x: 0, y: 0, width, height } }],
      groupId: drawing.groupId ?? reader.nextId(),
    });
    identify(
      node,
      drawing,
      objects.map(({ id: one }) => one),
    );
    return objects;
  }
  const picture = findDeep(child(data, "oleObj") ?? child(data, "AlternateContent"), "pic");
  if (picture) return readPicture(picture, drawing);
  reader.miss(child(data, "chart") ? "chart" : "embedded", at);
  return [];
}

function findDeep(node: Xml | undefined, name: string): Xml | undefined {
  for (const one of node?.children ?? []) {
    const found = one.name === name ? one : findDeep(one, name);
    if (found) return found;
  }
  return undefined;
}

/** Colours that a style of the file gives to a part of a table. */
function tableStyle(styles: Xml | null, id: string, part: string, theme: FileTheme) {
  const style = all(styles ?? undefined, "tblStyle").find(
    ({ attributes }) => attributes["styleId"] === id,
  );
  const own = child(style, part);
  const words = child(own, "tcTxStyle");
  const paint = readPaint(find(own, "tcStyle", "fill"), theme, undefined);
  return {
    fill: paint && "fill" in paint ? paint.fill : undefined,
    color: readColor(words, theme),
    bold: words?.attributes["b"] === "on",
  };
}

function readTable(node: Xml, table: Xml, drawing: Drawing): SlideObject[] {
  const { reader, layout, slide } = drawing;
  const { theme } = layout.master;
  const place = readPlace(child(node, "xfrm"));
  const rows = all(table, "tr").slice(0, 200);
  const widths = all(child(table, "tblGrid"), "gridCol").slice(0, 50);
  if (!place || rows.length === 0 || widths.length === 0) return [];
  const properties = child(table, "tblPr");
  const isOn = (name: string) => ["1", "true"].includes(properties?.attributes[name] ?? "");
  const id = textOfXml(child(properties, "tableStyleId")).trim();
  const style = (part: string) => tableStyle(reader.tables, id, part, theme);
  const [whole, head, band] = [style("wholeTbl"), style("firstRow"), style("band1H")];
  const size = (value: string | undefined) =>
    Math.min(Math.max(numberOf(value) / POINT, 1), 20_000);
  const read = rows.map((row, index) =>
    Array.from({ length: widths.length }, (_, column): TableCell | null => {
      const cell = all(row, "tc")[column];
      const { hMerge, vMerge, gridSpan, rowSpan } = cell?.attributes ?? {};
      if (hMerge === "1" || vMerge === "1" || hMerge === "true" || vMerge === "true") return null;
      const isHead = isOn("firstRow") && index === 0;
      const isBand = isOn("bandRow") && (index - (isOn("firstRow") ? 1 : 0)) % 2 === 0 && !isHead;
      const look = isHead ? head : isBand && band.fill ? { ...whole, fill: band.fill } : whole;
      const own = child(cell, "tcPr");
      const paint = readPaint(own, theme, undefined);
      const fill =
        paint === undefined ? look.fill : paint && "fill" in paint ? paint.fill : undefined;
      const { words } = readWords(
        child(cell, "txBody"),
        {
          own: undefined,
          reference: look.color ?? whole.color,
          inherited: [undefined, reader.text],
        },
        {
          theme,
          relations: drawing.relations,
          slideNumber: slide,
          usualFont: theme.fonts.body,
          onMissing: (what) => reader.miss(what, slide || undefined),
        },
      );
      const [across, down] = [numberOf(gridSpan, 1), numberOf(rowSpan, 1)];
      const anchor = ({ ctr: "middle", b: "bottom" } as const)[own?.attributes["anchor"] ?? ""];
      return {
        words: words.map((one) => cellWords(one, look.bold)),
        // Without a fill of its own, our table would paint the first row itself.
        fill: fill ?? { color: theme.isMain ? "back" : "#ffffff", opacity: 0 },
        anchor: anchor ?? "top",
        ...(across > 1 && { across: Math.min(across, widths.length - column) }),
        ...(down > 1 && { down: Math.min(down, rows.length - index) }),
      };
    }),
  );
  const { base } = basics(node, drawing);
  identify(node, drawing, [base.id]);
  const object: TableObject = {
    ...base,
    kind: "table",
    ...placed(moved(place, drawing)),
    columns: widths.map(({ attributes }) => size(attributes["w"])),
    heights: rows.map(({ attributes }) => size(attributes["h"])),
    rows: read,
    ...(isOn("firstRow") && { header: true }),
    ...(isOn("bandRow") && { bands: true }),
  };
  return [object];
}

const cellWords = (paragraph: TableCell["words"][number], isBold: boolean) => ({
  ...paragraph,
  runs: paragraph.runs.map((run) => ({
    ...run,
    // The usual size of our own tables is another one.
    size: run.size ?? 18,
    ...(isBold && { bold: true }),
  })),
});

async function readSlide(
  reader: Reader,
  path: string,
  number: number,
): Promise<PresentationSlide | null> {
  const { parts, nextId } = reader;
  const root = await parts.xml(path);
  if (root?.name !== "sld") return null;
  const relations = await parts.relations(path);
  const layoutPath = relationOf(relations, "slideLayout")?.target;
  if (!layoutPath) return null;
  const layout = withOwnColors(await reader.layout(layoutPath), root);
  const drawing: Drawing = {
    ...plainDrawing(reader, layout, relations),
    slide: number,
    free: Object.keys(slotsOf(layout.ours)),
    drawings: await readDrawings(parts, relations),
  };
  const objects = readShapes(find(root, "cSld", "spTree")?.children ?? [], drawing);
  if (objects.length > MOST_OBJECTS) reader.miss("many", number);
  const kept = objects.slice(0, MOST_OBJECTS);
  const transition = readTransition(root);
  const { builds, isMore } = readBuilds(child(root, "timing"), drawing.ids, kept);
  if (isMore) reader.miss("motion", number);
  const plain = await reader.layout(layoutPath);
  const decor = drawOwn(reader, layout, plain, root, relations, number);
  return {
    ...newSlide("blank", nextId),
    layout: layout.ours,
    objects: kept,
    notes: await readNotes(parts, relations),
    ...paperOf(layout, root, decor),
    ...(decor.key !== layout.ours && { decor: decor.key }),
    ...(isOff(root.attributes["show"]) && { hidden: true }),
    ...(transition && { transition }),
    ...(builds.length > 0 && { builds }),
  };
}

/** A slide can give the colours of its theme other jobs, such as light words on a dark paper. */
function withOwnColors(layout: Layout, slide: Xml): Layout {
  const map =
    find(slide, "clrMapOvr", "overrideClrMapping") ??
    find(layout.root, "clrMapOvr", "overrideClrMapping");
  if (!map) return layout;
  const { master } = layout;
  const theme = { ...master.theme, map: map.attributes, isMain: false };
  return { ...layout, master: { ...master, theme } };
}

interface Behind {
  key: string;
  /** The colour of the paper, when it is only a colour. */
  color?: string;
}

/** What lies behind this slide: the drawing of its layout, unless the slide has a paper of its own. */
function drawOwn(
  reader: Reader,
  layout: Layout,
  plain: Layout,
  slide: Xml,
  relations: Relations,
  number: number,
): Behind {
  const own = backgroundPaint(slide, layout);
  const hidesAll = isOff(slide.attributes["showMasterSp"]);
  if (!own && !hidesAll && layout === plain) return { key: reader.decor(plain) };
  const from = { ...layout, relations: own ? relations : layout.relations };
  const paper =
    own && "fill" in own && !own.fill.to
      ? []
      : drawPaper(reader, from, own ? slide : layout.root, number);
  const key = `slide ${number}`;
  const drawn = drawBehind(reader, layout);
  const papers = drawPaper(reader, layout, layout.root, 0).length;
  reader.own(key, [...paper, ...(hidesAll ? [] : drawn.slice(papers))]);
  return { key, ...(own && "fill" in own && { color: own.fill.color }) };
}

function paperOf(layout: Layout, slide: Xml, { color }: Behind): { background?: SlideBackground } {
  if (color) return { background: { color } };
  const { master } = layout;
  const paint = backgroundPaint(slide, layout) ?? backgroundPaint(layout.root, layout);
  // A layout with a paper of its own draws it, so only another master needs a colour here.
  if (paint || master.theme.isMain) return {};
  const own = backgroundPaint(master.root, layout);
  return own && "fill" in own ? { background: { color: own.fill.color } } : {};
}

async function readDrawings(parts: Parts, relations: Relations): Promise<Map<string, Xml>> {
  const found = new Map<string, Xml>();
  const list = [...relations.values()];
  const data = list.filter(({ type }) => type === "diagramData");
  const drawings = list.filter(({ type }) => type === "diagramDrawing");
  for (const [index, { target }] of drawings.entries()) {
    const drawing = await parts.xml(target);
    // They come in the same order: data1 belongs to drawing1.
    if (drawing) found.set(data[index]?.target ?? target, drawing);
  }
  return found;
}

async function readNotes(parts: Parts, relations: Relations): Promise<string> {
  const path = relationOf(relations, "notesSlide")?.target;
  const root = path ? await parts.xml(path).catch(() => null) : null;
  if (!root) return "";
  const lines = placeholdersOf(root)
    .filter(({ type }) => type === "body")
    .flatMap(({ node }) => all(child(node, "txBody"), "p"))
    .map((paragraph) =>
      paragraph.children
        .map((run) => (run.name === "br" ? "\n" : textOfXml(child(run, "t"))))
        .join(""),
    );
  return lines.join("\n").trim().slice(0, 50_000);
}

const transitions: Record<string, TransitionKind> = {
  fade: "fade",
  dissolve: "fade",
  cut: "none",
  push: "push",
  pan: "push",
  wipe: "wipe",
  cover: "cover",
  pull: "cover",
  zoom: "zoom",
  newsflash: "zoom",
  prism: "push",
};
const speeds: Record<string, number> = { slow: 1, med: 0.7, fast: 0.4 };

function readTransition(root: Xml): Transition | null {
  const choices = child(root, "AlternateContent");
  const fallback = find(choices, "Fallback", "transition");
  const found = child(root, "transition") ?? find(choices, "Choice", "transition") ?? fallback;
  if (!found) return null;
  const known = [found, fallback].flatMap((one) => one?.children ?? []);
  const name = known.map((one) => one.name).find((one) => transitions[one]);
  // It only runs by itself, without anything to see.
  if (!name && known.length === 0) return null;
  const kind = name ? transitions[name]! : "fade";
  const time =
    numberOf(found.attributes["p14:dur"]) / 1000 || speeds[found.attributes["spd"] ?? "fast"];
  return kind === "none" ? null : { kind, time: Math.min(Math.max(time ?? 0.4, 0.1), 10) };
}

/** Objects that come one after the other. Those that leave or move stay where they are. */
function readBuilds(timing: Xml | undefined, ids: Map<string, string[]>, objects: SlideObject[]) {
  const builds: Build[] = [];
  let isMore = false;
  const add = (node: Xml) => {
    const { presetClass, presetID, nodeType } = node.attributes;
    if (presetClass && presetClass !== "entr") isMore = true;
    if (presetClass === "entr") {
      const target = findDeep(node, "spTgt");
      const isPoint = findDeep(target, "pRg") !== undefined;
      const effect = presetID === "1" ? ("appear" as const) : ("fade" as const);
      const found = ids.get(target?.attributes["spid"] ?? "") ?? [];
      for (const [index, object] of found.entries()) {
        const known = builds.find((one) => one.object === object);
        if (known || !objects.some(({ id }) => id === object)) continue;
        const isTogether = index > 0 || (builds.length > 0 && nodeType !== "clickEffect");
        builds.push({
          object,
          effect,
          ...(isTogether && { together: true }),
          ...(isPoint && { byPoint: true }),
        });
      }
      return;
    }
    for (const one of node.children) add(one);
  };
  if (timing) add(timing);
  return { builds, isMore };
}

/** Each place of our layouts where this file wants it, so that new slides fit with the others. */
function slotsFor(reader: Reader, layout: Layout): Record<string, SlotChange> {
  const drawing = {
    ...plainDrawing(reader, layout, layout.relations),
    free: Object.keys(slotsOf(layout.ours)),
  };
  const changes: Record<string, SlotChange> = {};
  for (const place of placeholdersOf(layout.root)) {
    const [object] = readShape(place.node, { ...drawing, isOnLayout: false });
    if (object?.kind !== "box" || !object.slot) continue;
    const { frame, size, anchor, words } = object;
    const [{ align, runs } = { runs: [] }] = words;
    changes[object.slot] = {
      ...(frame && { frame }),
      ...(size && { size }),
      ...(align && { align }),
      ...(anchor && anchor !== "look" && { anchor }),
      ...(runs[0]?.color && { color: runs[0].color }),
    };
  }
  return changes;
}

function makeDesign(
  master: Master,
  size: Size,
  decor: Map<string, SlideObject[]>,
  layouts: { layout: Layout; key: string }[],
  reader: Reader,
): Design {
  const { theme, root } = master;
  const colors = paletteOfFile(theme);
  const paper = backgroundPaint(root, { master } as Layout);
  const color = paper && "fill" in paper ? paper.fill.color : "back";
  const background = color.startsWith("#") ? color : (colors[color as "back"] ?? colors.back);
  const title = child(child(find(root, "txStyles", "titleStyle"), "lvl1pPr"), "defRPr");
  const heading = readColor(child(title, "solidFill"), theme);
  const slots = layouts
    .filter(({ layout }) => layout.master.path === master.path)
    .map(({ layout, key }) => [key, slotsFor(reader, layout)]);
  return {
    id: "file",
    name: (root.attributes["name"] ?? "").slice(0, 300),
    size,
    look: {
      ...plainLook,
      background,
      color: colors.text,
      font: theme.fonts.body,
      bold: false,
      align: "left",
      place: "top",
    },
    colors,
    fonts: theme.fonts,
    heading: {
      bold: ["1", "true"].includes(title?.attributes["b"] ?? ""),
      ...(heading && { color: heading.color }),
    },
    decor: Object.fromEntries(decor),
    slots: Object.fromEntries(slots) as NonNullable<Design["slots"]>,
  };
}

/** Puts in the pictures once they are kept. Those that could not be shown are taken out. */
export function withMedia<Part extends Pick<ReadFile, "slides" | "design">>(
  read: Part,
  known: Map<string, string>,
): Part {
  const replace = (objects: SlideObject[]) =>
    objects.flatMap((object): SlideObject[] => {
      if (object.kind !== "picture" || !object.picture) return [object];
      const picture = known.get(object.picture);
      return picture ? [{ ...object, picture }] : [];
    });
  const { slides, design } = read;
  return {
    ...read,
    slides: slides.map((slide) => ({ ...slide, objects: replace(slide.objects) })),
    design: {
      ...design,
      decor: Object.fromEntries(
        Object.entries(design.decor ?? {}).map(([key, objects]) => [key, replace(objects)]),
      ),
    },
  };
}
