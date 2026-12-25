import type { Placed } from "./geometry";
import { roundFrame } from "./geometry";
import type { Slot } from "./layouts";
import { findSlot, slotsOf } from "./layouts";
import type {
  BoxObject,
  Design,
  Frame,
  Paragraph,
  PictureObject,
  Point,
  Presentation,
  PresentationSlide,
  Size,
  SlideLayout,
  SlideObject,
} from "./model";
import { drawPage } from "./page";
import { emptyParagraph, isEmpty } from "./words";

type NextId = () => string;

export const isBlankObject = (object: SlideObject): boolean =>
  object.slot !== undefined &&
  ((object.kind === "box" && isEmpty(object.words)) ||
    (object.kind === "picture" && !object.picture));

/** Nobody has put anything into these slides, so nobody misses them. */
export const isUnused = ({ title, slides }: Presentation): boolean =>
  title.trim() === "" &&
  slides.every(
    ({ objects, notes, background }) =>
      notes.trim() === "" &&
      !background &&
      objects.every((object) => object.prompt === undefined && isBlankObject(object)),
  );

export function placeholder(
  slot: string,
  kind: Slot["kind"],
  fit: PictureObject["fit"],
  id: string,
) {
  const object: SlideObject =
    kind === "picture"
      ? { id, kind: "picture", slot, fit }
      : { id, kind: "box", slot, shape: "rectangle", words: [emptyParagraph()] };
  return object;
}

export function newSlide(layout: SlideLayout, nextId: NextId): PresentationSlide {
  const objects = Object.entries(slotsOf(layout)).map(([slot, { kind, picture = "cover" }]) =>
    placeholder(slot, kind, picture, nextId()),
  );
  return { id: nextId(), layout, objects, notes: "" };
}

/** Writes down what the layout decided, so that an object can live without its place there. */
export function release(
  object: SlideObject,
  layout: SlideLayout,
  design: Design,
  size: Size,
): SlideObject {
  const { slot: name, prompt: _prompt, ...plain } = object;
  const slot = findSlot(layout, name, design, size);
  if (!slot) return plain as SlideObject;
  const frame = object.frame ?? slot.frame;
  if (plain.kind !== "box") return { ...plain, frame } as SlideObject;
  const single = { id: "", layout, objects: [object], notes: "" };
  const [drawn] = drawPage(single, { ...design, decor: {} }, size).objects;
  if (drawn?.kind !== "box" || !drawn.text) return { ...plain, frame } as SlideObject;
  const { paragraphs, anchor, fit } = drawn.text;
  const words = plain.words.map((paragraph, index): Paragraph => {
    const { align, runs } = paragraphs[index]!;
    const color = slot.color ?? (slot.kind === "title" ? design.heading?.color : undefined);
    return {
      ...paragraph,
      align,
      ...(slot.list && { list: paragraph.list ?? slot.list }),
      runs: paragraph.runs.map((run, at) => {
        const { size: letters, weight, font } = runs[at]!;
        return {
          ...run,
          size: letters,
          bold: weight >= 600,
          ...(font !== design.fonts.body && { font }),
          ...(color && !run.color && { color }),
        };
      }),
    };
  });
  return { ...plain, frame, anchor, fit, words } as BoxObject;
}

/** Everything that is filled finds a place in the new layout, or stays where it is. */
export function changeLayout(
  slide: PresentationSlide,
  layout: SlideLayout,
  design: Design,
  size: Size,
  nextId: NextId,
): PresentationSlide {
  const slots = slotsOf(layout);
  const open = new Set(Object.keys(slots));
  const isWords = (slot: string) => slots[slot]!.kind === "words";
  const places = new Map<string, string>();
  const filled = slide.objects.filter((one) => one.slot !== undefined && !isBlankObject(one));
  const take = (object: SlideObject, slot: string | undefined) => {
    if (slot === undefined || !open.delete(slot)) return;
    places.set(object.id, slot);
  };
  for (const object of filled) {
    const same = object.slot!;
    const isSameKind = (object.kind === "picture") === (slots[same]?.kind === "picture");
    if (object.kind !== "line" && object.kind !== "table" && isSameKind) take(object, same);
  }
  for (const object of filled) {
    if (places.has(object.id)) continue;
    const wanted = object.kind === "picture" ? "picture" : "words";
    if (object.kind === "picture" || object.kind === "box") {
      take(
        object,
        [...open].find((slot) =>
          wanted === "words" ? isWords(slot) : slots[slot]!.kind === wanted,
        ),
      );
    }
  }
  const objects = slide.objects.flatMap((object): SlideObject[] => {
    if (object.slot === undefined) return [object];
    const slot = places.get(object.id);
    if (slot !== undefined) {
      const { frame: _frame, ...rest } = object;
      const fit = slots[slot]!.picture;
      return [{ ...rest, slot, ...(rest.kind === "picture" && fit && { fit }) } as SlideObject];
    }
    return isBlankObject(object) ? [] : [release(object, slide.layout, design, size)];
  });
  const added = [...open].map((slot) => {
    const { kind, picture = "cover" } = slots[slot]!;
    return placeholder(slot, kind, picture, nextId());
  });
  // Pictures of a layout belong behind its words.
  const behind = added.filter(({ kind }) => kind === "picture");
  const others = added.filter(({ kind }) => kind !== "picture");
  return { ...slide, layout, objects: [...behind, ...objects, ...others] };
}

export function changeSlides(
  presentation: Presentation,
  ids: Iterable<string>,
  change: (slide: PresentationSlide) => PresentationSlide,
): Presentation {
  const chosen = new Set(ids);
  return {
    ...presentation,
    slides: presentation.slides.map((slide) => (chosen.has(slide.id) ? change(slide) : slide)),
  };
}

export function insertSlides(
  presentation: Presentation,
  slides: PresentationSlide[],
  after: string | null,
): Presentation {
  const at = presentation.slides.findIndex(({ id }) => id === after);
  return { ...presentation, slides: presentation.slides.toSpliced(at + 1, 0, ...slides) };
}

/** New ids for everything, so that a copy never shares anything with the original. */
export function copySlide(slide: PresentationSlide, nextId: NextId): PresentationSlide {
  const ids = new Map(slide.objects.map(({ id }) => [id, nextId()]));
  const { builds } = slide;
  return {
    ...slide,
    id: nextId(),
    objects: slide.objects.map((object) => ({ ...object, id: ids.get(object.id)! })),
    ...(builds && {
      builds: builds.flatMap((build) => {
        const object = ids.get(build.object);
        return object ? [{ ...build, object }] : [];
      }),
    }),
  };
}

/** Moves slides together, so that they come before the one that has this place now. */
export function moveSlides(
  presentation: Presentation,
  ids: Iterable<string>,
  before: number,
): Presentation {
  const chosen = new Set(ids);
  const { slides } = presentation;
  const moving = slides.filter(({ id }) => chosen.has(id));
  const start = slides.slice(0, before).filter(({ id }) => !chosen.has(id));
  const end = slides.slice(before).filter(({ id }) => !chosen.has(id));
  return { ...presentation, slides: [...start, ...moving, ...end] };
}

/** Everything that belongs to the groups of these objects, in the order of the slide. */
export function withGroups({ objects }: PresentationSlide, ids: Iterable<string>): string[] {
  const chosen = new Set(ids);
  const groups = new Set(
    objects.flatMap((one) => (chosen.has(one.id) && one.group !== undefined ? [one.group] : [])),
  );
  return objects
    .filter((one) => chosen.has(one.id) || (one.group !== undefined && groups.has(one.group)))
    .map(({ id }) => id);
}

export function changeObjects(
  slide: PresentationSlide,
  ids: Iterable<string>,
  change: (object: SlideObject) => SlideObject,
): PresentationSlide {
  const chosen = new Set(ids);
  return {
    ...slide,
    objects: slide.objects.map((object) => (chosen.has(object.id) ? change(object) : object)),
  };
}

export function place(object: SlideObject, { frame, rotation }: Placed): SlideObject {
  const { rotation: _old, ...rest } = object;
  return { ...rest, frame: roundFrame(frame), ...(rotation !== 0 && { rotation }) };
}

export const moved = ({ frame, rotation }: Placed, by: Point): Placed => ({
  frame: { ...frame, x: frame.x + by.x, y: frame.y + by.y },
  rotation,
});

function withoutBuilds(slide: PresentationSlide): PresentationSlide {
  const { builds, ...rest } = slide;
  const kept = builds?.filter(({ object }) => slide.objects.some(({ id }) => id === object));
  return kept && kept.length > 0 ? { ...rest, builds: kept } : rest;
}

/** A filled place of the layout becomes empty first. Deleting it again takes it away. */
export function removeObjects(slide: PresentationSlide, ids: Iterable<string>): PresentationSlide {
  const chosen = new Set(ids);
  const slots = slotsOf(slide.layout);
  const objects = slide.objects.flatMap((object): SlideObject[] => {
    if (!chosen.has(object.id)) return [object];
    const slot = object.slot === undefined ? undefined : slots[object.slot];
    if (!slot || isBlankObject(object)) return [];
    const { frame, prompt } = object;
    const empty = placeholder(object.slot!, slot.kind, slot.picture ?? "cover", object.id);
    return [{ ...empty, ...(frame && { frame }), ...(prompt && { prompt }) }];
  });
  return withoutBuilds({ ...slide, objects });
}

/** Adds copies in front of everything. Groups stay groups, and are new ones. */
export function addObjects(
  slide: PresentationSlide,
  objects: SlideObject[],
  nextId: NextId,
  by: Point = { x: 0, y: 0 },
): { slide: PresentationSlide; ids: string[] } {
  const groups = new Map<string, string>();
  const copies = objects.map((object) => {
    const { frame, group: name } = object;
    if (name !== undefined && !groups.has(name)) groups.set(name, nextId());
    return {
      ...object,
      id: nextId(),
      ...(frame && { frame: { ...frame, x: frame.x + by.x, y: frame.y + by.y } }),
      ...(name !== undefined && { group: groups.get(name)! }),
    };
  });
  return {
    slide: { ...slide, objects: [...slide.objects, ...copies] },
    ids: copies.map(({ id }) => id),
  };
}

export const orders = ["front", "forward", "backward", "back"] as const;
export type Order = (typeof orders)[number];

export function reorder(slide: PresentationSlide, ids: Iterable<string>, how: Order) {
  const chosen = new Set(ids);
  const { objects } = slide;
  const isChosen = ({ id }: SlideObject) => chosen.has(id);
  const others = objects.filter((object) => !isChosen(object));
  const moving = objects.filter(isChosen);
  if (moving.length === 0) return slide;
  const last = objects.findLastIndex(isChosen);
  const first = objects.findIndex(isChosen);
  const at = {
    front: others.length,
    back: 0,
    forward: objects.slice(0, last + 1).filter((object) => !isChosen(object)).length + 1,
    backward: Math.max(first - 1, 0),
  }[how];
  return { ...slide, objects: others.toSpliced(Math.min(at, others.length), 0, ...moving) };
}

/** A group is one thing, so nothing else may lie between its parts. */
export function group(slide: PresentationSlide, ids: Iterable<string>, name: string) {
  const chosen = withGroups(slide, ids);
  const grouped = changeObjects(slide, chosen, (object) => ({ ...object, group: name }));
  const last = grouped.objects.findLastIndex((object) => object.group === name);
  const others = grouped.objects.filter((object) => object.group !== name);
  const at = grouped.objects.slice(0, last).filter((object) => object.group !== name).length;
  const members = grouped.objects.filter((object) => object.group === name);
  return { ...slide, objects: others.toSpliced(at, 0, ...members) };
}

export function ungroup(slide: PresentationSlide, ids: Iterable<string>): PresentationSlide {
  return changeObjects(slide, withGroups(slide, ids), ({ group: _group, ...object }) => object);
}

/** Where every visible object is, also those whose place the layout decides. */
export function placesOf(
  slide: PresentationSlide,
  design: Design,
  size: Size,
): Map<string, Placed> {
  return new Map(
    slide.objects.flatMap((object): [string, Placed][] => {
      const frame: Frame | undefined =
        object.frame ?? findSlot(slide.layout, object.slot, design, size)?.frame;
      if (!frame || object.hidden) return [];
      return [[object.id, { frame, rotation: object.rotation ?? 0 }]];
    }),
  );
}

/** Puts everything where it was relative to the slide when its size changes. */
export function resizePresentation(presentation: Presentation, to: Size): Presentation {
  const from = presentation.size ?? { width: 960, height: 540 };
  // Pictures and round things must not become flat, so everything grows by the same.
  const scale = Math.min(to.width / from.width, to.height / from.height);
  const by = {
    x: (to.width - from.width * scale) / 2,
    y: (to.height - from.height * scale) / 2,
  };
  const slides = presentation.slides.map((slide) => ({
    ...slide,
    objects: slide.objects.map((object) => {
      const { frame } = object;
      if (!frame) return object;
      const next = {
        x: frame.x * scale + by.x,
        y: frame.y * scale + by.y,
        width: frame.width * scale,
        height: frame.height * scale,
      };
      return { ...object, frame: roundFrame(next) };
    }),
  }));
  return { ...presentation, slides, size: to };
}
