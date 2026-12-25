import { emptyParagraph, lineBetween, straighten, USUAL_SIZE } from "@bth/core";
import type { Frame, Point, Shape, SlideObject } from "@bth/core";

/** What someone chose to draw next. */
export type Drawing =
  { kind: "text" } | { kind: "shape"; shape: Shape } | { kind: "line"; arrow: boolean };

const usual = { width: 180, height: 120 };

const frameFor = (from: Point, to: Point | null, keep: boolean, size = usual): Frame => {
  // A click without a drag gets a usual size, with the middle where the click was.
  if (!to) return { x: from.x - size.width / 2, y: from.y - size.height / 2, ...size };
  let [width, height] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
  if (keep) width = height = Math.max(width, height);
  return {
    x: to.x < from.x ? from.x - width : from.x,
    y: to.y < from.y ? from.y - height : from.y,
    width: Math.max(width, 8),
    height: Math.max(height, 8),
  };
};

export function drawnObject(
  drawing: Drawing,
  from: Point,
  to: Point | null,
  { keep, id }: { keep: boolean; id: string },
): SlideObject {
  if (drawing.kind === "line") {
    const end = to ?? { x: from.x + 200, y: from.y };
    const { frame, rising, turned } = lineBetween(from, keep ? straighten(from, end) : end);
    return {
      id,
      kind: "line",
      frame,
      stroke: { color: "accent1", width: 4 },
      ...(rising && { rising: true }),
      ...(drawing.arrow && (turned ? { start: "arrow" } : { end: "arrow" })),
    };
  }
  if (drawing.kind === "text") {
    const height = USUAL_SIZE * 1.6;
    const frame = to
      ? frameFor(from, to, false)
      : { x: from.x, y: from.y - height / 2, width: 320, height };
    return {
      id,
      kind: "box",
      shape: "rectangle",
      frame: { ...frame, width: Math.max(frame.width, 60), height: Math.max(frame.height, height) },
      words: [emptyParagraph()],
    };
  }
  const isRound = ["ellipse", "star", "heart", "ring"].includes(drawing.shape);
  const size = isRound ? { width: 140, height: 140 } : usual;
  return {
    id,
    kind: "box",
    shape: drawing.shape,
    frame: frameFor(from, to, keep, size),
    fill: { color: "accent1" },
    anchor: "middle",
    fit: "shrink",
    words: [emptyParagraph({ align: "center" })],
  };
}

export function newTable(columns: number, rows: number, id: string): SlideObject {
  const cells = () => Array.from({ length: columns }, () => ({ words: [emptyParagraph()] }));
  const height = Math.min(rows * 48, 380);
  return {
    id,
    kind: "table",
    frame: { x: 60, y: 140, width: 840, height },
    columns: Array.from({ length: columns }, () => 1),
    rows: Array.from({ length: rows }, cells),
    header: true,
    bands: true,
  };
}

/** A picture in the middle of the slide, or around the place where it was dropped. */
export function newPicture(
  picture: string,
  { width, height }: { width: number; height: number },
  id: string,
  at: Point = { x: 480, y: 270 },
): SlideObject {
  const scale = Math.min(560 / width, 380 / height, 1);
  const size = { width: width * scale, height: height * scale };
  return {
    id,
    kind: "picture",
    picture,
    fit: "cover",
    frame: { x: at.x - size.width / 2, y: at.y - size.height / 2, ...size },
  };
}

/** Rows and columns come and go, and the others stay as they are. */
export type TableChange =
  "rowAbove" | "rowBelow" | "columnLeft" | "columnRight" | "deleteRow" | "deleteColumn";

export function changeTable(
  table: Extract<SlideObject, { kind: "table" }>,
  [row, column]: [number, number],
  how: TableChange,
): SlideObject {
  const blank = () => ({ words: [emptyParagraph()] });
  const { heights: _heights, ...plain } = table;
  const { columns, frame } = table;
  // Joined cells would leave holes, so they become single cells first.
  const rows = table.rows.map((cells) =>
    cells.map((cell) => {
      if (!cell) return blank();
      const { across: _across, down: _down, ...single } = cell;
      return single;
    }),
  );
  const asHigh = (count: number) =>
    frame && { frame: { ...frame, height: (frame.height * count) / rows.length } };
  switch (how) {
    case "rowAbove":
    case "rowBelow": {
      const at = how === "rowAbove" ? row : row + 1;
      return {
        ...plain,
        ...asHigh(rows.length + 1),
        rows: rows.toSpliced(at, 0, columns.map(blank)),
      };
    }
    case "deleteRow":
      if (rows.length === 1) return table;
      return { ...plain, ...asHigh(rows.length - 1), rows: rows.toSpliced(row, 1) };
    case "deleteColumn":
      if (columns.length === 1) return table;
      return {
        ...plain,
        columns: columns.toSpliced(column, 1),
        rows: rows.map((cells) => cells.toSpliced(column, 1)),
      };
    case "columnLeft":
    case "columnRight": {
      const at = how === "columnLeft" ? column : column + 1;
      return {
        ...plain,
        columns: columns.toSpliced(at, 0, columns[column] ?? 1),
        rows: rows.map((cells) => cells.toSpliced(at, 0, blank())),
      };
    }
  }
}
