import { inOrder, textOf } from "@bth/core";
import type { Paragraph, Place, Selection } from "@bth/core";

/** Between the words that are drawn and the words in the data: line n is paragraph n in both. */

export function placeFrom(
  lines: HTMLElement,
  node: Node,
  offset: number,
  words: Paragraph[],
): Place {
  if (node === lines) {
    const paragraph = Math.min(offset, words.length - 1);
    const isPastEnd = offset >= words.length;
    return { paragraph, offset: isPastEnd ? textOf(words[paragraph]!).length : 0 };
  }
  const index = [...lines.children].findIndex((line) => line.contains(node));
  const paragraph = Math.min(Math.max(index, 0), words.length - 1);
  const range = document.createRange();
  range.setStart(lines.children[paragraph]!, 0);
  range.setEnd(node, offset);
  // The letter without width that holds an empty line open is not in the data.
  const length = range.toString().length;
  return { paragraph, offset: Math.min(length, textOf(words[paragraph]!).length) };
}

export function pointOf(lines: HTMLElement, { paragraph, offset }: Place): [Node, number] {
  const line = lines.children[paragraph] ?? lines.lastElementChild ?? lines;
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  let left = offset;
  let last: Node | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent!.length;
    if (left <= length) return [node, left];
    left -= length;
    last = node;
  }
  return last ? [last, last.textContent!.length] : [line, 0];
}

export function readSelection(lines: HTMLElement, words: Paragraph[]): Selection | null {
  const selection = getSelection();
  const { anchorNode, focusNode, anchorOffset = 0, focusOffset = 0 } = selection ?? {};
  if (!anchorNode || !focusNode) return null;
  if (!lines.contains(anchorNode) || !lines.contains(focusNode)) return null;
  return {
    from: placeFrom(lines, anchorNode, anchorOffset, words),
    to: placeFrom(lines, focusNode, focusOffset, words),
  };
}

export function showSelection(lines: HTMLElement, { from, to }: Selection): void {
  const [anchor, anchorOffset] = pointOf(lines, from);
  const [focus, focusOffset] = pointOf(lines, to);
  getSelection()?.setBaseAndExtent(anchor, anchorOffset, focus, focusOffset);
}

export const isSameSelection = (a: Selection, b: Selection) =>
  a.from.paragraph === b.from.paragraph &&
  a.from.offset === b.from.offset &&
  a.to.paragraph === b.to.paragraph &&
  a.to.offset === b.to.offset;

/** What the browser would delete for a key such as Alt+Backspace: a letter, a word or a line. */
export function targetOf(
  event: InputEvent,
  lines: HTMLElement,
  words: Paragraph[],
): Selection | null {
  const [range] = event.getTargetRanges();
  if (!range || !lines.contains(range.startContainer)) return null;
  if (!lines.contains(range.endContainer)) return null;
  return inOrder({
    from: placeFrom(lines, range.startContainer, range.startOffset, words),
    to: placeFrom(lines, range.endContainer, range.endOffset, words),
  });
}

/** The words of one line as the browser left them after it put an accent on a letter. */
export function drawnText(lines: HTMLElement, paragraph: number): string {
  return (lines.children[paragraph]?.textContent ?? "").replaceAll("\u200B", "");
}
