import { useEffect, useMemo, useRef, useState } from "react";
import { currentSlide, songSlides, themes } from "@bth/core";
import type { Deck, LiveCommand, Song, Theme } from "@bth/core";
import type {
  OperatorBridge,
  ProjectorChoice,
  ProjectorStatus,
  SongSettings,
  StorageProblem,
} from "@bth/protocol";
import { en, Mark, Screen, useLiveState } from "@bth/ui";
import { emptySong } from "./editSong";
import { Library } from "./Library";
import { liveStatus } from "./liveStatus";
import { ProjectorPicker } from "./ProjectorPicker";
import { SettingsPanel } from "./SettingsPanel";
import { commandForKey, createBounceFilter } from "./shortcuts";
import { SongEditor } from "./SongEditor";
import { songNumbers } from "./songNumbers";
import { textToSlides } from "./textToSlides";
import { useLook } from "./useLook";

const storageMessages: Record<StorageProblem, string> = {
  damaged: en.storageDamaged,
  newer: en.storageNewer,
  unavailable: en.storageUnavailable,
  notSaving: en.storageNotSaving,
};

const isBounce = createBounceFilter();

interface AppProps {
  bridge: OperatorBridge;
  savedDraft: string;
  savedProjector: ProjectorStatus;
  savedSettings: SongSettings;
  profiles: { id: string; name: string }[];
  savedStorageProblem: StorageProblem | null;
}

type View = "songs" | "text" | "edit" | "settings";

interface Notice {
  text: string;
  undo?: () => void;
}

export function App({ bridge, profiles, savedDraft, ...saved }: AppProps) {
  const live = useLiveState(bridge);
  const [projector, setProjector] = useState(saved.savedProjector);
  const [storageProblem, setStorageProblem] = useState(saved.savedStorageProblem);
  const [draft, setDraft] = useState(savedDraft);
  const [selected, setSelected] = useState(0);
  const [look, setLook] = useLook();
  const [problem, setProblem] = useState<string | null>(null);

  const [view, setView] = useState<View>(savedDraft.trim() === "" ? "songs" : "text");
  const [isText, setIsText] = useState(view === "text");
  const [song, setSong] = useState<Song | null>(null);
  const [edited, setEdited] = useState<Song | null>(null);
  const [songsVersion, setSongsVersion] = useState(0);
  const [settings, setSettings] = useState(saved.savedSettings);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [query, setQuery] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);
  const lastOpened = useRef("");

  const shownSong = view === "edit" ? edited : isText ? null : song;
  const deck = useMemo((): Deck => {
    const theme: Theme = { ...themes[settings.theme] };
    if (settings.font) theme.font = settings.font;
    if (shownSong) {
      const { id, title } = shownSong;
      const slides = songSlides(shownSong, { theme, lines: settings.lines });
      return { itemId: id, kind: "song", title, slides };
    }
    const slides = isText ? textToSlides(draft, theme) : [];
    return { itemId: "text", kind: "text", title: "", slides };
  }, [shownSong, isText, draft, settings]);
  const { slides } = deck;
  const index = Math.min(selected, Math.max(slides.length - 1, 0));

  useEffect(() => bridge.onProjector(setProjector), [bridge]);
  useEffect(() => bridge.onStorageProblem(setStorageProblem), [bridge]);

  const send = (command: LiveCommand) => {
    bridge.send(command).then(
      () => setProblem(null),
      () => setProblem(en.couldNotShow),
    );
  };
  const goLive = (from = index) => {
    if (slides.length > 0) send({ type: "goLive", index: from, deck });
  };
  const fail = (text: string) => () => setProblem(text);

  const openSong = (id: string) => {
    lastOpened.current = id;
    bridge.getSong(id).then((found) => {
      // Another song may have been chosen while this one was on its way.
      if (!found || lastOpened.current !== id) return;
      setSong(found);
      setIsText(false);
      setSelected(0);
      setProblem(null);
    }, fail(en.couldNotOpenSong));
  };
  const edit = (start: Song) => {
    setEdited(start);
    setSelected(0);
    setView("edit");
  };
  const leaveEditor = (next: Song | null) => {
    setSong(next);
    setEdited(null);
    setView("songs");
    setIsText(false);
    setProblem(null);
    setSongsVersion((version) => version + 1);
  };
  const saveSong = (changed: Song) => {
    bridge.saveSong(changed).then(leaveEditor, fail(en.couldNotSaveSong));
  };
  const deleteSong = (gone: Song) => {
    bridge.deleteSong(gone.id).then(() => {
      leaveEditor(null);
      const undo = () => {
        bridge.restoreSong(gone.id).then(() => {
          leaveEditor(gone);
          setNotice(null);
        }, fail(en.couldNotOpenSong));
      };
      setNotice({ text: en.songDeleted(gone.title), undo });
    }, fail(en.couldNotOpenSong));
  };
  const changeSettings = (next: SongSettings) => {
    setSettings(next);
    bridge.saveSongSettings(next).then(
      () => setSongsVersion((version) => version + 1),
      () => setStorageProblem("notSaving"),
    );
  };
  const importSongs = () => {
    bridge.importSongs().then((report) => {
      if (!report) return;
      setNotice({ text: en.imported(report.added, report.skipped, report.failed) });
      setSongsVersion((version) => version + 1);
    }, fail(en.couldNotImport));
  };
  const exportSongs = () => {
    bridge.exportSongs().then((count) => {
      if (count !== null) setNotice({ text: en.exported(count) });
    }, fail(en.couldNotExport));
  };
  const choose = (choice: ProjectorChoice | null) => {
    bridge.chooseProjector(choice).then(
      () => setProblem(null),
      () => setProblem(en.couldNotChoose),
    );
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const isTextField = target?.closest("textarea, input, select:open") != null;
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      const wantsSearch = hasModifier
        ? event.key.toLowerCase() === "f" && !event.altKey
        : event.key === "/" && !isTextField;
      if (wantsSearch && view !== "edit") {
        event.preventDefault();
        if (view === "settings") setView("songs");
        searchBox.current?.select();
        return;
      }
      if (target?.closest("select") && !isTextField && !hasModifier) {
        // On a closed list these open it or leave it. Any other key would change the projector.
        if ([" ", "Enter", "Tab"].includes(event.key)) return;
        if (event.key.length === 1 || event.key === "Home" || event.key === "End") {
          event.preventDefault();
        }
      }
      const type = commandForKey(event.key, { isTextField, hasModifier });
      if (type) {
        // Also stops Space from pressing the button that was clicked last.
        event.preventDefault();
        // A held key must not flash the screen or race through slides.
        if (!isBounce(event.key, event.timeStamp) && !event.repeat) send({ type });
      } else if (event.key === "Enter" && !isTextField && !hasModifier) {
        const button = target?.closest("button");
        const isChosenSlide = button?.matches("ol [aria-pressed=true]");
        if (button && !isChosenSlide && !event.repeat) return;
        event.preventDefault();
        if (!event.repeat) goLive();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const onScreen = live && currentSlide(live);
  const reaching = projector.output === "on" && onScreen !== null;
  const isDeckLive = live?.deck?.itemId === deck.itemId && deck.itemId !== "";
  const otherLook = look === "service" ? "daylight" : "service";
  const toggles = [
    { type: "black", label: en.black, shortcut: "B", on: live?.cover === "black" },
    { type: "clear", label: en.clear, shortcut: "C", on: live?.textHidden === true },
    { type: "logo", label: en.logo, shortcut: "L", on: live?.cover === "logo" },
  ] as const;

  return (
    <div className="app">
      <header>
        <Mark small />
        <h1>{en.appName}</h1>
        <button type="button" className="quiet" onClick={() => setLook(otherLook)}>
          {otherLook === "daylight" ? en.daylightLook : en.serviceLook}
        </button>
        <ProjectorPicker status={projector} onChoose={choose} />
      </header>

      <main>
        <div className="alerts">
          {storageProblem && <p role="alert">{storageMessages[storageProblem]}</p>}
          {projector.output === "disconnected" && <p role="alert">{en.projectorDisconnected}</p>}
          {projector.output === "blocked" && <p role="alert">{en.projectorBlocked}</p>}
          {problem && <p role="alert">{problem}</p>}
          {notice && (
            <div className="notice">
              <output>{notice.text}</output>
              {notice.undo && (
                <button type="button" onClick={notice.undo}>
                  {en.undo}
                </button>
              )}
              <button type="button" className="quiet" onClick={() => setNotice(null)}>
                {en.close}
              </button>
            </div>
          )}
        </div>

        <section className="library">
          {view === "edit" && edited ? (
            <SongEditor
              song={edited}
              onChange={setEdited}
              onSave={saveSong}
              onCancel={() => leaveEditor(song)}
              onDelete={() => song && deleteSong(song)}
            />
          ) : (
            <>
              <Library
                bridge={bridge}
                inputRef={searchBox}
                query={query}
                onQuery={setQuery}
                openId={isText ? null : (song?.id ?? null)}
                version={songsVersion}
                showResults={view === "songs"}
                onSearch={() => setView("songs")}
                onOpen={openSong}
                onGoLive={() => goLive()}
                onMoveSlide={(type) => send({ type })}
                onProblem={fail(en.couldNotOpenSong)}
              />
              {view === "text" && (
                <div className="quick-text">
                  <label htmlFor="draft">{en.textToShow}</label>
                  <textarea
                    id="draft"
                    aria-describedby="draft-hint"
                    value={draft}
                    onChange={(event) => {
                      setDraft(event.target.value);
                      bridge
                        .saveDraft(event.target.value)
                        .catch(() => setStorageProblem("notSaving"));
                    }}
                  />
                  <small id="draft-hint">{en.textHint}</small>
                </div>
              )}
              {view === "settings" && (
                <SettingsPanel
                  settings={settings}
                  profiles={profiles}
                  onChange={changeSettings}
                  onImport={importSongs}
                  onExport={exportSongs}
                />
              )}
              <nav>
                <button type="button" className="new" onClick={() => edit(emptySong)}>
                  {en.newSong}
                </button>
                {(["songs", "text", "settings"] as const).map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={view === name}
                    onClick={() => {
                      setView(name);
                      if (name === "text") {
                        setIsText(true);
                        setSelected(0);
                      }
                    }}
                  >
                    {{ songs: en.songs, text: en.quickText, settings: en.settings }[name]}
                  </button>
                ))}
              </nav>
            </>
          )}
        </section>

        <section className="stage">
          <figure data-testid="preview">
            <figcaption>
              <strong>{en.preview}</strong>
              <span>{en.previewHint}</span>
            </figcaption>
            <div className="frame">
              {slides[index] ? <Screen slide={slides[index]} /> : <p>{en.previewEmpty}</p>}
            </div>
          </figure>
          <figure data-testid="live" className="live" data-reaching={reaching}>
            <figcaption>
              <strong>{en.live}</strong>
              <output>{liveStatus(live, projector)}</output>
            </figcaption>
            <div className="frame">
              {live && (onScreen || live.cover !== "none") ? (
                <Screen slide={onScreen} cover={live.cover} textHidden={live.textHidden} />
              ) : (
                <p>{en.liveEmpty}</p>
              )}
            </div>
          </figure>

          {shownSong && (
            <div className="deck-title">
              <h2>{shownSong.title || en.newSong}</h2>
              <span>
                {[shownSong.author, songNumbers(shownSong.numbers)].filter(Boolean).join(" · ")}
              </span>
              {view !== "edit" && (
                <button type="button" className="quiet" onClick={() => edit(shownSong)}>
                  {en.editSong}
                </button>
              )}
            </div>
          )}

          <ol aria-label={en.slides}>
            {slides.map((slide, position) => {
              const isLive =
                isDeckLive && onScreen?.id === slide.id && onScreen.text === slide.text;
              return (
                <li key={slide.id}>
                  <button
                    type="button"
                    aria-pressed={position === index}
                    data-live={isLive}
                    onClick={() => setSelected(position)}
                    onDoubleClick={() => goLive(position)}
                  >
                    <b aria-hidden="true">{position + 1}</b>
                    <i className="spoken">{en.slide(position + 1, isLive)}</i>
                    <span>
                      {slide.section && <em>{en.section(slide.section)}</em>}
                      {slide.text}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      <footer>
        <div>
          <button type="button" onClick={() => send({ type: "previous" })}>
            {en.previous}
            <kbd aria-hidden="true">←</kbd>
          </button>
          <button
            type="button"
            className="go"
            disabled={slides.length === 0}
            onClick={() => goLive()}
          >
            {en.goLive}
          </button>
          <button type="button" onClick={() => send({ type: "next" })}>
            {en.next}
            <kbd aria-hidden="true">→</kbd>
          </button>
        </div>
        <div>
          {toggles.map(({ type, label, shortcut, on }) => (
            <button key={type} type="button" aria-pressed={on} onClick={() => send({ type })}>
              {label}
              <kbd aria-hidden="true">{shortcut}</kbd>
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}
