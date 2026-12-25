import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  changed,
  indent,
  insertParagraphs,
  insertText,
  isCaret,
  remove,
  split,
  styleParagraphs,
  textOf,
} from "@bth/core";
import type { Edited, Paragraph, RunChange, Selection } from "@bth/core";
import { en } from "@bth/ui";
import type { TextEditing } from "@bth/ui";
import type { Typing } from "./commands";
import { drawnText, isSameSelection, readSelection, showSelection, targetOf } from "./textPlaces";

interface TextEditingOptions {
  typing: Typing | null;
  words: Paragraph[];
  /** Whether this paragraph is part of a list, which may come from the layout. */
  isList: (paragraph: number) => boolean;
  /** A style that was chosen without selecting anything. It waits for the next letter. */
  pending: RunChange;
  onChange: (words: Paragraph[], selection: Selection, what: string) => void;
  onSelect: (selection: Selection) => void;
}

const caret = ({ at }: Edited): Selection => ({ from: at, to: at });

/**
 * Typing into the words as they are drawn. The browser tells what someone wants to do, we change
 * the data, and React draws it. So nothing can get into a slide that the data does not know.
 */
export function useTextEditing(options: TextEditingOptions) {
  const { typing } = options;
  const lines = useRef<HTMLElement | null>(null);
  const [version, setVersion] = useState(0);
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  const composing = useRef(false);
  const object = typing?.object;
  const cell = typing?.cell?.join(" ");

  const onBeforeInput = useCallback((event: InputEvent) => {
    const { typing: now, words, pending, onChange, isList } = latest.current;
    const element = lines.current;
    if (!now || !element) return;
    // While an accent is being composed, the browser has to write. We read the result at the end.
    if (event.isComposing || event.inputType === "insertCompositionText") return;
    event.preventDefault();
    // The browser tells about a moved caret a moment later, and a quick typist is faster.
    const selection = readSelection(element, words) ?? now.selection;
    const type = event.inputType;
    if (type.startsWith("insert")) {
      if (type === "insertParagraph") {
        const made = split(words, selection, isList(selection.from.paragraph));
        onChange(made.words, caret(made), "");
        return;
      }
      if (type === "insertLineBreak") {
        const made = insertParagraphs(words, selection, [{ runs: [{ text: "\n" }] }]);
        onChange(made.words, caret(made), "");
        return;
      }
      if (type !== "insertText" && type !== "insertReplacementText") return;
      const text = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
      if (text === "") return;
      // An accent chosen from a list replaces the letter before the caret.
      const target = type === "insertText" ? selection : targetOf(event, element, words);
      const made = insertText(words, target ?? selection, text, changed({}, pending));
      onChange(made.words, caret(made), "typing");
      return;
    }
    if (!type.startsWith("delete")) return;
    const { paragraph, offset } = selection.from;
    const isAtStart = isCaret(selection) && offset === 0;
    if (isAtStart && type.endsWith("Backward")) {
      const { level = 0 } = words[paragraph]!;
      if (level > 0) return onChange(indent(words, selection, -1), selection, "");
      if (isList(paragraph)) {
        return onChange(styleParagraphs(words, selection, { list: "none" }), selection, "");
      }
    }
    const target = isCaret(selection) ? targetOf(event, element, words) : selection;
    if (!target || isCaret(target)) return;
    const made = remove(words, target);
    onChange(made.words, caret(made), "deleting");
  }, []);

  const onCompositionEnd = useCallback(() => {
    composing.current = false;
    const { typing: now, words, onChange } = latest.current;
    const element = lines.current;
    if (!now || !element) return;
    const after = readSelection(element, words)?.to ?? now.selection.to;
    const { paragraph } = after;
    const old = textOf(words[paragraph]!);
    const text = drawnText(element, paragraph);
    let start = 0;
    while (start < old.length && old[start] === text[start]) start += 1;
    let end = 0;
    while (
      end < old.length - start &&
      end < text.length - start &&
      old[old.length - 1 - end] === text[text.length - 1 - end]
    ) {
      end += 1;
    }
    const typed = text.slice(start, text.length - end);
    const replaced = {
      from: { paragraph, offset: start },
      to: { paragraph, offset: old.length - end },
    };
    const made = typed === "" ? remove(words, replaced) : insertText(words, replaced, typed);
    // The browser changed what React drew, so it has to be drawn from the start.
    setVersion((before) => before + 1);
    onChange(made.words, caret(made), "typing");
  }, []);

  const attach = useCallback(
    (element: HTMLElement | null) => {
      const start = () => {
        composing.current = true;
      };
      const old = lines.current;
      if (old) {
        old.removeEventListener("beforeinput", onBeforeInput);
        old.removeEventListener("compositionend", onCompositionEnd);
      }
      lines.current = element;
      if (!element) return;
      element.addEventListener("beforeinput", onBeforeInput);
      element.addEventListener("compositionstart", start);
      element.addEventListener("compositionend", onCompositionEnd);
    },
    [onBeforeInput, onCompositionEnd],
  );

  const read = useCallback(() => {
    const { typing: now, words, onSelect } = latest.current;
    const element = lines.current;
    if (!now || !element || composing.current || document.activeElement !== element) return;
    const selected = readSelection(element, words);
    if (selected && !isSameSelection(selected, now.selection)) onSelect(selected);
  }, []);
  useEffect(() => {
    document.addEventListener("selectionchange", read);
    return () => document.removeEventListener("selectionchange", read);
  }, [read]);

  // After every change the caret goes where the data says, not where the browser left it.
  const selection = typing?.selection;
  useLayoutEffect(() => {
    const element = lines.current;
    if (!selection || !element || composing.current) return;
    const active = document.activeElement;
    // Someone may be choosing a size in a field of the toolbar.
    if (active?.matches(".ribbon :is(input, textarea)")) return;
    if (active !== element) element.focus({ preventScroll: true });
    const shown = readSelection(element, latest.current.words);
    if (!shown || !isSameSelection(shown, selection)) showSelection(element, selection);
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- new words are drawn anew
  }, [selection, object, cell, version, options.words]);

  const focus = useCallback(() => {
    const now = latest.current.typing;
    if (!lines.current || !now) return;
    lines.current.focus({ preventScroll: true });
    showSelection(lines.current, now.selection);
  }, []);

  const editing: TextEditing | undefined = typing
    ? {
        object: typing.object,
        ...(typing.cell && { cell: typing.cell }),
        attach,
        label: en.slideEditor.wordsOfObject,
        version,
      }
    : undefined;
  return { editing, focus, read };
}
