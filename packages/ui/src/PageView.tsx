import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { isDecor, outlinePath } from "@bth/core";
import type {
  DrawnBox,
  DrawnCell,
  DrawnFill,
  DrawnLine,
  DrawnObject,
  DrawnPicture,
  DrawnRun,
  DrawnTable,
  DrawnText,
  Look,
  Page,
  Stroke,
} from "@bth/core";
import { Backdrop } from "./Backdrop";
import { fontFamily } from "./fontFamily";
import { fitWords } from "./fitWords";
import { pictureUrl } from "./pictureUrl";
import "./page.css";

/** Someone types into the words of one object. */
export interface TextEditing {
  object: string;
  /** Which cell of a table: row and column. */
  cell?: [number, number];
  attach: (element: HTMLElement | null) => void;
  label: string;
  /** Rises when the browser changed the words itself, so that they are drawn from the start. */
  version: number;
}

interface PageViewProps {
  page: Page;
  /** Steps up to this one are there. Without it, all of them. */
  step?: number | undefined;
  still?: boolean;
  editing?: TextEditing | undefined;
  onMissing?: (() => void) | undefined;
}

/**
 * A slide of a church. The editor, the small pictures of slides and the output all use this. It is
 * laid out at one size and then scaled as a whole, so lines break at the same place everywhere.
 */
export function PageView({ page, step = Infinity, still = false, ...rest }: PageViewProps) {
  const { width, height, objects } = page;
  const sheet = useRef<HTMLDivElement>(null);
  const view = (object: DrawnObject) => (
    <ObjectView key={object.id} {...{ object, step, still }} {...rest} />
  );
  // Container units would do this without a script, but Chromium sometimes takes them for 0 when
  // something else on the page changes. Then the words are gone.
  useLayoutEffect(() => {
    const element = sheet.current!;
    const room = element.parentElement!;
    const fit = () => {
      const style = getComputedStyle(room);
      const scale = Math.min(parseFloat(style.width) / width, parseFloat(style.height) / height);
      element.style.transform = `translate(-50%, -50%) scale(${scale})`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(room);
    return () => observer.disconnect();
  }, [width, height]);
  return (
    <div
      ref={sheet}
      className="drawn-page"
      data-testid="page"
      data-still={still}
      style={{ "--width": `${width}px`, "--height": `${height}px` } as CSSProperties}
    >
      <div className="page-decor">{objects.filter(isDecor).map(view)}</div>
      {objects.filter((object) => !isDecor(object)).map(view)}
    </div>
  );
}

/** A page with what lies behind it, at the size of its place. */
export function PageScreen({ look, ...rest }: PageViewProps & { look: Look }) {
  return (
    <div className="screen">
      <Backdrop look={look} still={rest.still ?? false} onMissing={rest.onMissing} />
      <PageView {...rest} />
    </div>
  );
}

interface ObjectViewProps extends Omit<PageViewProps, "page" | "step"> {
  object: DrawnObject;
  step: number;
}

function ObjectView({ object, step, editing, ...rest }: ObjectViewProps) {
  const { id, frame, rotation, effect } = object;
  const { x, y, width, height } = frame;
  const isEditing = editing?.object === id;
  return (
    <div
      className="page-object"
      data-object={id}
      data-kind={object.kind}
      data-waits={(object.step ?? 0) > step}
      data-effect={effect}
      style={{
        left: x,
        top: y,
        width,
        height,
        ...(rotation !== 0 && { transform: `rotate(${rotation}deg)` }),
      }}
    >
      {object.kind === "box" && (
        <BoxView object={object} step={step} editing={isEditing ? editing : undefined} />
      )}
      {object.kind === "picture" && <PictureView object={object} {...rest} />}
      {object.kind === "line" && <LineView object={object} />}
      {object.kind === "table" && (
        <TableView object={object} editing={isEditing ? editing : undefined} />
      )}
    </div>
  );
}

const flips = { x: "scaleX(-1)", y: "scaleY(-1)", both: "scale(-1)" };

function BoxView({
  object,
  step,
  editing,
}: {
  object: DrawnBox;
  step: number;
  editing: TextEditing | undefined;
}) {
  const { frame, fill, stroke, shadow, flip, text } = object;
  return (
    <>
      {(fill ?? stroke) && (
        <Outline
          path={outlinePath(object, frame)}
          {...{ fill, stroke, ...frame }}
          className={shadow ? "page-shadow" : undefined}
          style={flip && { transform: flips[flip] }}
        />
      )}
      {text && <Words text={text} step={step} room={frame} editing={editing} />}
    </>
  );
}

interface OutlineProps {
  path: string;
  width: number;
  height: number;
  fill?: DrawnFill | undefined;
  stroke?: Stroke | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}

const dashes = { dash: [4, 3], dot: [1, 1.6] };
const dashOf = ({ dash, width }: Stroke) =>
  dash && dashes[dash].map((part) => part * Math.max(width, 1)).join(" ");

function Outline({ path, width, height, fill, stroke, className, style }: OutlineProps) {
  const gradient = useId();
  const angle = ((fill?.angle ?? 0) * Math.PI) / 180;
  const [dx, dy] = [Math.cos(angle) / 2, Math.sin(angle) / 2];
  return (
    <svg
      className={`page-outline ${className ?? ""}`}
      style={style}
      viewBox={`0 0 ${Math.max(width, 0.01)} ${Math.max(height, 0.01)}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {fill?.to && (
        <linearGradient id={gradient} x1={0.5 - dx} y1={0.5 - dy} x2={0.5 + dx} y2={0.5 + dy}>
          <stop stopColor={fill.color} />
          <stop offset="1" stopColor={fill.to} />
        </linearGradient>
      )}
      <path
        d={path}
        fill={fill ? (fill.to ? `url(#${gradient})` : fill.color) : "none"}
        fillOpacity={(fill?.opacity ?? 100) / 100}
        stroke={stroke?.color ?? "none"}
        strokeWidth={stroke?.width}
        strokeDasharray={stroke && dashOf(stroke)}
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface PictureViewProps {
  object: DrawnPicture;
  still?: boolean;
  onMissing?: (() => void) | undefined;
}

function PictureView({ object, still, onMissing }: PictureViewProps) {
  const { picture, about, frame, fit, focus, crop, shape, path, stroke, shadow, prompt } = object;
  const [lost, setLost] = useState<string | null>(null);
  const isCut = shape !== undefined || path !== undefined;
  const outline = outlinePath({ ...object, shape: shape ?? "rectangle" }, frame);
  const { left = 0, top = 0, right = 0, bottom = 0 } = crop ?? {};
  const [across, down] = [
    1 / Math.max(1 - left - right, 0.01),
    1 / Math.max(1 - top - bottom, 0.01),
  ];
  const style: CSSProperties = {
    objectFit: fit === "stretch" ? "fill" : fit,
    ...(focus && { objectPosition: `${focus.x}% ${focus.y}%` }),
    ...(crop && {
      width: `${across * 100}%`,
      height: `${down * 100}%`,
      left: `${-left * across * 100}%`,
      top: `${-top * down * 100}%`,
    }),
  };
  const shown = picture !== undefined &&
    lost !== picture && {
      className: "page-picture",
      src: pictureUrl(picture),
      style,
      onError: () => {
        setLost(picture);
        onMissing?.();
      },
    };
  return (
    <>
      <div
        className={shadow ? "page-shadow page-fill" : "page-fill"}
        style={{ opacity: (object.opacity ?? 100) / 100 }}
      >
        <div
          className="page-fill page-cut"
          style={isCut ? { clipPath: `path("${outline}")` } : undefined}
        >
          {shown &&
            (/\.(mp4|webm)$/.test(picture) ? (
              <video autoPlay={!still} loop muted playsInline preload="auto" {...shown} />
            ) : (
              <img alt={about ?? ""} draggable={false} {...shown} />
            ))}
        </div>
      </div>
      {stroke && <Outline path={outline} stroke={stroke} {...frame} />}
      {prompt && (
        <div className="page-waiting">
          <Words text={prompt} room={frame} step={0} editing={undefined} />
        </div>
      )}
    </>
  );
}

function LineView({ object }: { object: DrawnLine }) {
  const { frame, rising, stroke, start, end } = object;
  const { width, height } = frame;
  const from = { x: 0, y: rising ? height : 0 };
  const to = { x: width, y: rising ? 0 : height };
  const head = Math.max(stroke.width * 3.5, 7);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const length = Math.hypot(width, height);
  /** So that the line does not look out at the tip of its arrow. */
  const shorter = (place: typeof from, kind: typeof start, side: 1 | -1) => {
    const by = kind === "arrow" ? Math.min(head * 0.8, length / 2) * side : 0;
    return { x: place.x + Math.cos(angle) * by, y: place.y + Math.sin(angle) * by };
  };
  const [a, b] = [shorter(from, start, 1), shorter(to, end, -1)];
  const tip = (place: typeof from, kind: typeof start, turned: number): ReactNode => {
    if (kind === "dot") {
      return <circle cx={place.x} cy={place.y} r={head * 0.45} fill={stroke.color} />;
    }
    if (kind !== "arrow") return null;
    const degrees = ((angle + turned) * 180) / Math.PI;
    return (
      <path
        d={`M0 0L${-head} ${-head * 0.45}L${-head} ${head * 0.45}Z`}
        transform={`translate(${place.x} ${place.y}) rotate(${degrees})`}
        fill={stroke.color}
      />
    );
  };
  return (
    <svg className="page-outline" width={width} height={height} aria-hidden="true">
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke={stroke.color}
        strokeWidth={stroke.width}
        strokeDasharray={dashOf(stroke)}
      />
      {tip(from, start, Math.PI)}
      {tip(to, end, 0)}
    </svg>
  );
}

function TableView({ object, editing }: { object: DrawnTable; editing: TextEditing | undefined }) {
  const { columns, heights, rows, line } = object;
  const tracks = (parts: number[]) =>
    parts.map((part) => `minmax(min-content, ${part}fr)`).join(" ");
  return (
    <div
      className="page-table"
      style={
        {
          "--line": line,
          gridTemplateColumns: columns.map((part) => `minmax(0, ${part}fr)`).join(" "),
          gridTemplateRows: tracks(heights?.length === rows.length ? heights : rows.map(() => 1)),
        } as CSSProperties
      }
    >
      {rows.flatMap((cells, row) =>
        cells.map((cell, column) => {
          if (!cell) return null;
          const [editedRow, editedColumn] = editing?.cell ?? [];
          const isEdited = editedRow === row && editedColumn === column;
          return (
            <CellView
              key={`${row} ${column}`}
              {...{ cell, row, column }}
              editing={isEdited ? editing : undefined}
            />
          );
        }),
      )}
    </div>
  );
}

interface CellViewProps {
  cell: DrawnCell;
  row: number;
  column: number;
  editing: TextEditing | undefined;
}

function CellView({ cell, row, column, editing }: CellViewProps) {
  const { text, fill, across = 1, down = 1 } = cell;
  return (
    <div
      className="page-cell"
      data-cell={`${row} ${column}`}
      style={{
        gridColumn: `${column + 1} / span ${across}`,
        gridRow: `${row + 1} / span ${down}`,
        ...(fill && {
          background: `color-mix(in srgb, ${fill.color} ${fill.opacity ?? 100}%, transparent)`,
        }),
      }}
    >
      <Words text={text} step={0} editing={editing} />
    </div>
  );
}

interface WordsProps {
  text: DrawnText;
  step: number;
  /** The frame, when the words have to fit into it. */
  room?: { width: number; height: number };
  editing: TextEditing | undefined;
}

function Words({ text, step, room, editing }: WordsProps) {
  const { paragraphs, anchor, inset, fit, after = 1 } = text;
  const ref = useRef<HTMLDivElement | null>(null);
  const isFitted = fit !== "none" && room !== undefined;
  // Everything that changes how much room the words need. Colours do not.
  const measured =
    isFitted &&
    JSON.stringify([
      paragraphs.map(({ runs, marker, level, spacing, before }) => [
        runs.map(({ color: _color, ...run }) => run),
        marker,
        level,
        spacing,
        before,
      ]),
      inset,
      fit,
      room.width,
      room.height,
    ]);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !measured) return undefined;
    const show = () => {
      const fitted = fitWords(element, measured, fit === "neat");
      if (!fitted) return false;
      element.style.setProperty("--fit", `${fitted.size * after}`);
      element.dataset["whole"] = `${fitted.keepLines}`;
      return true;
    };
    if (show()) return undefined;
    // Waits until the window that it is in opens.
    const observer = new ResizeObserver(() => {
      if (show()) observer.disconnect();
    });
    observer.observe(element.parentElement!);
    return () => observer.disconnect();
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- another version is another element
  }, [measured, fit, after, editing?.version]);

  const attach = editing?.attach;
  const hold = useCallback(
    (element: HTMLDivElement | null) => {
      ref.current = element;
      attach?.(element);
    },
    [attach],
  );
  const { shadow, shadowColor, outline } = text;
  return (
    <div
      className="page-words"
      data-anchor={anchor}
      data-prompt={text.isPrompt}
      data-shadow={shadow}
      data-outline={outline !== undefined}
      style={
        {
          padding: `${inset[1]}px ${inset[2]}px ${inset[3]}px ${inset[0]}px`,
          "--veil": shadowColor ?? outline,
        } as CSSProperties
      }
    >
      <div
        key={editing?.version}
        ref={hold}
        className="page-lines"
        data-testid="words"
        data-fit={fit}
        {...(editing && {
          contentEditable: true,
          suppressContentEditableWarning: true,
          role: "textbox",
          "aria-multiline": true,
          "aria-label": editing.label,
          tabIndex: 0,
          spellCheck: false,
        })}
      >
        {paragraphs.map(({ runs, align, marker, level, spacing, before, step: own }, index) => {
          const sizes = runs.map(({ size }) => size);
          return (
            <div
              key={index}
              className="page-line"
              data-marker={marker}
              data-empty={runs.length === 1 && runs[0]!.text === "" ? "" : undefined}
              data-side={align === "left" || align === "justify"}
              data-waits={(own ?? 0) > step}
              style={
                {
                  textAlign: align,
                  lineHeight: 1.2 * spacing,
                  "--least": `${Math.min(...sizes)}px`,
                  "--first": `${runs[0]!.size}px`,
                  "--level": level,
                  "--hang": marker !== undefined && marker.length > 1 ? 1.35 : 0.85,
                  ...(index > 0 && before > 0 && { "--before": `${before}px` }),
                  ...(marker && { "--marker": runs[0]!.color, fontWeight: runs[0]!.weight }),
                } as CSSProperties
              }
            >
              {runs.map((run, at) => (
                <span key={at} style={runStyle(run)}>
                  {visible(run.text, at === runs.length - 1, runs.length === 1)}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** An empty line has no height, so it gets a letter without width. */
function visible(text: string, isLast: boolean, isOnly: boolean): string {
  const needsRoom = isLast && (text.endsWith("\n") || (isOnly && text === ""));
  return needsRoom ? `${text}\u200B` : text;
}

function runStyle(run: DrawnRun): CSSProperties {
  const { font, size, color, weight, italic, underline, strike, capitals, raised } = run;
  const lines = [underline && "underline", strike && "line-through"].filter(Boolean).join(" ");
  return {
    fontFamily: fontFamily(font),
    fontSize: `calc(var(--fit, 1) * ${raised ? size * 0.65 : size}px)`,
    color,
    fontWeight: weight,
    ...(italic && { fontStyle: "italic" }),
    ...(lines !== "" && { textDecorationLine: lines }),
    ...(capitals && { textTransform: "uppercase" }),
    ...(raised && { verticalAlign: raised === "up" ? "0.45em" : "-0.2em", lineHeight: 0 }),
  };
}
