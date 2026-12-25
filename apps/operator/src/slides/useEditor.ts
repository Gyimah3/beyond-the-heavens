import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  addObjects,
  align,
  amend,
  boundsOf,
  changed,
  changeLayout,
  changeObjects,
  changeSlides,
  copySlide,
  distribute,
  drawPage,
  everything,
  findDesign,
  group,
  indent,
  insertSlides,
  isEmpty,
  moved,
  moveSlides,
  newSlide,
  place,
  placesOf,
  record,
  redo,
  release,
  removeObjects,
  reorder,
  rotateAround,
  roundFrame,
  centerOf,
  selectedRuns,
  sizeOf,
  startHistory,
  styleParagraphs,
  styleText,
  undo,
  ungroup,
  withGroups,
} from "@bth/core";
import type {
  Anchor,
  Arrangement,
  Color,
  Design,
  Frame,
  History,
  Order,
  Paragraph,
  ParagraphChange,
  Placed,
  Point,
  Presentation,
  PresentationSlide,
  RunChange,
  Selection,
  Slide,
  SlideLayout,
  SlideObject,
  Slot,
  Stroke,
  Theme,
} from "@bth/core";
import { en } from "@bth/ui";
import {
  caretAtEnd,
  changeObject,
  growText,
  isLeftEmpty,
  nextSize,
  slideOf,
  styleAllParagraphs,
  styleAllText,
  withWords,
  wordsIn,
} from "./commands";
import type { EditorState, Typing } from "./commands";
import { changeTable } from "./insert";
import type { TableChange } from "./insert";
import { useTextEditing } from "./useTextEditing";

interface EditorOptions {
  presentation: Presentation;
  /** The slide to begin with. */
  start: string | undefined;
  themes: Theme[];
  churchTheme: string;
  onChange: (presentation: Presentation) => void;
}

const noStyle: RunChange = {};
const nextId = () => crypto.randomUUID();

const clean = (state: EditorState): EditorState => {
  const { doc } = state;
  const isHere = doc.slides.some(({ id }) => id === state.slide);
  const slide = isHere ? state.slide : (doc.slides[0]?.id ?? "");
  const slides = state.slides.filter((id) => doc.slides.some((one) => one.id === id));
  const here = new Set(doc.slides.find(({ id }) => id === slide)?.objects.map(({ id }) => id));
  const objects = state.objects.filter((id) => here.has(id));
  return {
    doc,
    slide,
    slides: slides.includes(slide) ? slides : [slide],
    objects,
    typing: state.typing && here.has(state.typing.object) ? state.typing : null,
  };
};

const prompts: Record<string, string> = en.slideEditor.prompts;
export const promptFor = (object: SlideObject, slot: Slot): string =>
  object.prompt ?? prompts[object.slot ?? ""] ?? prompts[slot.kind]!;

export type Editor = ReturnType<typeof useEditor>;

/** Every change to a presentation goes through here, so everything can be undone and is saved. */
export function useEditor(options: EditorOptions) {
  const { themes, churchTheme, onChange } = options;
  const [history, setHistory] = useState<History<EditorState>>(() => {
    const { presentation: doc, start } = options;
    const slide = doc.slides.find(({ id }) => id === start)?.id ?? doc.slides[0]?.id ?? "";
    return startHistory({ doc, slide, slides: [slide], objects: [], typing: null });
  });
  const state = history.now;
  // Pictures arrive later than they were asked for. What happened meanwhile must not be lost.
  const latest = useRef(history);
  const saved = useRef(state.doc);
  const publish = useRef(onChange);
  useEffect(() => {
    publish.current = onChange;
  });
  useEffect(() => {
    if (saved.current === state.doc) return;
    saved.current = state.doc;
    publish.current(state.doc);
  }, [state.doc]);

  const put = useCallback((next: History<EditorState>) => {
    latest.current = next;
    setHistory(next);
  }, []);
  /** Changes that only move the selection are no step of their own. */
  const change = useCallback(
    (how: (before: EditorState) => EditorState, what?: string) => {
      const before = latest.current;
      const next = clean(how(before.now));
      put(
        next.doc === before.now.doc
          ? amend(before, next)
          : record(before, next, performance.now(), what),
      );
    },
    [put],
  );

  const { doc, typing } = state;
  const size = sizeOf(doc);
  const { theme, design: own } = doc;
  const design = useMemo(
    () => findDesign({ ...(theme && { theme }), ...(own && { design: own }) }, themes, churchTheme),
    [theme, own, themes, churchTheme],
  );
  const slide = slideOf(state);
  const page = useMemo(
    () => slide && drawPage(slide, design, size, { prompt: promptFor, editing: typing?.object }),
    [slide, design, size, typing?.object],
  );
  const chosen = slide?.objects.filter(({ id }) => state.objects.includes(id)) ?? [];

  const [pending, setPending] = useState(noStyle);
  const forgetPending = useCallback(() => setPending(noStyle), []);

  const onSlide = useCallback(
    (how: (slide: PresentationSlide) => PresentationSlide, what?: string) =>
      change((before) => ({ ...before, doc: changeSlides(before.doc, [before.slide], how) }), what),
    [change],
  );
  const onChosen = useCallback(
    (how: (object: SlideObject) => SlideObject, what?: string) =>
      change((before) => {
        const { objects, slide: id } = before;
        const next = changeSlides(before.doc, [id], (one) => changeObjects(one, objects, how));
        return { ...before, doc: next };
      }, what),
    [change],
  );

  /** Ends typing. A text box without words goes away with it. */
  const stopTyping = useCallback(
    (then: (before: EditorState) => EditorState = (before) => before) => {
      forgetPending();
      change((before) => {
        const { typing: ended } = before;
        if (!ended) return then(before);
        const isGone = slideOf(before)?.objects.some(
          (object) => object.id === ended.object && isLeftEmpty(object),
        );
        const next = { ...before, typing: null };
        if (!isGone) return then(next);
        const without = changeSlides(before.doc, [before.slide], (one) => ({
          ...one,
          objects: one.objects.filter(({ id }) => id !== ended.object),
        }));
        return then({ ...next, doc: without });
      });
    },
    [change, forgetPending],
  );

  const select = (objects: string[]) => stopTyping((before) => ({ ...before, objects }));
  const type = (object: string, cell?: [number, number], at?: Selection) =>
    stopTyping((before) => {
      const words = wordsIn(
        slideOf(before)?.objects.find(({ id }) => id === object),
        cell,
      );
      if (words.length === 0) return before;
      const next: Typing = { object, selection: at ?? caretAtEnd(words), ...(cell && { cell }) };
      return { ...before, objects: [object], typing: next };
    });

  const typedObject = slide?.objects.find(({ id }) => id === typing?.object);
  const words = wordsIn(typedObject, typing?.cell);
  const drawn = page?.objects.find(({ id }) => id === typing?.object);
  const drawnWords = !typing
    ? null
    : drawn?.kind === "box"
      ? drawn.text
      : drawn?.kind === "table" && typing.cell
        ? drawn.rows[typing.cell[0]]?.[typing.cell[1]]?.text
        : null;

  const writeWords = (next: Paragraph[], selection: Selection, what?: string) =>
    change(
      (before) => {
        if (!before.typing) return before;
        const { object: id, cell } = before.typing;
        const written = changeSlides(before.doc, [before.slide], (one) =>
          changeObjects(one, [id], (object) => withWords(object, next, cell)),
        );
        return { ...before, doc: written, typing: { ...before.typing, selection } };
      },
      what && `${what} ${typing?.object}`,
    );

  const {
    editing,
    focus: focusWords,
    read: readSelection,
  } = useTextEditing({
    typing,
    words,
    pending,
    isList: (index) => drawnWords?.paragraphs[index]?.marker !== undefined,
    onChange: (next, selection, what) => {
      forgetPending();
      writeWords(next, selection, what);
    },
    onSelect: (selection) => {
      forgetPending();
      change((before) =>
        before.typing ? { ...before, typing: { ...before.typing, selection } } : before,
      );
    },
  });

  const isCaretOnly =
    typing !== null &&
    typing.selection.from.paragraph === typing.selection.to.paragraph &&
    typing.selection.from.offset === typing.selection.to.offset;

  // With nothing selected, the tools for words work on all words of the slide.
  const onWords = (how: (object: SlideObject) => SlideObject, what?: string) =>
    onSlide((one) => {
      const ids = state.objects.length > 0 ? state.objects : one.objects.map(({ id }) => id);
      return changeObjects(one, ids, how);
    }, what);
  const styleLetters = (style: RunChange, what?: string) => {
    if (!typing) return onWords(styleAllText(style), what);
    if (isCaretOnly && !isEmpty(words)) {
      setPending((before) => ({ ...before, ...style }));
      return undefined;
    }
    const range = isEmpty(words) ? everything(words) : typing.selection;
    return writeWords(styleText(words, range, style), typing.selection);
  };
  const growLetters = (by: 1 | -1) => {
    if (typing) {
      const range = isEmpty(words) ? everything(words) : typing.selection;
      if (!isEmpty(words) && isCaretOnly) {
        const { size: letters = 28 } =
          pending.size === undefined
            ? (selectedRuns(drawnWords!.paragraphs as unknown as Paragraph[], range)[0] ?? {})
            : pending;
        return styleLetters({ size: nextSize(letters, by) });
      }
      return writeWords(growText(words, drawnWords!.paragraphs, range, by), typing.selection);
    }
    return onWords((object) => {
      const shown = page?.objects.find(({ id }) => id === object.id);
      if (object.kind === "box" && shown?.kind === "box" && shown.text) {
        const all = wordsIn(object);
        // What an empty place asks is longer than its words, which are none.
        const lines = shown.text.isPrompt
          ? [{ runs: [{ text: "", size: shown.text.paragraphs[0]!.runs[0]!.size }] }]
          : shown.text.paragraphs;
        return { ...object, words: growText(all, lines, everything(all), by) };
      }
      if (object.kind !== "table" || shown?.kind !== "table") return object;
      const rows = object.rows.map((cells, row) =>
        cells.map((cell, column) => {
          const text = shown.rows[row]?.[column]?.text;
          if (!cell || !text) return cell;
          const range = everything(cell.words);
          return { ...cell, words: growText(cell.words, text.paragraphs, range, by) };
        }),
      );
      return { ...object, rows };
    }, "size");
  };
  const styleLines = (style: ParagraphChange) => {
    if (!typing) return onWords(styleAllParagraphs(style));
    return writeWords(styleParagraphs(words, typing.selection, style), typing.selection);
  };
  const indentLines = (by: 1 | -1) => {
    if (typing) return writeWords(indent(words, typing.selection, by), typing.selection);
    return onChosen((object) =>
      styleAllParagraphs((paragraph) => ({
        level: Math.min(Math.max((paragraph.level ?? 0) + by, 0), 4) || undefined,
      }))(object),
    );
  };

  const places = useMemo(
    () => (slide ? placesOf(slide, design, size) : new Map<string, Placed>()),
    [slide, design, size],
  );
  const putPlaces = (next: Map<string, Placed>, what?: string) =>
    onSlide(
      (one) => changeObjects(one, next.keys(), (object) => place(object, next.get(object.id)!)),
      what,
    );
  const chosenPlaces = () =>
    state.objects.flatMap((id): [string, Placed][] => {
      const found = places.get(id);
      return found ? [[id, found]] : [];
    });

  /** A group counts as one thing when objects are lined up. */
  const units = () => {
    const byUnit = Map.groupBy(chosenPlaces(), ([id]) => {
      return chosen.find((one) => one.id === id)?.group ?? id;
    });
    return [...byUnit.values()];
  };
  const moveUnits = (how: (bounds: Frame[]) => Point[]) => {
    const all = units();
    const moves = how(all.map((unit) => boundsOf(unit.map(([, one]) => one))));
    putPlaces(
      new Map(
        all.flatMap((unit, index) =>
          unit.map(([id, one]): [string, Placed] => [id, moved(one, moves[index]!)]),
        ),
      ),
    );
  };

  const add = (objects: SlideObject[], by?: Point) => {
    const copies: { ids: string[] } = { ids: [] };
    stopTyping((before) => {
      const next = changeSlides(before.doc, [before.slide], (one) => {
        const neat = objects.map((object) =>
          object.frame ? { ...object, frame: roundFrame(object.frame) } : object,
        );
        const added = addObjects(one, neat, nextId, by);
        copies.ids = added.ids;
        return added.slide;
      });
      return { ...before, doc: next, objects: copies.ids };
    });
    return copies.ids;
  };

  /** Copies live without the layout that they came from. */
  const released = () =>
    slide ? chosen.map((object) => release(object, slide.layout, design, size)) : [];

  const goTo = (id: string, how: "only" | "add" | "range" = "only") =>
    stopTyping((before) => {
      const all = before.doc.slides.map((one) => one.id);
      if (how === "add") {
        const has = before.slides.includes(id);
        const slides = has ? before.slides.filter((one) => one !== id) : [...before.slides, id];
        if (slides.length === 0) return before;
        return { ...before, objects: [], slides, slide: has ? slides.at(-1)! : id };
      }
      if (how === "range") {
        const [a, b] = [all.indexOf(before.slide), all.indexOf(id)];
        const slides = all.slice(Math.min(a, b), Math.max(a, b) + 1);
        return { ...before, objects: [], slides };
      }
      return { ...before, objects: [], slide: id, slides: [id] };
    });

  const addSlides = (slides: PresentationSlide[]) =>
    stopTyping((before) => ({
      ...before,
      doc: insertSlides(before.doc, slides, before.slides.at(-1) ?? null),
      slide: slides[0]?.id ?? before.slide,
      slides: slides.map(({ id }) => id),
      objects: [],
    }));

  return {
    state,
    doc,
    size,
    design,
    slide,
    page,
    chosen,
    places,
    pending,
    editing,
    drawnWords,
    words,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    nextId,
    change,
    onSlide,
    onChosen,
    stopTyping,
    select,
    type,
    focusWords,
    /** Before a key or the clipboard is handled, so that it works on what is marked now. */
    readSelection: () => flushSync(readSelection),
    writeWords,
    styleLetters,
    growLetters,
    styleLines,
    indentLines,
    putPlaces,
    add,
    goTo,
    addSlides,
    released,
    undo: () => {
      forgetPending();
      put(undo(latest.current));
    },
    redo: () => put(redo(latest.current)),
    now: () => latest.current.now,

    selectAll: () =>
      select(slide?.objects.filter(({ hidden }) => !hidden).map(({ id }) => id) ?? []),
    selectWords: () =>
      change((before) =>
        before.typing
          ? { ...before, typing: { ...before.typing, selection: everything(words) } }
          : before,
      ),
    withGroups: (ids: string[]) => (slide ? withGroups(slide, ids) : ids),
    remove: () =>
      stopTyping((before) => ({
        ...before,
        doc: changeSlides(before.doc, [before.slide], (one) => removeObjects(one, before.objects)),
      })),
    duplicate: () => {
      add(released(), { x: 14, y: 14 });
    },
    order: (how: Order) => onSlide((one) => reorder(one, state.objects, how)),
    group: () => onSlide((one) => group(one, state.objects, nextId())),
    ungroup: () => onSlide((one) => ungroup(one, state.objects)),
    align: (how: Arrangement) => moveUnits((bounds) => align(bounds, how, size)),
    distribute: (axis: "x" | "y") => moveUnits((bounds) => distribute(bounds, axis)),
    /** For the keyboard: wider or higher, with the middle where it is. */
    grow: (x: number, y: number) =>
      putPlaces(
        new Map(
          chosenPlaces().map(([id, { frame, rotation }]) => {
            const width = Math.max(frame.width * (1 + x * 0.1), 1);
            const height = Math.max(frame.height * (1 - y * 0.1), 1);
            const [left, top] = [(frame.width - width) / 2, (frame.height - height) / 2];
            return [
              id,
              { rotation, frame: { x: frame.x + left, y: frame.y + top, width, height } },
            ];
          }),
        ),
        "grow",
      ),
    selectAllSlides: () =>
      change((before) => ({ ...before, slides: before.doc.slides.map(({ id }) => id) })),
    /** At once, so that the letter that is on its way lands in the words. */
    typeNow: (object: string, cell?: [number, number]) => flushSync(() => type(object, cell)),
    nudge: (by: Point) =>
      putPlaces(new Map(chosenPlaces().map(([id, one]) => [id, moved(one, by)])), "nudge"),
    turnBy: (degrees: number) => {
      const all = chosenPlaces();
      if (all.length === 0) return;
      const middle = centerOf(boundsOf(all.map(([, one]) => one)));
      putPlaces(new Map(all.map(([id, one]) => [id, rotateAround(one, degrees, middle)])));
    },
    set: (properties: Record<string, unknown>, what?: string) =>
      onChosen(changeObject(properties), what),

    fill: (color: Color | null) => {
      const { typing: now } = state;
      onChosen((object) => {
        if (object.kind === "table") {
          const rows = object.rows.map((cells, row) =>
            cells.map((cell, column) => {
              const isHere = !now?.cell || (now.cell[0] === row && now.cell[1] === column);
              return cell && isHere ? changed(cell, { fill: color ? { color } : undefined }) : cell;
            }),
          );
          return { ...object, rows };
        }
        if (object.kind !== "box") return object;
        const { to: _to, angle: _angle, ...old } = object.fill ?? {};
        return changed(object, { fill: color ? { ...old, color } : undefined });
      });
    },
    outline: (part: Partial<Stroke> | null) =>
      onChosen((object) => {
        if (object.kind === "table") return object;
        const old = object.stroke ?? { color: "text", width: 2 };
        // A line without a colour would be gone, but still be there.
        if (part === null)
          return object.kind === "line" ? object : changed(object, { stroke: undefined });
        return { ...object, stroke: changed(old, part) };
      }),
    setAnchor: (anchor: Anchor) =>
      onChosen((object) => {
        if (object.kind === "box") return { ...object, anchor };
        if (object.kind !== "table") return object;
        const rows = object.rows.map((cells) => cells.map((cell) => cell && { ...cell, anchor }));
        return { ...object, rows };
      }),
    changeLayout: (layout: SlideLayout) =>
      stopTyping((before) => ({
        ...before,
        doc: changeSlides(before.doc, before.slides, (one) =>
          changeLayout(one, layout, design, size, nextId),
        ),
      })),

    changeTable: (cell: [number, number], how: TableChange) =>
      change((before) => {
        const id = before.objects[0];
        const next = changeSlides(before.doc, [before.slide], (one) =>
          changeObjects(one, id ? [id] : [], (object) =>
            object.kind === "table" ? changeTable(object, cell, how) : object,
          ),
        );
        // The caret stays in its cell. It moves along when something came before it.
        const table = next.slides
          .find((one) => one.id === before.slide)
          ?.objects.find((one) => one.id === id);
        const { typing: now } = before;
        if (!now?.cell || table?.kind !== "table") return { ...before, doc: next };
        const row = now.cell[0] + (how === "rowAbove" ? 1 : 0);
        const column = now.cell[1] + (how === "columnLeft" ? 1 : 0);
        const at: [number, number] = [
          Math.min(row, table.rows.length - 1),
          Math.min(column, table.columns.length - 1),
        ];
        const start = { paragraph: 0, offset: 0 };
        const isSame = how === "rowAbove" || how === "rowBelow" || how.startsWith("column");
        const selection = isSame ? now.selection : { from: start, to: start };
        return { ...before, doc: next, typing: { ...now, cell: at, selection } };
      }),
    toggleHidden: () =>
      change((before) => {
        const isHidden = slideOf(before)?.hidden === true;
        const next = changeSlides(before.doc, before.slides, ({ hidden: _old, ...one }) =>
          isHidden ? one : { ...one, hidden: true },
        );
        return { ...before, doc: next };
      }),

    newSlide: (layout: SlideLayout) => addSlides([newSlide(layout, nextId)]),
    duplicateSlides: () =>
      addSlides(
        doc.slides
          .filter(({ id }) => state.slides.includes(id))
          .map((one) => copySlide(one, nextId)),
      ),
    removeSlides: () =>
      stopTyping((before) => {
        const { slides } = before.doc;
        const left = slides.filter(({ id }) => !before.slides.includes(id));
        // A presentation always has a slide to work on.
        const kept = left.length > 0 ? left : [newSlide("title", nextId)];
        const at = slides.findIndex(({ id }) => before.slides.includes(id));
        const next = kept[Math.min(at, kept.length - 1)]!.id;
        return { ...before, doc: { ...before.doc, slides: kept }, slide: next, slides: [next] };
      }),
    moveSlides: (to: number) =>
      stopTyping((before) => ({ ...before, doc: moveSlides(before.doc, before.slides, to) })),
    changeChosenSlides: (how: (slide: PresentationSlide) => PresentationSlide, what?: string) =>
      change((before) => ({ ...before, doc: changeSlides(before.doc, before.slides, how) }), what),
    fontOnAll: (font: string) =>
      change((before) => ({
        ...before,
        doc: {
          ...before.doc,
          slides: before.doc.slides.map((one) => ({
            ...one,
            objects: one.objects.map(styleAllText({ font })),
          })),
        },
      })),
    changeAllSlides: (how: (slide: PresentationSlide) => PresentationSlide) =>
      change((before) => ({
        ...before,
        doc: { ...before.doc, slides: before.doc.slides.map(how) },
      })),
  };
}

export type SlidePreview = Pick<Slide, "look" | "page">;
export type { Design };
