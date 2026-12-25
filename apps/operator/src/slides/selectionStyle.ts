import { selectedParagraphs, selectedRuns } from "@bth/core";
import type { DrawnParagraph, DrawnRun, Paragraph } from "@bth/core";
import type { Editor } from "./useEditor";

/** What the buttons for words show. Null where the selection has more than one answer. */
export interface SelectionStyle {
  hasWords: boolean;
  font: string | null;
  size: number | null;
  color: string | null;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  align: DrawnParagraph["align"] | null;
  list: "none" | "bullet" | "number" | null;
  spacing: number | null;
}

export function common<Value>(values: Value[]): Value | null {
  const [first] = values;
  return first !== undefined && values.every((one) => one === first) ? first : null;
}

const listOf = ({ marker }: DrawnParagraph) =>
  marker === undefined ? "none" : marker.length > 1 ? "number" : "bullet";

/** Reads the words as they are drawn, because most of their style comes from the design. */
export function selectionStyle({ state, page, drawnWords, pending }: Editor): SelectionStyle {
  const { typing, objects } = state;
  let paragraphs: DrawnParagraph[] = [];
  let runs: DrawnRun[] = [];
  if (typing && drawnWords) {
    // The drawn words have the same lines and letters as the data, with more style.
    const drawn = drawnWords.paragraphs as unknown as Paragraph[];
    runs = selectedRuns(drawn, typing.selection) as unknown as DrawnRun[];
    paragraphs = selectedParagraphs(drawn, typing.selection) as unknown as DrawnParagraph[];
  } else {
    paragraphs = (page?.objects ?? [])
      .filter(({ id }) => objects.length === 0 || objects.includes(id))
      .flatMap((object) => {
        if (object.kind === "box") return object.text ? [object.text] : [];
        return object.kind === "table"
          ? object.rows.flat().flatMap((cell) => (cell ? [cell.text] : []))
          : [];
      })
      .flatMap((text) => text.paragraphs);
    runs = paragraphs.flatMap((one) => one.runs);
  }
  const every = (test: (run: DrawnRun) => boolean) => runs.length > 0 && runs.every(test);
  return {
    hasWords: runs.length > 0,
    font: pending.font ?? common(runs.map(({ font }) => font)),
    size: pending.size ?? common(runs.map(({ size }) => size)),
    color: pending.color ?? common(runs.map(({ color }) => color)),
    bold: pending.bold ?? every(({ weight }) => weight >= 600),
    italic: pending.italic ?? every(({ italic }) => italic === true),
    underline: pending.underline ?? every(({ underline }) => underline === true),
    strike: pending.strike ?? every(({ strike }) => strike === true),
    align: common(paragraphs.map(({ align }) => align)),
    list: common(paragraphs.map(listOf)),
    spacing: common(paragraphs.map(({ spacing }) => spacing)),
  };
}
