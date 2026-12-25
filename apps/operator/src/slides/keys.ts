import type { Editor } from "./useEditor";
import type { SelectionStyle } from "./selectionStyle";

/** Where the keyboard is. */
export type Zone = "words" | "canvas" | "slides" | "field" | "other";

export function zoneOf(target: EventTarget | null): Zone {
  if (!(target instanceof HTMLElement)) return "other";
  if (target.isContentEditable) return "words";
  if (target.closest("input, textarea, select")) return "field";
  if (target.closest(".canvas")) return "canvas";
  if (target.closest(".slide-list")) return "slides";
  return "other";
}

export interface KeyTools {
  editor: Editor;
  style: SelectionStyle;
  zone: Zone;
  present: (from: "start" | "here") => void;
  save: () => void;
  zoom: (by: number | null) => void;
  nextPane: (by: 1 | -1) => void;
  cancelDrawing: () => boolean;
}

const NUDGE = 6;
const FINE = 1;
const PAGE = 5;

const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Does what the key means here. Tells if it meant anything, so that nothing else happens. */
export function handleKey(event: KeyboardEvent, tools: KeyTools): boolean {
  const { editor, zone } = tools;
  if (event.isComposing) return false;
  if (event.key === "F5") return done(() => tools.present(event.shiftKey ? "here" : "start"));
  if (event.key === "F6") return done(() => tools.nextPane(event.shiftKey ? -1 : 1));
  const isOwnField = event.target instanceof HTMLElement && "history" in event.target.dataset;
  if (event.ctrlKey || event.metaKey) {
    if (zone === "field" && !isOwnField) return false;
    return withModifier(event, tools);
  }
  if (zone === "field" || zone === "other") return false;
  if (event.key === "Escape") return done(() => escape(tools));
  if (event.altKey) return false;
  if (zone === "slides") return inSlides(event, editor);
  return zone === "words" ? inWords(event, editor) : onCanvas(event, tools);
}

const done = (what: () => unknown): true => {
  what();
  return true;
};

function escape({ editor, cancelDrawing }: KeyTools): void {
  if (cancelDrawing()) return;
  if (editor.state.typing) editor.stopTyping();
  else if (editor.state.objects.length > 0) editor.select([]);
}

function withModifier(event: KeyboardEvent, tools: KeyTools): boolean {
  const { editor, style, zone } = tools;
  const { shiftKey: shift, altKey } = event;
  const { key, code } = event;
  const letter = key.toLowerCase();
  if (altKey) return false;
  if (letter === "z") return done(shift ? editor.redo : editor.undo);
  if (letter === "y") return done(editor.redo);
  if (letter === "s") return done(tools.save);
  if (letter === "m" || (letter === "n" && shift))
    return done(() => editor.newSlide(nextLayout(editor)));
  if (key === "Enter") return done(() => tools.present(shift ? "start" : "here"));
  if (key === "=" || key === "+") return done(() => tools.zoom(1));
  if (key === "-") return done(() => tools.zoom(-1));
  if (key === "0") return done(() => tools.zoom(null));
  if (zone === "field") return false;
  if (code === "BracketRight") return done(() => editor.order(shift ? "front" : "forward"));
  if (code === "BracketLeft") return done(() => editor.order(shift ? "back" : "backward"));
  if (letter === "g") return done(shift ? editor.ungroup : editor.group);
  if (letter === "d") return done(zone === "slides" ? editor.duplicateSlides : editor.duplicate);
  if (zone === "slides") {
    if (letter === "a") return done(editor.selectAllSlides);
    const { slides } = editor.doc;
    const first = slides.findIndex(({ id }) => editor.state.slides.includes(id));
    const last = slides.findLastIndex(({ id }) => editor.state.slides.includes(id));
    if (key === "ArrowUp") return done(() => editor.moveSlides(shift ? 0 : Math.max(first - 1, 0)));
    if (key === "ArrowDown") {
      return done(() => editor.moveSlides(shift ? slides.length : last + 2));
    }
    return false;
  }
  if (letter === "a") return done(zone === "words" ? editor.selectWords : editor.selectAll);
  if (zone === "canvas" && arrows[key]) return done(() => move(event, editor, FINE));
  // A key pressed by mistake must not change a whole slide.
  if (!style.hasWords || editor.state.objects.length === 0) return false;
  if (letter === "b") return done(() => editor.styleLetters({ bold: !style.bold }));
  if (letter === "i") return done(() => editor.styleLetters({ italic: !style.italic }));
  if (letter === "u") return done(() => editor.styleLetters({ underline: !style.underline }));
  const align = ({ l: "left", e: "center", r: "right", j: "justify" } as const)[letter];
  if (align) return done(() => editor.styleLines({ align }));
  const grows = shift && (code === "Period" ? 1 : code === "Comma" ? -1 : 0);
  if (grows) return done(() => editor.growLetters(grows));
  return false;
}

/** After a title comes a slide with words, and after any other slide one like it. */
const nextLayout = ({ slide }: Editor) =>
  !slide || slide.layout === "title" || slide.layout === "section" ? "content" : slide.layout;

function inWords(event: KeyboardEvent, editor: Editor): boolean {
  if (event.key === "Home" || event.key === "End") {
    // A Mac would scroll instead.
    const how = event.shiftKey ? "extend" : "move";
    const where = event.key === "Home" ? "backward" : "forward";
    return done(() => getSelection()?.modify(how, where, "lineboundary"));
  }
  if (event.key !== "Tab") return false;
  const { typing } = editor.state;
  const table = editor.chosen[0];
  const by = event.shiftKey ? -1 : 1;
  if (!typing?.cell || table?.kind !== "table") return done(() => editor.indentLines(by));
  const cells = table.rows.flatMap((row, r) =>
    row.flatMap((cell, c): [number, number][] => (cell ? [[r, c]] : [])),
  );
  const at = cells.findIndex(([r, c]) => r === typing.cell![0] && c === typing.cell![1]);
  const next = cells[at + by];
  if (next) return done(() => editor.type(table.id, next));
  if (by < 0) return true;
  // Tab in the last cell makes a new row, as everywhere else.
  return done(() => {
    editor.changeTable(typing.cell!, "rowBelow");
    editor.type(table.id, [table.rows.length, 0]);
  });
}

function move(event: KeyboardEvent, editor: Editor, by: number): void {
  const [x, y] = arrows[event.key]!;
  editor.nudge({ x: x * by, y: y * by });
}

function onCanvas(event: KeyboardEvent, { editor }: KeyTools): boolean {
  const { key, shiftKey } = event;
  const { state, slide } = editor;
  const has = state.objects.length > 0;
  if (key === "Tab") {
    const visible = slide?.objects.filter(({ hidden }) => !hidden).map(({ id }) => id) ?? [];
    const at = visible.indexOf(state.objects[0] ?? "");
    const next =
      visible[at === -1 ? (shiftKey ? visible.length - 1 : 0) : at + (shiftKey ? -1 : 1)];
    // Past the last object, Tab leaves the slide. The keyboard must never be caught in here.
    if (!next) return false;
    return done(() => editor.select(editor.withGroups([next])));
  }
  if (arrows[key]) {
    if (!has) return done(() => step(editor, key === "ArrowUp" || key === "ArrowLeft" ? -1 : 1));
    return done(() => (shiftKey ? editor.grow(...arrows[key]!) : move(event, editor, NUDGE)));
  }
  if (key === "PageUp" || key === "PageDown")
    return done(() => step(editor, key === "PageUp" ? -1 : 1));
  if (!has) return false;
  if (key === "Delete" || key === "Backspace") return done(editor.remove);
  const [first] = editor.chosen;
  if (!first || editor.chosen.length > 1) return false;
  const cell: [number, number] | undefined = first.kind === "table" ? [0, 0] : undefined;
  const canType = first.kind === "box" || cell !== undefined;
  if (!canType) return false;
  if (key === "Enter" || key === "F2") return done(() => editor.type(first.id, cell));
  // Typing on a chosen object writes into it. The letter itself comes with the next event.
  if (key.length === 1 && key !== " ") editor.typeNow(first.id, cell);
  return false;
}

function step(editor: Editor, by: number): void {
  const { slides } = editor.doc;
  const at = slides.findIndex(({ id }) => id === editor.state.slide);
  const next = slides[Math.min(Math.max(at + by, 0), slides.length - 1)];
  if (next) editor.goTo(next.id);
}

function inSlides(event: KeyboardEvent, editor: Editor): boolean {
  const { slides } = editor.doc;
  const { state } = editor;
  const count = slides.length;
  const by = { ArrowUp: -1, ArrowDown: 1, PageUp: -PAGE, PageDown: PAGE, Home: -count, End: count }[
    event.key
  ];
  if (by) {
    if (!event.shiftKey) return done(() => step(editor, by));
    // The slide on the canvas stays. The other end of what is marked moves.
    const at = slides.findIndex(({ id }) => id === state.slide);
    const marked = slides.flatMap(({ id }, index) => (state.slides.includes(id) ? [index] : []));
    const far = marked[0] === at ? marked.at(-1)! : marked[0]!;
    const next = slides[Math.min(Math.max(far + by, 0), count - 1)]!;
    return done(() => editor.goTo(next.id, "range"));
  }
  if (event.key === "Delete" || event.key === "Backspace") return done(editor.removeSlides);
  if (event.key === "Enter") return done(() => editor.newSlide(nextLayout(editor)));
  return false;
}
