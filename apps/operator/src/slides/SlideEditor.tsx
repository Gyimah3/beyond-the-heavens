import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  copySlide,
  insertParagraphs,
  isBlankObject,
  isCaret,
  isUnused,
  newSlide,
  paragraphsOf,
  plainText,
  remove,
  resizePresentation,
  slice,
  slideLines,
  slideName,
} from "@bth/core";
import type { Paragraph, Picture, Point, Presentation, SlideObject, Theme } from "@bth/core";
import { en } from "@bth/ui";
import { pictureFiles, stillPictures } from "../readPicture";
import { Canvas } from "./Canvas";
import { readClip, writeClip } from "./clipboard";
import type { Pasted } from "./clipboard";
import { ContextMenu } from "./ContextMenu";
import type { MenuPlace } from "./ContextMenu";
import { editorWords as say, keysOf, Tool } from "./controls";
import { FormatTab, kindOf } from "./FormatTab";
import { HomeTab } from "./HomeTab";
import type { EditorActions, Pane } from "./HomeTab";
import { drawnObject, newPicture } from "./insert";
import type { Drawing } from "./insert";
import { Icon } from "./icons";
import { handleKey, zoneOf } from "./keys";
import { behindWords } from "./Look";
import { DesignTab, FileTab, InsertTab, ShowTab, StepsTab, TransitionsTab } from "./OtherTabs";
import { objectName, ObjectsPane, StepsPane } from "./panes";
import { inOrderOfNames, isPowerPoint, sizeOfFile } from "./pictureFiles";
import { selectionStyle } from "./selectionStyle";
import { SlideList } from "./SlideList";
import { TransitionPreview } from "./TransitionPreview";
import { useEditor } from "./useEditor";
import "./slides.css";

/** Often enough that nothing is lost, and seldom enough that typing stays quick. */
const SAVE_EVERY = 250;
/** Pixels for a point when it says 100%. */
const FULL_SIZE = 4 / 3;

interface SlideEditorProps {
  presentation: Presentation;
  start: string | undefined;
  themes: Theme[];
  churchTheme: string;
  pictures: Picture[];
  isSaved: boolean;
  adding: boolean;
  /** False while the presenter view covers it. It stays there, so that Undo still works after. */
  active: boolean;
  /** The slide that the church sees, when it belongs to this presentation. */
  liveSlide: string | undefined;
  /** The church sees an older version of these slides. */
  isLiveOlder: boolean;
  alerts: ReactNode;
  projector: ReactNode;
  onChange: (presentation: Presentation) => void;
  onAddPicture: (file: File) => Promise<Picture | null>;
  onPresent: (presentation: Presentation, from: number) => void;
  onUpdateLive: (presentation: Presentation) => void;
  onMissing: () => void;
  onNew: () => void;
  onOpenFile: (file?: File) => void;
  onSaveFile: (presentation: Presentation) => void;
  onDelete: () => void;
  isInService: boolean;
  onAddToService: (presentation: Presentation) => void;
  /** With the slides as they are, because not everything may be saved yet. */
  onDone: (presentation: Presentation) => void;
}

const tabs = [
  "file",
  "home",
  "insert",
  "design",
  "transitions",
  "steps",
  "show",
  "format",
] as const;
type Tab = (typeof tabs)[number];

export function SlideEditor(props: SlideEditorProps) {
  const { active, themes, churchTheme, onAddPicture } = props;
  const saving = useThrottled(props.onChange);
  const editor = useEditor({
    presentation: props.presentation,
    start: props.start,
    themes,
    churchTheme,
    onChange: saving.keep,
  });
  const { state, doc, slide } = editor;
  const [tab, setTab] = useState<Tab>("home");
  const [pane, setPane] = useState<Pane | null>(null);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [scale, setScale] = useState(1);
  const [menu, setMenu] = useState<MenuPlace | null>(null);
  const [hasNotes, setHasNotes] = useState(() => innerHeight >= 600);
  const [playing, setPlaying] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const slidePicker = useRef<HTMLInputElement>(null);
  const pickFor = useRef<string | undefined>(undefined);
  const backgroundPicker = useRef<HTMLInputElement>(null);

  const style = selectionStyle(editor);
  const kind = kindOf(editor);
  const shownTab = tab === "format" && !kind ? "home" : tab;

  const addWords = (words: Paragraph[]) => {
    const { typing } = state;
    if (typing) {
      const made = insertParagraphs(editor.words, typing.selection, words);
      editor.writeWords(made.words, { from: made.at, to: made.at });
      return;
    }
    const [only] = editor.chosen;
    if (editor.chosen.length === 1 && only?.kind === "box" && isBlankObject(only)) {
      editor.set({ words });
      return;
    }
    const height = Math.min(words.length * 40 + 16, 440);
    const frame = {
      x: 80,
      y: (editor.size.height - height) / 2,
      width: editor.size.width - 160,
      height,
    };
    editor.add([
      { id: editor.nextId(), kind: "box", shape: "rectangle", frame, words, fit: "shrink" },
    ]);
  };

  /** Into the place that waits for a picture, or as a new object. */
  const insertPicture = async (file: File, into?: string, at?: Point) => {
    const [size, picture] = await Promise.all([sizeOfFile(file), onAddPicture(file)]);
    if (!picture) return;
    const now = editor.now();
    const here = now.doc.slides.find(({ id }) => id === now.slide);
    const place =
      here?.objects.find(({ id }) => id === into) ??
      (at ? undefined : here?.objects.find((one) => one.kind === "picture" && !one.picture));
    if (place?.kind === "picture") {
      editor.change((before) => ({
        ...before,
        doc: {
          ...before.doc,
          slides: before.doc.slides.map((one) => ({
            ...one,
            objects: one.objects.map((object): SlideObject => {
              if (object.id !== place.id || object.kind !== "picture") return object;
              const { crop: _crop, ...rest } = object;
              return {
                ...rest,
                picture: picture.id,
                fit: rest.fit === "stretch" ? "cover" : rest.fit,
              };
            }),
          })),
        },
        objects: [place.id],
      }));
      return;
    }
    editor.add([newPicture(picture.id, size, editor.nextId(), at)]);
  };

  const setBackground = async (file: File) => {
    const picture = await onAddPicture(file);
    if (picture) editor.changeChosenSlides((one) => ({ ...one, background: behindWords(picture) }));
  };

  /** Each picture becomes a slide, such as those that PowerPoint saved. */
  const addPictureSlides = async (files: File[]) => {
    for (const file of inOrderOfNames(files)) {
      // One after the other, because a phone's pictures are large.
      const picture = await onAddPicture(file);
      if (!picture) continue;
      const added = newSlide("picture", editor.nextId);
      added.objects = added.objects.map((object) =>
        object.kind === "picture" ? { ...object, picture: picture.id } : object,
      );
      const now = editor.now();
      const here = now.doc.slides.find(({ id }) => id === now.slide);
      const wasEmpty = here && here.objects.every(isBlankObject) && here.notes === "";
      editor.addSlides([added]);
      if (!wasEmpty) continue;
      editor.change((before) => {
        const slides = before.doc.slides.filter(({ id }) => id !== here.id);
        return { ...before, doc: { ...before.doc, slides } };
      });
    }
  };

  const copy = (data: DataTransfer, zone: string): boolean => {
    const { typing } = state;
    if (zone === "slides") {
      const slides = doc.slides.filter(({ id }) => state.slides.includes(id));
      writeClip(data, { slides, size: editor.size }, slides.flatMap(slideLines).join("\n"));
      return true;
    }
    if (typing) {
      if (isCaret(typing.selection)) return false;
      const words = slice(editor.words, typing.selection);
      writeClip(data, { words }, plainText(words));
      return true;
    }
    if (editor.chosen.length === 0) return false;
    const objects = editor.released();
    const text = objects.flatMap((one) => (one.kind === "box" ? [plainText(one.words)] : []));
    writeClip(data, { objects, slide: state.slide }, text.join("\n"));
    return true;
  };
  const cut = (data: DataTransfer, zone: string) => {
    if (!copy(data, zone)) return;
    const { typing } = state;
    if (zone === "slides") editor.removeSlides();
    else if (typing) {
      const made = remove(editor.words, typing.selection);
      editor.writeWords(made.words, { from: made.at, to: made.at });
    } else editor.remove();
  };
  const paste = ({ clip, text, pictures }: Pasted) => {
    if (clip && "slides" in clip) {
      const { slides } = resizePresentation({ id: "clip", title: "", ...clip }, editor.size);
      editor.addSlides(slides.map((one) => copySlide(one, editor.nextId)));
    } else if (clip && "objects" in clip) {
      const isHere = clip.slide === state.slide;
      editor.add(clip.objects, isHere ? { x: 14, y: 14 } : undefined);
    } else if (clip) addWords(clip.words);
    else if (text.trim() !== "") addWords(paragraphsOf(text.replace(/\n+$/, "")));
    else for (const file of pictures.slice(0, 20)) void insertPicture(file);
  };

  const present = (from: "start" | "here") => {
    editor.stopTyping();
    const now = editor.now();
    saving.flush();
    const at = now.doc.slides.findIndex(({ id, hidden }) =>
      from === "here" ? id === now.slide : !hidden,
    );
    props.onPresent(now.doc, Math.max(at, 0));
  };
  const leave = (to: (presentation: Presentation) => void) => {
    editor.stopTyping();
    saving.flush();
    to(editor.now().doc);
  };
  const askPicture = (object?: string) => {
    pickFor.current = object;
    picker.current?.click();
  };
  const changeZoom = (by: number | null) => {
    setZoom(by === null ? null : Math.min(Math.max(scale * 1.2 ** by, 0.1), 4));
  };
  const nextPane = (by: 1 | -1) => {
    const parts = [...root.current!.querySelectorAll<HTMLElement>("[data-pane]")];
    const at = parts.findIndex((part) => part.contains(document.activeElement));
    const next = parts[(at + by + parts.length) % parts.length]!;
    const first = "button:enabled, [tabindex='0'], textarea";
    (next.matches(first) ? next : next.querySelector<HTMLElement>(first))?.focus();
  };

  const actions: EditorActions = {
    // The keys use the same events, so that both do the same.
    copy: () => document.execCommand("copy"),
    cut: () => document.execCommand("cut"),
    paste: () => document.execCommand("paste"),
    canPaste: true,
    draw: (next) => {
      editor.stopTyping();
      setDrawing(next);
      canvas.current?.focus({ preventScroll: true });
    },
    drawing,
    askPicture,
    askBackground: () => backgroundPicker.current?.click(),
    askPictures: () => slidePicker.current?.click(),
    togglePane: (next) => setPane((before) => (before === next ? null : next)),
    pane,
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    // A small window that is open handles Escape itself.
    if (event.key === "Escape" && document.querySelector(".menu:popover-open")) return;
    const zone = event.target === document.body ? "canvas" : zoneOf(event.target);
    if (drawing && zone === "canvas" && event.key === "Enter") {
      // Without a mouse, what is drawn comes to the middle of the slide.
      const { width, height } = editor.size;
      event.preventDefault();
      setDrawing(null);
      return drawAt({ x: width / 2, y: height / 2 }, drawing);
    }
    const isDone = handleKey(event, {
      editor,
      style,
      zone,
      present,
      save: saving.flush,
      zoom: changeZoom,
      nextPane,
      cancelDrawing: () => {
        setDrawing(null);
        return drawing !== null;
      },
    });
    if (isDone) event.preventDefault();
  };
  const drawAt = (at: Point, what: Drawing) => {
    const [id] = editor.add([drawnObject(what, at, null, { keep: false, id: editor.nextId() })]);
    if (what.kind === "text" && id) editor.type(id);
  };
  const onClip = (event: ClipboardEvent) => {
    const zone = event.target === document.body ? "canvas" : zoneOf(document.activeElement);
    if (zone === "field" || !event.clipboardData) return;
    event.preventDefault();
    if (event.type === "paste") paste(readClip(event.clipboardData));
    else if (event.type === "cut") cut(event.clipboardData, zone);
    else copy(event.clipboardData, zone);
  };
  const { readSelection } = editor;
  const latest = useRef({ onKeyDown, onClip, readSelection });
  useLayoutEffect(() => {
    latest.current = { onKeyDown, onClip, readSelection };
  });
  useEffect(() => {
    if (!active) return undefined;
    const key = (event: KeyboardEvent) => {
      latest.current.readSelection();
      latest.current.onKeyDown(event);
    };
    const clip = (event: ClipboardEvent) => {
      latest.current.readSelection();
      latest.current.onClip(event);
    };
    document.addEventListener("keydown", key);
    for (const type of ["copy", "cut", "paste"] as const) document.addEventListener(type, clip);
    return () => {
      document.removeEventListener("keydown", key);
      for (const type of ["copy", "cut", "paste"] as const) {
        document.removeEventListener(type, clip);
      }
    };
  }, [active]);
  useEffect(() => {
    if (active) canvas.current?.focus({ preventScroll: true });
  }, [active]);

  const onDrop = (event: React.DragEvent) => {
    const files = [...event.dataTransfer.files];
    event.preventDefault();
    event.stopPropagation();
    if (props.adding || files.length === 0) return;
    const deckFile = files.find(isPowerPoint);
    if (deckFile) return props.onOpenFile(deckFile);
    const target = event.target as Element;
    if (files.length > 1 || !target.closest(".canvas")) return void addPictureSlides(files);
    const into = target.closest<HTMLElement>("[data-object]")?.dataset["object"];
    const isPlace = slide?.objects.some((one) => one.id === into && one.kind === "picture");
    const sheet = canvas.current!.querySelector(".canvas-sheet")!.getBoundingClientRect();
    const at = { x: (event.clientX - sheet.left) / scale, y: (event.clientY - sheet.top) / scale };
    void insertPicture(files[0]!, isPlace ? into : undefined, isPlace ? undefined : at);
  };

  const position = doc.slides.findIndex(({ id }) => id === state.slide) + 1;
  const names = slide ? editor.chosen.map((object) => objectName(object, slide)) : [];
  const tools = { editor, style, actions };
  const look = { themes, churchTheme, pictures: props.pictures };
  const stopPlaying = useCallback(() => setPlaying(0), []);

  return (
    <div
      ref={root}
      className="slide-editor"
      hidden={!active}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
      // Words are moved by cutting them. A drag would change the page behind our back.
      onDragStart={(event) => event.preventDefault()}
    >
      <header className="editor-title">
        <button
          type="button"
          className="to-back"
          title={say.backHint}
          onClick={() => leave(props.onDone)}
        >
          <Icon name="before" />
          {en.back}
        </button>
        <Tool
          icon="undo"
          label={en.undo}
          keys={keysOf("Ctrl+Z")}
          disabled={!editor.canUndo}
          onPress={editor.undo}
        />
        <Tool
          icon="redo"
          label={say.redo}
          keys={keysOf("Ctrl+Y")}
          disabled={!editor.canRedo}
          onPress={editor.redo}
        />
        <input
          type="text"
          className="name"
          data-history=""
          maxLength={200}
          aria-label={en.slidesName}
          placeholder={en.slidesNameHint}
          value={doc.title}
          onFocus={() => editor.stopTyping()}
          onChange={(event) => {
            const title = event.target.value;
            editor.change((before) => ({ ...before, doc: { ...before.doc, title } }), "title");
          }}
        />
        <output>
          {props.adding ? en.addingPicture : saving.isKept && props.isSaved ? en.saved : en.saving}
        </output>
        {props.projector}
        {props.isLiveOlder && (
          <button
            type="button"
            title={say.updateHint}
            onClick={() => props.onUpdateLive(editor.now().doc)}
          >
            {say.updateLive}
          </button>
        )}
        <button
          type="button"
          disabled={isUnused(doc)}
          title={say.addHint}
          onClick={() => leave(props.onAddToService)}
        >
          {props.isInService ? say.showInService : en.addToService}
        </button>
        <button
          type="button"
          className="go"
          title={`${say.presentHint} (${keysOf("Shift+F5")})`}
          onClick={() => present("here")}
        >
          {say.present}
        </button>
      </header>
      {props.alerts}
      <main>
        <h1 className="spoken">{doc.title || en.newSlides}</h1>
        <div className="ribbon" data-pane="">
          <div role="tablist" aria-label={say.tools}>
            {tabs
              .filter((name) => name !== "format" || kind)
              .map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  id={`tab-${name}`}
                  aria-selected={shownTab === name}
                  aria-controls="tools"
                  tabIndex={shownTab === name ? 0 : -1}
                  data-context={name === "format"}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setTab(name)}
                  onKeyDown={(event) => {
                    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
                    if (!by) return;
                    const shown = tabs.filter((one) => one !== "format" || kind);
                    const next = shown[(shown.indexOf(name) + by + shown.length) % shown.length]!;
                    setTab(next);
                    document.querySelector<HTMLElement>(`#tab-${next}`)?.focus();
                  }}
                >
                  {name === "format" ? say.formatTabs[kind ?? "box"] : say.tabs[name]}
                </button>
              ))}
          </div>
          <div id="tools" className="tools" role="tabpanel" aria-labelledby={`tab-${shownTab}`}>
            {shownTab === "file" && (
              <FileTab
                onNew={props.onNew}
                onOpenFile={() => props.onOpenFile()}
                onSaveFile={() => props.onSaveFile(editor.now().doc)}
                onDelete={props.onDelete}
              />
            )}
            {shownTab === "home" && <HomeTab {...tools} look={look} />}
            {shownTab === "insert" && <InsertTab {...tools} />}
            {shownTab === "design" && <DesignTab {...tools} look={look} />}
            {shownTab === "transitions" && (
              <TransitionsTab {...tools} onPlay={() => setPlaying((times) => times + 1)} />
            )}
            {shownTab === "steps" && <StepsTab {...tools} />}
            {shownTab === "show" && <ShowTab {...tools} onPresent={present} />}
            {shownTab === "format" && <FormatTab {...tools} />}
          </div>
        </div>
        <div className="editor-body">
          <div className="slide-side" data-pane="">
            <SlideList
              editor={editor}
              liveSlide={props.liveSlide}
              onMenu={(at) => setMenu({ ...at, zone: "slides" })}
            />
          </div>
          <div className="canvas-side" data-pane="">
            <Canvas
              editor={editor}
              zoom={zoom}
              onZoom={setZoom}
              onScale={setScale}
              drawing={drawing}
              onDrawn={() => setDrawing(null)}
              onAskPicture={askPicture}
              onMenu={(at) => setMenu({ ...at, zone: "canvas" })}
              showSteps={shownTab === "steps"}
              area={canvas}
              onMissing={props.onMissing}
            />
            {playing > 0 && (
              <TransitionPreview key={playing} editor={editor} onDone={stopPlaying} />
            )}
            {drawing && <output className="draw-hint">{say.drawHint}</output>}
          </div>
          {pane === "objects" && <ObjectsPane editor={editor} onClose={() => setPane(null)} />}
          {pane === "steps" && <StepsPane editor={editor} onClose={() => setPane(null)} />}
          {hasNotes && (
            <textarea
              className="notes"
              data-pane=""
              data-history=""
              aria-label={say.notes}
              placeholder={say.notesHint}
              maxLength={50_000}
              value={slide?.notes ?? ""}
              onFocus={() => editor.stopTyping()}
              onChange={(event) => {
                const notes = event.target.value;
                editor.onSlide((one) => ({ ...one, notes }), `notes ${state.slide}`);
              }}
            />
          )}
        </div>
        <footer className="status">
          <output>{en.slideOf(position, doc.slides.length)}</output>
          {slide?.hidden && <span>{say.isHidden}</span>}
          <Tool
            named
            icon="notes"
            label={say.notes}
            on={hasNotes}
            onPress={() => setHasNotes(!hasNotes)}
          />
          <Tool icon="minus" label={say.zoomOut} onPress={() => changeZoom(-1)} />
          <input
            type="range"
            aria-label={say.zoom}
            min={Math.log2(0.1)}
            max={2}
            step="0.05"
            value={Math.log2(scale)}
            onChange={(event) => setZoom(2 ** Number(event.target.value))}
          />
          <Tool icon="plus" label={say.zoomIn} onPress={() => changeZoom(1)} />
          <output className="percent">{Math.round((scale / FULL_SIZE) * 100)}%</output>
          <Tool icon="fit" label={say.fitSlide} on={zoom === null} onPress={() => setZoom(null)} />
        </footer>
        <p id="canvas-help" className="spoken">
          {say.canvasHelp}
        </p>
        <output className="spoken" aria-live="polite">
          {names.length > 0 ? say.chosen(names) : say.nothingChosen(slide ? slideName(slide) : "")}
        </output>
      </main>
      {menu && (
        <ContextMenu
          key={`${menu.x} ${menu.y}`}
          {...{ editor, actions }}
          place={menu}
          onClose={() => {
            setMenu(null);
            if (document.activeElement === document.body) canvas.current?.focus();
          }}
        />
      )}
      <input
        ref={picker}
        type="file"
        hidden
        accept={pictureFiles}
        data-testid="picture-file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void insertPicture(file, pickFor.current);
        }}
      />
      <input
        ref={backgroundPicker}
        type="file"
        hidden
        accept={stillPictures}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void setBackground(file);
        }}
      />
      <input
        ref={slidePicker}
        type="file"
        hidden
        multiple
        accept={pictureFiles}
        data-testid="slide-files"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          void addPictureSlides(files);
        }}
      />
    </div>
  );
}

function useThrottled(onChange: (doc: Presentation) => void) {
  const publish = useRef(onChange);
  const waiting = useRef<Presentation | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [isKept, setIsKept] = useState(true);
  useEffect(() => {
    publish.current = onChange;
  });
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    const doc = waiting.current;
    waiting.current = null;
    if (!doc) return;
    setIsKept(true);
    publish.current(doc);
  }, []);
  const keep = useCallback(
    (doc: Presentation) => {
      if (!waiting.current) setIsKept(false);
      waiting.current = doc;
      timer.current ??= setTimeout(flush, SAVE_EVERY);
    },
    [flush],
  );
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);
  return { keep, flush, isKept };
}
