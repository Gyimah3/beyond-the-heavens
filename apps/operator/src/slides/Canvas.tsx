import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from "react";
import {
  backgroundOf,
  boundsOf,
  centerOf,
  changeObjects,
  cleanAngle,
  drawPage,
  handles,
  lineBetween,
  lineEndsOf,
  moved,
  place,
  resize,
  rotateAround,
  snapHandle,
  snapMove,
  straighten,
  stretch,
} from "@bth/core";
import type { Frame, Guide, Handle, Placed, Point, Selection, SlideObject } from "@bth/core";
import { en, PageScreen } from "@bth/ui";
import type { Drawing } from "./insert";
import { drawnObject } from "./insert";
import { placeFrom } from "./textPlaces";
import { promptFor } from "./useEditor";
import type { Editor } from "./useEditor";

/** In points on the screen, whatever the zoom. */
const REACH = 6;
/** A hand is never quite still while it clicks. */
const STILL = 3;
const TURN_STEP = 15;

interface CanvasProps {
  editor: Editor;
  /** Pixels for each point, or null to show the whole slide. */
  zoom: number | null;
  onZoom: (zoom: number) => void;
  onScale: (scale: number) => void;
  /** What the next drag draws. */
  drawing: Drawing | null;
  onDrawn: () => void;
  onAskPicture: (object: string) => void;
  onMenu: (at: Point) => void;
  /** Numbers on objects that come with a step, while someone works on steps. */
  showSteps: boolean;
  area: RefObject<HTMLDivElement | null>;
  onMissing: () => void;
}

type Drag =
  | { kind: "move"; copies: boolean }
  | { kind: "resize"; handle: Handle }
  | { kind: "rotate"; middle: Point }
  | { kind: "end"; which: 0 | 1 }
  | { kind: "mark" }
  | { kind: "draw"; drawing: Drawing };

interface Moving {
  drag: Drag;
  from: Point;
  to: Point;
  started: boolean;
  places: Map<string, Placed>;
  /** Where things are while the mouse is down. They are kept when it goes up. */
  preview: Map<string, Placed>;
  /** Changes of a line that turned around. */
  lines: Map<string, SlideObject>;
  guides: Guide[];
}

export function Canvas(props: CanvasProps) {
  const { editor, zoom, onScale, drawing, area } = props;
  const { state, slide, size, design, places, page } = editor;
  const { typing } = state;
  const sheet = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [moving, setMoving] = useState<Moving | null>(null);
  const scale =
    zoom ??
    Math.max(Math.min((room.width - 48) / size.width, (room.height - 40) / size.height), 0.1);

  useLayoutEffect(() => {
    const element = area.current!;
    const measure = () => setRoom({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [area]);
  useEffect(() => onScale(scale), [scale, onScale]);

  const { onZoom } = props;
  useEffect(() => {
    const element = area.current!;
    // Not a React handler, because those cannot stop the page itself from zooming.
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      onZoom(Math.min(Math.max(scale * Math.exp(-event.deltaY / 300), 0.1), 4));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [area, scale, onZoom]);

  const toSlide = useCallback(
    (event: { clientX: number; clientY: number }): Point => {
      const box = sheet.current!.getBoundingClientRect();
      return { x: (event.clientX - box.left) / scale, y: (event.clientY - box.top) / scale };
    },
    [scale],
  );

  const chosenIds = state.objects;
  const chosenPlaces = chosenIds.flatMap((id): [string, Placed][] => {
    const found = moving?.preview.get(id) ?? places.get(id);
    return found ? [[id, found]] : [];
  });
  const single = chosenPlaces.length === 1 ? chosenPlaces[0]! : null;
  const singleObject = slide?.objects.find(({ id }) => id === single?.[0]);

  const others = (without: Iterable<string>): Frame[] => {
    const left = new Set(without);
    return [...places].flatMap(([id, one]) => (left.has(id) ? [] : [boundsOf([one])]));
  };

  const update = (now: Moving, to: Point, event: ReactPointerEvent): Moving => {
    const by = { x: to.x - now.from.x, y: to.y - now.from.y };
    const started = now.started || Math.hypot(by.x, by.y) * scale > STILL;
    if (!started) return { ...now, to };
    const next = { ...now, to, started, guides: [] as Guide[] };
    const { drag } = now;
    const reach = event.altKey ? 0 : REACH / scale;
    const all = [...now.places];
    const bounds = all.length > 0 ? boundsOf(all.map(([, one]) => one)) : null;
    if (drag.kind === "move" && bounds) {
      if (event.shiftKey) by[Math.abs(by.x) > Math.abs(by.y) ? "y" : "x"] = 0;
      const target = { ...bounds, x: bounds.x + by.x, y: bounds.y + by.y };
      const around = others(drag.copies ? [] : now.places.keys());
      const snapped = snapMove(target, around, size, drag.copies || reach === 0 ? 0 : reach);
      // Held to one direction, it must not jump in the other.
      if (event.shiftKey && by.x === 0) snapped.by.x = 0;
      if (event.shiftKey && by.y === 0) snapped.by.y = 0;
      const shift = { x: by.x + snapped.by.x, y: by.y + snapped.by.y };
      next.preview = new Map(all.map(([id, one]) => [id, moved(one, shift)]));
      next.guides = reach === 0 ? [] : snapped.guides;
    }
    if (drag.kind === "resize" && bounds) {
      const one = all.length === 1 ? all[0]![1] : { frame: bounds, rotation: 0 };
      const isPicture = singleObject?.kind === "picture" && drag.handle.length === 2;
      const options = {
        keep: event.shiftKey || (isPicture && !event.shiftKey) || all.length > 1,
        center: event.ctrlKey || event.metaKey,
      };
      let made = resize(one, drag.handle, by, options);
      if (one.rotation === 0 && reach > 0) {
        const snapped = snapHandle(made, drag.handle, others(now.places.keys()), size, reach);
        const closer = { x: by.x + snapped.by.x, y: by.y + snapped.by.y };
        made = resize(one, drag.handle, closer, options);
        if (!options.keep) next.guides = snapped.guides;
      }
      next.preview = new Map(
        all.map(([id, placed]) => [
          id,
          { ...placed, frame: all.length === 1 ? made : stretch(placed.frame, bounds, made) },
        ]),
      );
    }
    if (drag.kind === "rotate") {
      const angle = (point: Point) =>
        (Math.atan2(point.y - drag.middle.y, point.x - drag.middle.x) * 180) / Math.PI;
      const start = all.length === 1 ? all[0]![1].rotation : 0;
      let turned = cleanAngle(start + angle(to) - angle(now.from));
      const near = Math.round(turned / 45) * 45;
      if (event.shiftKey) turned = Math.round(turned / TURN_STEP) * TURN_STEP;
      else if (Math.abs(turned - near) < 2) turned = near;
      next.preview = new Map(
        all.map(([id, one]) => [id, rotateAround(one, turned - start, drag.middle)]),
      );
    }
    if (drag.kind === "end" && singleObject?.kind === "line") {
      const [id, one] = all[0]!;
      const ends = lineEndsOf(one, singleObject.rising === true);
      const fixed = ends[drag.which === 0 ? 1 : 0];
      const pulled = event.shiftKey ? straighten(fixed, to) : to;
      const line = lineBetween(
        ...((drag.which === 0 ? [pulled, fixed] : [fixed, pulled]) as [Point, Point]),
      );
      const { rising: _old, start, end, ...rest } = singleObject;
      const [first, last] = line.turned ? [end, start] : [start, end];
      next.preview = new Map([[id, { frame: line.frame, rotation: 0 }]]);
      next.lines = new Map([
        [
          id,
          {
            ...rest,
            ...(line.rising && { rising: true }),
            ...(first && { start: first }),
            ...(last && { end: last }),
          },
        ],
      ]);
    }
    return next;
  };

  const begin = (event: ReactPointerEvent, drag: Drag, ids: string[] = chosenIds) => {
    const from = toSlide(event);
    area.current!.setPointerCapture(event.pointerId);
    const started = new Map(ids.flatMap((id) => (places.get(id) ? [[id, places.get(id)!]] : [])));
    setMoving({
      drag,
      from,
      to: from,
      started: false,
      places: started,
      preview: new Map(),
      lines: new Map(),
      guides: [],
    });
  };

  /** What was clicked, and if that means to type. Decided when the mouse goes up. */
  const click = useRef<{
    id: string;
    cell?: [number, number];
    writes: boolean;
    adds: boolean;
    single?: boolean;
    waits?: boolean;
  } | null>(null);

  const down = (event: ReactPointerEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (typing && target.closest("[contenteditable]")) return;
    // Clicks on the bars that scroll are not for the slide.
    if (target === area.current) {
      const { clientWidth, clientHeight } = area.current;
      const box = area.current.getBoundingClientRect();
      if (event.clientX - box.left > clientWidth || event.clientY - box.top > clientHeight) return;
    }
    if (event.button === 2) {
      const id = target.closest<HTMLElement>("[data-object]")?.dataset["object"];
      if (id && places.has(id) && !chosenIds.includes(id)) editor.select(editor.withGroups([id]));
      return;
    }
    if (event.button !== 0) return;
    event.preventDefault();
    area.current!.focus({ preventScroll: true });
    click.current = null;
    if (drawing) return begin(event, { kind: "draw", drawing }, []);
    const mark = target.closest<HTMLElement>("[data-mark]")?.dataset["mark"];
    if (mark) {
      if (mark === "move") {
        return begin(event, { kind: "move", copies: event.ctrlKey || event.altKey });
      }
      if (mark === "rotate") {
        const middle = centerOf(boundsOf(chosenPlaces.map(([, one]) => one)));
        return begin(event, { kind: "rotate", middle });
      }
      if (mark === "start" || mark === "end") {
        return begin(event, { kind: "end", which: mark === "start" ? 0 : 1 });
      }
      return begin(event, { kind: "resize", handle: mark as Handle });
    }
    const hit = target.closest<HTMLElement>("[data-object]");
    const id = hit?.dataset["object"];
    const object = slide?.objects.find((one) => one.id === id);
    if (!hit || !id || !object) {
      if (!event.shiftKey) editor.select([]);
      else editor.stopTyping();
      return begin(event, { kind: "mark" }, []);
    }
    const adds = event.shiftKey || ((event.ctrlKey || event.metaKey) && chosenIds.length > 0);
    const wasChosen = chosenIds.includes(id);
    const cell = target
      .closest<HTMLElement>("[data-cell]")
      ?.dataset["cell"]?.split(" ")
      .map(Number);
    const onWords = target.closest(".page-words") !== null;
    const isFree = object.kind === "box" && !object.fill && !object.stroke;
    const isAlone = wasChosen && chosenIds.length === 1;
    click.current = {
      id,
      ...(cell && { cell: cell as [number, number] }),
      writes: onWords && !adds && (cell !== undefined || isFree || isAlone),
      adds: adds && wasChosen,
      // The second click on a group chooses the part of it that is under the mouse.
      single: wasChosen && object.group !== undefined && chosenIds.length > 1 && !adds,
      waits: object.kind === "picture" && !object.picture,
    };
    const whole = editor.withGroups([id]);
    const ids = wasChosen
      ? chosenIds
      : adds
        ? [...chosenIds, ...whole.filter((one) => !chosenIds.includes(one))]
        : whole;
    if (!wasChosen || typing) editor.select(ids);
    begin(event, { kind: "move", copies: event.altKey || (event.ctrlKey && !adds) }, ids);
  };

  const move = (event: ReactPointerEvent) => {
    if (moving) setMoving(update(moving, toSlide(event), event));
  };

  const up = (event: ReactPointerEvent) => {
    if (!moving) return;
    const last = update(moving, toSlide(event), event);
    setMoving(null);
    const { drag, started } = last;
    if (drag.kind === "draw") {
      const object = drawnObject(drag.drawing, last.from, started ? last.to : null, {
        keep: event.shiftKey,
        id: editor.nextId(),
      });
      const [id] = editor.add([object]);
      if (drag.drawing.kind === "text" && id) editor.type(id);
      return props.onDrawn();
    }
    if (drag.kind === "mark") {
      if (!started) return undefined;
      const caught = frameBetween(last.from, last.to);
      const inside = [...places].flatMap(([id, one]) =>
        isInside(boundsOf([one]), caught) ? [id] : [],
      );
      const kept = event.shiftKey ? chosenIds : [];
      return editor.select([...new Set([...kept, ...editor.withGroups(inside)])]);
    }
    if (!started) return clicked(event);
    if (drag.kind === "move" && drag.copies) {
      const [first] = last.places.keys();
      const from = last.places.get(first!)!.frame;
      const to = last.preview.get(first!)!.frame;
      return void editor.add(editor.released(), { x: to.x - from.x, y: to.y - from.y });
    }
    if (last.lines.size > 0) {
      return editor.onSlide((one) =>
        changeObjects(one, last.lines.keys(), ({ id }) =>
          place(last.lines.get(id)!, last.preview.get(id)!),
        ),
      );
    }
    return editor.putPlaces(last.preview);
  };

  const clicked = (event: { clientX: number; clientY: number }) => {
    const { current } = click;
    if (!current) return;
    const { id, cell, writes, adds, single: isPart, waits } = current;
    if (adds) {
      const whole = editor.withGroups([id]);
      return editor.select(chosenIds.filter((one) => !whole.includes(one)));
    }
    if (isPart) return editor.select([id]);
    if (waits) return props.onAskPicture(id);
    if (writes) startTyping(id, cell, event);
  };

  /** The caret goes to the letter that was clicked, and to the start of an empty place. */
  const startTyping = (
    id: string,
    cell: [number, number] | undefined,
    at: { clientX: number; clientY: number },
  ) => {
    const found = document.caretPositionFromPoint(at.clientX, at.clientY);
    const lines = found?.offsetNode.parentElement?.closest<HTMLElement>(".page-lines");
    const isPrompt = lines?.closest("[data-prompt=true]") != null;
    const object = slide?.objects.find((one) => one.id === id);
    const words =
      object?.kind === "box"
        ? object.words
        : object?.kind === "table" && cell
          ? (object.rows[cell[0]]?.[cell[1]]?.words ?? [])
          : [];
    let selection: Selection | undefined;
    if (found && lines && !isPrompt && words.length > 0) {
      const spot = placeFrom(lines, found.offsetNode, found.offset, words);
      selection = { from: spot, to: spot };
    }
    editor.type(id, cell, selection);
  };

  const doubleClick = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest("[contenteditable]")) return;
    const id =
      target.closest<HTMLElement>("[data-object]")?.dataset["object"] ??
      (target.closest("[data-mark=move]") ? chosenIds[0] : undefined);
    const object = slide?.objects.find((one) => one.id === id);
    if (object?.kind === "box") startTyping(object.id, undefined, event);
  };

  if (!slide || !page) return null;
  const preview = moving?.started && moving.preview.size > 0 ? moving : null;
  const isCopying = preview?.drag.kind === "move" && preview.drag.copies;
  const shownPage = !preview
    ? page
    : drawPage(
        changeObjects(slide, preview.preview.keys(), (object) =>
          place(preview.lines.get(object.id) ?? object, preview.preview.get(object.id)!),
        ),
        design,
        size,
        { prompt: promptFor, editing: typing?.object },
      );
  const marked = chosenPlaces.length > 0 ? boundsOf(chosenPlaces.map(([, one]) => one)) : null;
  const outline: Placed | null = single ? single[1] : marked && { frame: marked, rotation: 0 };
  const px = (points: number) => points * scale;
  const marking = moving?.started && moving.drag.kind === "mark" ? moving : null;
  const isDrawing = moving?.started && moving.drag.kind === "draw" ? moving : null;
  const band = marking ?? isDrawing;
  const line = singleObject?.kind === "line" ? singleObject : null;
  const steps = new Map(
    props.showSteps ? page.objects.flatMap(({ id, step }) => (step ? [[id, step]] : [])) : [],
  );

  return (
    // The keys are handled by the editor around it, which also knows about the other parts.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- an application is
    <div
      ref={area}
      className="canvas"
      data-testid="canvas"
      role="application"
      aria-label={en.slideEditor.canvas}
      aria-describedby="canvas-help"
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- objects are chosen with keys
      tabIndex={0}
      data-drawing={drawing !== null}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => setMoving(null)}
      onDoubleClick={doubleClick}
      onContextMenu={(event) => {
        event.preventDefault();
        props.onMenu({ x: event.clientX, y: event.clientY });
      }}
    >
      <div className="canvas-space">
        <div
          ref={sheet}
          className="canvas-sheet"
          style={
            {
              width: px(size.width),
              height: px(size.height),
              "--scale": scale,
            } as CSSProperties
          }
        >
          <PageScreen
            look={backgroundOf(slide, design)}
            page={shownPage}
            still
            editing={editor.editing}
            onMissing={props.onMissing}
          />
          <svg
            className="canvas-lines"
            viewBox={`0 0 ${size.width} ${size.height}`}
            aria-hidden="true"
          >
            {slide.objects.map((object) => {
              const placed = places.get(object.id);
              if (object.kind !== "line" || !placed) return null;
              const [a, b] = lineEndsOf(placed, object.rising === true);
              // A thin line is hard to hit, so it has a wide one that nobody sees.
              return (
                <line
                  key={object.id}
                  data-object={object.id}
                  {...{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }}
                  strokeWidth={Math.max(object.stroke.width, 12 / scale)}
                />
              );
            })}
          </svg>
          <div className="canvas-marks" aria-hidden="true">
            {[...steps].map(([id, step]) => {
              const placed = places.get(id);
              if (!placed) return null;
              const { x, y } = boundsOf([placed]);
              return (
                <b key={id} className="canvas-step" style={{ left: px(x), top: px(y) }}>
                  {step}
                </b>
              );
            })}
            {chosenPlaces.length > 1 &&
              chosenPlaces.map(([id, { frame, rotation }]) => (
                <div key={id} className="mark-one" style={markStyle(frame, rotation, scale)} />
              ))}
            {outline && !line && !isCopying && (
              <div
                className="mark"
                data-typing={typing !== null}
                style={markStyle(outline.frame, outline.rotation, scale)}
              >
                {(["top", "right", "bottom", "left"] as const).map((side) => (
                  <i key={side} data-mark="move" data-side={side} />
                ))}
                <i data-mark="rotate" />
                {handles.map((handle) => (
                  <i
                    key={handle}
                    data-mark={handle}
                    style={{ cursor: cursorOf(handle, outline.rotation) }}
                  />
                ))}
              </div>
            )}
            {line &&
              single &&
              lineEndsOf(single[1], lineRising(moving, line.id) ?? line.rising === true).map(
                ({ x, y }, index) => (
                  <i
                    key={index}
                    className="mark-end"
                    data-mark={index === 0 ? "start" : "end"}
                    style={{ left: px(x), top: px(y) }}
                  />
                ),
              )}
            {moving?.guides.map(({ axis, at }) => (
              <div
                key={`${axis}${at}`}
                className="guide"
                data-axis={axis}
                style={axis === "x" ? { left: px(at) } : { top: px(at) }}
              />
            ))}
            {band && (
              <div
                className="band"
                data-draws={band === isDrawing}
                style={markStyle(frameBetween(band.from, band.to), 0, scale)}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function lineRising(moving: Moving | null, id: string): boolean | undefined {
  const changed = moving?.lines.get(id);
  return changed?.kind === "line" ? changed.rising === true : undefined;
}

const markStyle = ({ x, y, width, height }: Frame, rotation: number, scale: number) => ({
  left: x * scale,
  top: y * scale,
  width: width * scale,
  height: height * scale,
  transform: `rotate(${rotation}deg)`,
});

const frameBetween = (a: Point, b: Point): Frame => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
});

const isInside = (inner: Frame, outer: Frame) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

const cursors = ["ns-resize", "nesw-resize", "ew-resize", "nwse-resize"];

/** A turned handle pulls in another direction, and the pointer should say so. */
function cursorOf(handle: Handle, rotation: number): string {
  const start = ["n", "ne", "e", "se", "s", "sw", "w", "nw"].indexOf(handle);
  return cursors[(start + Math.round(rotation / 45)) % 4]!;
}
