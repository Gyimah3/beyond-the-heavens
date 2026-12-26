import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import {
  byLanguage,
  addToService,
  builtInThemes,
  changeItem,
  chapterItemId,
  chapterSlides,
  currentSlide,
  designOf,
  findDesign,
  findTheme,
  FRONT,
  isUnused,
  hymnalsOf,
  itemAfter,
  nameForDay,
  serviceAgain,
  withoutContent,
  plainLook,
  presentationItemId,
  presentationSlides,
  removeItem,
  showsContent,
  slideName,
  songSlides,
} from "@bth/core";
import type {
  BibleChapter,
  BibleInfo,
  Deck,
  LiveCommand,
  Missing,
  Picture,
  Presentation,
  Service,
  ServiceContent,
  ServiceItem,
  ServiceSummary,
  Slide,
  Song,
  Theme,
} from "@bth/core";
import type {
  ChurchProfile,
  OperatorBridge,
  ProjectorChoice,
  ProjectorStatus,
  ScreensStatus,
  SongSettings,
  StorageProblem,
} from "@bth/protocol";
import { flushSync } from "react-dom";
import { en, Mark, OutputScreen, Screen, useLiveState } from "@bth/ui";
import { emptySong } from "./editSong";
import { Home } from "./Home";
import type { Task } from "./Home";
import { Library } from "./Library";
import type { Only } from "./useFound";
import { isUnseen, liveStatus } from "./liveStatus";
import type { KeepPicture } from "./lessonMedia";
import { LookEditor, withPicture } from "./LookEditor";
import { LooksPanel } from "./LooksPanel";
import type { Scope } from "./LooksPanel";
import { verseId } from "./mergeResults";
import { FindProjector } from "./FindProjector";
import { ProjectorPicker } from "./ProjectorPicker";
import { readPicture } from "./readPicture";
import { RecentSongs } from "./RecentSongs";
import { ServiceList } from "./ServiceList";
import { partName, ServicePanel } from "./ServicePanel";
import { Children, firstChildrenState } from "./Children";
import { SettingsPanel } from "./SettingsPanel";
import { commandForKey, createBounceFilter } from "./shortcuts";
import { PresenterView } from "./slides/PresenterView";
import { FileReport } from "./slides/FileReport";
import { Gallery } from "./slides/Gallery";
import { askForPowerPoint, openPowerPoint, sayFileProblem } from "./slides/openPowerPoint";
import { isPowerPoint } from "./slides/pictureFiles";
import { SlideEditor } from "./slides/SlideEditor";
import type { ShortcutCommand } from "./shortcuts";
import { SongEditor } from "./SongEditor";
import { songNumbers } from "./songNumbers";
import { textToSlides } from "./textToSlides";
import { useOwnLessons } from "./useOwnLessons";
import { CardsIcon } from "./CardsIcon";
import { LARGEST_CARDS, useCardSize } from "./useCardSize";
import { useLook } from "./useLook";
import { useScreens } from "./useScreens";
import { ScreensPanel } from "./ScreensPanel";
import { useReducedMotion } from "./useReducedMotion";
import { useSaving } from "./useSaving";
import { useService } from "./useService";
import { Welcome } from "./Welcome";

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
  savedScreens: ScreensStatus;
  savedSettings: SongSettings;
  profiles: ChurchProfile[];
  bibles: BibleInfo[];
  savedService: Service | null;
  savedThemes: Theme[];
  savedPictures: Picture[];
  savedStorageProblem: StorageProblem | null;
  /** Something is live, or was when the app ended by accident. Nothing may stand in the way. */
  opensInService: boolean;
}

type Place = "welcome" | "home" | "settings" | "worship" | "children";

type View =
  "service" | "songs" | "text" | "edit" | "slides" | "begin" | "looks" | "settings" | "screens";

/** What is in the Preview, unless a text or a song is being written. */
type Opened =
  | { kind: "song"; song: Song }
  | { kind: "bible"; chapter: BibleChapter }
  | { kind: "slides"; presentation: Presentation }
  /** A message that is kept in the service. */
  | { kind: "message"; id: string; text: string };

/** A second quick press of Enter must not show something to the church by surprise. */
const SETTLE_TIME = 700;
/** After this, a double click must not show something to the church by surprise. */
const LONGEST_WAIT = 2000;

interface Notice {
  text: string;
  undo?: () => void;
  /** Something else that can be done now. */
  action?: { label: string; run: () => void };
  /** A change of the open service. Its Undo leads back to the change before it. */
  isServiceChange?: boolean;
}

export function App({ bridge, profiles, savedDraft, ...saved }: AppProps) {
  const live = useLiveState(bridge);
  const [children, setChildren] = useState(firstChildrenState);
  const [place, setPlace] = useState<Place>(() => {
    if (saved.opensInService) return "worship";
    // Answers cannot be kept while the data file is not usable, so do not ask each time.
    return saved.savedSettings.welcomed || saved.savedStorageProblem ? "home" : "welcome";
  });
  /** A child plays now, and must not reach the church screen or anything else. */
  const isChildAlone = place === "children" && children.page.kind === "play";
  /** When Enter last did something else, so that a second press does not go live. */
  const enterUsed = useRef(-Infinity);
  const [projector, setProjector] = useState(saved.savedProjector);
  const [storageProblem, setStorageProblem] = useState(saved.savedStorageProblem);
  const [draft, setDraft] = useState(savedDraft);
  const [selected, setSelected] = useState(0);
  const [appLook, setAppLook] = useLook();
  const [cardSize, setCardSize] = useCardSize();
  const [problem, setProblem] = useState<string | null>(null);
  const [isFindingProjector, setIsFindingProjector] = useState(false);
  const screens = useScreens(bridge, saved.savedScreens, () => setProblem(en.couldNotSetScreens));

  const [view, setView] = useState<View>(() => {
    if (saved.savedService) return "service";
    return savedDraft.trim() === "" ? "songs" : "text";
  });
  const [isText, setIsText] = useState(view === "text");
  const [opened, setOpened] = useState<Opened | null>(null);
  const song = opened?.kind === "song" ? opened.song : null;
  const chapter = opened?.kind === "bible" ? opened.chapter : null;
  const presentation = opened?.kind === "slides" ? opened.presentation : null;
  const message = opened?.kind === "message" ? opened : null;
  const [openVerse, setOpenVerse] = useState("");
  /** What was asked for, such as John 3:16–18. Without a verse it is the whole chapter. */
  const [asked, setAsked] = useState<{ verse?: number; title?: string }>({});
  const [listing, setListing] = useState(false);
  const [listVersion, setListVersion] = useState(0);
  const [only, setOnly] = useState<Only>("all");
  const [edited, setEdited] = useState<Song | null>(null);
  /** The song as it was before editing. */
  const editedFrom = useRef<Song | null>(null);
  const [songsVersion, setSongsVersion] = useState(0);
  const [settings, setSettings] = useState(saved.savedSettings);
  const latestSettings = useRef(settings);
  const bibles = useMemo(
    () => byLanguage(saved.bibles, settings.languages),
    [saved.bibles, settings.languages],
  );
  /** The part that went live, because two parts can show the same hymn. */
  const [sentFrom, setSentFrom] = useState<{ part: string; itemId: string } | null>(null);
  /** A part that was double clicked goes live when it is open, unless that takes too long. */
  const wantsLive = useRef<{ part: string; until: number } | null>(null);
  /** Where someone was before editing a song. */
  const editedIn = useRef<View>("songs");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [query, setQuery] = useState("");
  const [themes, setThemes] = useState(saved.savedThemes);
  const [pictures, setPictures] = useState(saved.savedPictures);
  const [styled, setStyled] = useState<Theme | null>(null);
  const [scope, setScope] = useState<Scope>("church");
  const [adding, setAdding] = useState(false);
  const [lost, setLost] = useState<string[]>([]);
  const still = useReducedMotion();
  const searchBox = useRef<HTMLInputElement>(null);
  const lastOpened = useRef("");
  const slideList = useRef<HTMLOListElement>(null);
  /** The presenter view covers everything else while someone speaks. */
  const [presenting, setPresenting] = useState(false);
  /** What a file had that could not be taken over. */
  const [leftOut, setLeftOut] = useState<Missing[]>([]);
  /** Goes back to where someone was before the gallery. */
  const leaveGallery = useRef(() => {});
  /** The slides that were begun last, and what was open before them. */
  const begun = useRef<{ id: string; before: Opened | null } | null>(null);
  /** The slides as the church got them last. */
  const [shown, setShown] = useState<Presentation | null>(null);

  const shownSong = view === "edit" ? edited : isText ? null : song;
  const shownSlides = view === "edit" || isText ? null : presentation;
  const shownChapter = view === "edit" || isText ? null : chapter;
  const deck = useMemo((): Deck => {
    const look =
      styled?.look ?? findTheme(themes, (shownSong ?? shownSlides)?.theme, settings.theme).look;
    if (shownSong) {
      const { id, title } = shownSong;
      const slides = songSlides(shownSong, { look, lines: settings.lines });
      return { itemId: id, kind: "song", title, slides };
    }
    if (shownSlides) {
      const { id, title } = shownSlides;
      const design = styled ? designOf(styled) : findDesign(shownSlides, themes, settings.theme);
      const made = presentationSlides(shownSlides, design);
      return { itemId: presentationItemId(id), kind: "slides", title, slides: made };
    }
    if (shownChapter) {
      const { bible, book, chapter: number, title } = shownChapter;
      const itemId = chapterItemId(bible, book, number);
      return { itemId, kind: "bible", title, slides: chapterSlides(shownChapter, look) };
    }
    if (message && !isText && view !== "edit") {
      const partSlides = textToSlides(message.text, look);
      return { itemId: `part:${message.id}`, kind: "text", title: "", slides: partSlides };
    }
    const slides = isText ? textToSlides(draft, look) : [];
    return { itemId: "text", kind: "text", title: "", slides };
  }, [
    shownSong,
    shownSlides,
    shownChapter,
    message,
    view,
    isText,
    draft,
    settings,
    themes,
    styled,
  ]);
  const { slides } = deck;
  const index = Math.min(selected, Math.max(slides.length - 1, 0));
  const own = song ?? presentation;
  const lookScope = isText || !own ? "church" : scope;
  const chosenTheme = findTheme(
    themes,
    lookScope === "song" ? own?.theme : undefined,
    settings.theme,
  );
  const sample: Slide = { id: "sample", text: en.sample, look: (styled ?? chosenTheme).look };
  const previewed = slides[index] ?? (view === "looks" ? sample : null);

  useEffect(() => bridge.onProjector(setProjector), [bridge]);
  useEffect(() => bridge.onStorageProblem(setStorageProblem), [bridge]);

  const send = (command: LiveCommand) => {
    bridge.send(command).then(
      () => setProblem(null),
      () => setProblem(en.couldNotShow),
    );
  };
  const press = (type: ShortcutCommand) => {
    send(type === "logo" && settings.logo ? { type, picture: settings.logo } : { type });
  };
  const lastLive = useRef<string>(undefined);
  const goLive = (from = index) => {
    if (slides.length === 0) return;
    wantsLive.current = null;
    const isPart = currentItem !== undefined && isItemOpen(currentItem);
    setSentFrom(isPart ? { part: currentItem.id, itemId: deck.itemId } : null);
    setNotice((before) => (before?.action ? null : before));
    // On a slow computer the next slide can be live before this window has seen this one.
    lastLive.current = slides[from]?.id;
    send({ type: "goLive", index: from, deck });
    setShown(presentation);
  };
  const deckOf = (of: Presentation): Deck => ({
    itemId: presentationItemId(of.id),
    kind: "slides",
    title: of.title,
    slides: presentationSlides(of, findDesign(of, themes, settings.theme)),
  });
  /** What the presenter sees is what is live, so both begin together. */
  const present = (of: Presentation, from: number) => {
    send({ type: "goLive", index: from, deck: deckOf(of) });
    setShown(of);
    setPresenting(true);
  };
  const fail = (text: string) => () => setProblem(text);

  const openSong = (id: string) => {
    lastOpened.current = id;
    bridge.getSong(id).then((found) => {
      // Another song may have been chosen while this one was on its way.
      if (lastOpened.current !== id) return;
      if (!found) {
        setProblem(en.songIsGone);
        return;
      }
      setOpened({ kind: "song", song: found });
      setIsText(false);
      setSelected(0);
      setProblem(null);
    }, fail(en.couldNotOpenSong));
  };
  const openChapter = (
    bible: string,
    book: string,
    number: number,
    from?: number,
    title?: string,
  ) => {
    const verse = from ?? 1;
    const wanted = `${bible}:${book}.${number}.${verse}`;
    lastOpened.current = wanted;
    bridge.getChapter(bible, book, number).then((found) => {
      if (lastOpened.current !== wanted) return;
      if (!found) {
        setProblem(en.couldNotOpenChapter);
        return;
      }
      setOpened({ kind: "bible", chapter: found });
      setAsked({ ...(from && { verse: from }), ...(title && { title }) });
      setIsText(false);
      setOpenVerse(verseId({ book, chapter: number, verse }));
      // Looked up in the slides, because a long verse has more than one.
      const position = chapterSlides(found, plainLook).findIndex(
        ({ id }) => parseInt(id, 10) >= verse,
      );
      setSelected(Math.max(position, 0));
      setProblem(null);
    }, fail(en.couldNotOpenSong));
  };
  const slidesSaving = useSaving(bridge.savePresentation, () => setStorageProblem("notSaving"));
  const changeSlides = (next: Presentation) => {
    setOpened({ kind: "slides", presentation: next });
    slidesSaving.keep(next);
  };
  const showSlides = (next: Presentation) => {
    setOpened({ kind: "slides", presentation: next });
    setIsText(false);
    setSelected(0);
    setProblem(null);
  };
  const openSlides = (id: string) => {
    lastOpened.current = id;
    bridge.getPresentation(id).then((found) => {
      if (lastOpened.current !== id) return;
      if (found) showSlides(found);
      else setProblem(en.couldNotOpenSlides);
    }, fail(en.couldNotOpenSlides));
  };
  const chooseTemplate = () => {
    const back = { place, view: view === "begin" ? "songs" : view };
    leaveGallery.current = () => {
      setPlace(back.place);
      setView(back.view);
    };
    setView("begin");
  };
  const openFile = async (file?: File) => {
    const chosen = file ?? (await askForPowerPoint());
    if (!chosen || adding) return;
    setAdding(true);
    setProblem(null);
    const known = new Set(pictures.map(({ id }) => id));
    try {
      const { presentation: next, missing } = await openPowerPoint(chosen, async (part) => {
        const { about, source } = await readPicture(part);
        // A part of a file has no place on the disk that the app could read it from.
        const bytes = source instanceof File ? new Uint8Array(await source.arrayBuffer()) : source;
        const picture = await bridge.addPicture(about, bytes);
        // It belongs to these slides and not to the backgrounds.
        if (!known.has(picture.id)) await bridge.removePicture(picture.id);
        return picture;
      });
      setPlace("worship");
      beginSlides(next);
      setLeftOut(missing);
    } catch (error) {
      console.error("Could not open a PowerPoint file", error);
      setProblem(sayFileProblem(error));
    } finally {
      setAdding(false);
    }
  };
  const saveFile = async (of: Presentation) => {
    if (adding) return;
    setNotice({ text: en.slideEditor.savingFile });
    try {
      const { savePowerPoint } = await import("./slides/savePowerPoint");
      const design = findDesign(of, themes, settings.theme);
      const { bytes, hasStills } = await savePowerPoint(of, design, bridge.readPicture);
      const isSaved = await bridge.saveSlideFile({ name: nameOfSlides(of), bytes });
      const { fileSaved, fileSavedStill } = en.slideEditor;
      setNotice(isSaved ? { text: hasStills ? fileSavedStill : fileSaved } : null);
    } catch (error) {
      console.error("Could not save a PowerPoint file", error);
      setNotice(null);
      setProblem(en.slideEditor.fileNotSaved);
    }
  };
  const beginSlides = (next: Presentation) => {
    dropUnused();
    begun.current = { id: next.id, before: opened };
    if (!isUnused(next)) slidesSaving.keep(next);
    lastOpened.current = next.id;
    showSlides(next);
    setView("slides");
  };
  /** Slides that someone only looked into must not stay behind, neither listed nor in the preview. */
  const dropUnused = (now = presentation) => {
    if (!now || now.id !== begun.current?.id || !isUnused(now)) return;
    setOpened(begun.current.before);
    bridge.deletePresentation(now.id).catch(fail(en.couldNotOpenSlides));
  };
  const deleteAllSlides = () => {
    if (!presentation) return;
    const gone = presentation;
    bridge.deletePresentation(gone.id).then(() => {
      setOpened(null);
      setView("songs");
      setSongsVersion((version) => version + 1);
      const undo = () => {
        bridge.restorePresentation(gone.id).then(() => {
          setSongsVersion((version) => version + 1);
          setNotice(null);
        }, fail(en.couldNotOpenSlides));
      };
      setNotice({ text: en.wasDeleted(nameOfSlides(gone)), undo });
    }, fail(en.couldNotOpenSlides));
  };
  const edit = (start: Song) => {
    editedFrom.current = start;
    editedIn.current = view;
    setEdited(start);
    setSelected(0);
    setView("edit");
  };
  const showText = () => {
    setView("text");
    // Without words there is nothing to show, so what was ready stays ready.
    if (draft.trim() === "" && opened) return;
    setIsText(true);
    setSelected(0);
  };
  const enterWorship = () => {
    setPlace("worship");
  };
  /** Work that is not saved comes first: it is shown again instead of being thrown away. */
  const startFromHome = (begin: () => void) => {
    enterWorship();
    const isChanged = view === "edit" && edited !== editedFrom.current;
    if (isChanged || (styled && !themes.includes(styled))) {
      setNotice({ text: en.finishFirst });
      return;
    }
    setEdited(null);
    setStyled(null);
    begin();
  };
  const startTask = (task: Task) => {
    if (task === "worship") return enterWorship();
    const openBible = () => {
      flushSync(() => {
        setView("songs");
        setOnly("bible");
        setQuery("");
      });
      searchBox.current?.focus();
    };
    const begin = {
      service: () => setView("service"),
      bible: openBible,
      text: showText,
      slides: chooseTemplate,
      song: () => edit(emptySong),
      looks: () => setView("looks"),
    };
    startFromHome(begin[task]);
  };
  const openRecent = (id: string) => {
    setView("songs");
    openSong(id);
  };
  const leaveEditor = (next: Song | null) => {
    if (next) setOpened({ kind: "song", song: next });
    else if (song) setOpened(null);
    setEdited(null);
    setView(next && editedIn.current === "service" ? "service" : "songs");
    setIsText(false);
    setProblem(null);
    setSongsVersion((version) => version + 1);
  };
  /** The church keeps the old words until the operator says so. */
  const offerLiveUpdate = (kept: Song) => {
    if (live?.deck?.itemId !== kept.id) return;
    const { look } = findTheme(themes, kept.theme, settings.theme);
    const made = songSlides(kept, { look, lines: settings.lines });
    const textOf = (all: Slide[]) => JSON.stringify(all.map(({ text }) => text));
    if (textOf(made) === textOf(live.deck.slides)) return;
    const newDeck: Deck = { itemId: kept.id, kind: "song", title: kept.title, slides: made };
    const run = () => {
      send({ type: "update", deck: newDeck });
      setNotice(null);
    };
    setNotice({ text: en.liveHasOldWords, action: { label: en.updateLiveWords, run } });
  };
  const saveSong = (changed: Song) => {
    bridge.saveSong(changed).then((kept) => {
      leaveEditor(kept);
      const { id, title } = kept;
      const isIn = (content: ServiceContent | null) =>
        content?.kind === "song" && content.song === id && content.title !== title;
      if (service?.items.some(({ content }) => isIn(content))) {
        order.change((before) => ({
          ...before,
          items: before.items.map((item) =>
            isIn(item.content) ? { ...item, content: { kind: "song", song: id, title } } : item,
          ),
        }));
      }
      offerLiveUpdate(kept);
    }, fail(en.couldNotSaveSong));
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
  const changeSettings = (part: Partial<SongSettings>) => {
    // Adding a logo takes a moment. Anything typed meanwhile must not be lost.
    const next = { ...latestSettings.current, ...part };
    latestSettings.current = next;
    setSettings(next);
    bridge.saveSongSettings(next).then(
      () => setSongsVersion((version) => version + 1),
      () => setStorageProblem("notSaving"),
    );
  };
  const { service, current, ...order } = useService(
    bridge,
    saved.savedService,
    (id) => changeSettings({ service: id }),
    () => setStorageProblem("notSaving"),
  );
  const ours = useOwnLessons(
    bridge,
    () => setStorageProblem("notSaving"),
    fail(en.couldNotOpenLessons),
  );
  const ownProfile = profiles.find(({ id }) => id === settings.profile);
  const hymnals = ownProfile ? hymnalsOf(ownProfile, settings.country, settings.languages) : [];
  const ownHymnal = hymnals[0];
  const currentItem = service?.items.find(({ id }) => id === current);
  const isItemOpen = ({ id, content }: ServiceItem) =>
    view === "service" &&
    id === current &&
    (deck.itemId === `part:${id}` || showsContent(content, deck.itemId));
  const openItem = (item: ServiceItem, isChanged = false) => {
    // The second click of a double click must not empty the Preview again.
    if (!isChanged && isItemOpen(item)) return;
    wantsLive.current = null;
    order.setCurrent(item.id);
    // At once, so that Enter cannot show what was open before.
    lastOpened.current = `part:${item.id}`;
    setListing(false);
    setView("service");
    setIsText(false);
    setOpened(null);
    setSelected(0);
    setProblem(null);
    const { content } = item;
    if (content?.kind === "song") openSong(content.song);
    if (content?.kind === "slides") openSlides(content.slides);
    if (content?.kind === "text") setOpened({ kind: "message", id: item.id, text: content.text });
    if (content?.kind === "bible") {
      const { book, chapter: number, verse, title } = content;
      const isHere = bibles.some(({ id }) => id === content.bible);
      openChapter(isHere ? content.bible : settings.bible, book, number, verse, title);
    }
  };
  const goLiveWith = (item: ServiceItem) => {
    if (isItemOpen(item) && slides.length > 0) goLive();
    else wantsLive.current = { part: item.id, until: performance.now() + LONGEST_WAIT };
  };
  const goLiveWhenOpen = useEffectEvent(() => {
    const wanted = wantsLive.current;
    if (!wanted || !currentItem || currentItem.id !== wanted.part) return;
    if (!isItemOpen(currentItem) || slides.length === 0) return;
    if (performance.now() < wanted.until) goLive();
    wantsLive.current = null;
  });
  // eslint-disable-next-line react/exhaustive-effect-dependencies -- when something is opened
  useEffect(() => goLiveWhenOpen(), [deck]);
  const noteServiceChange = (text: string, undoIt: () => void) => {
    setNotice((before) => {
      const undo = () => {
        undoIt();
        setNotice(before?.isServiceChange ? before : null);
      };
      return { text, undo, isServiceChange: true };
    });
  };
  const openNextItem = () => {
    const next = service && itemAfter(service, current);
    if (next) openItem(next);
  };
  const contentNow = (): ServiceContent | null => {
    if (isText) {
      const title = draft.trim().split("\n")[0]!.slice(0, 80);
      return title === "" ? null : { kind: "text", text: draft, title };
    }
    if (song) return { kind: "song", song: song.id, title: song.title };
    if (presentation) {
      return { kind: "slides", slides: presentation.id, title: nameOfSlides(presentation) };
    }
    if (!chapter) return null;
    const { bible, book, chapter: number } = chapter;
    const verse = parseInt(slides[index]?.id ?? "1", 10);
    const isAsked = verse === (asked.verse ?? 1);
    const verseTitle = `${chapter.title}:${slides[index]?.verse ?? verse}`;
    const title =
      (isAsked && (asked.title ?? (asked.verse ? verseTitle : chapter.title))) || verseTitle;
    return { kind: "bible", bible, book, chapter: number, verse, title };
  };
  const addContent = (content = contentNow(), latest = presentation) => {
    if (!content) return;
    // New slides may not be saved yet, and a service must find them again.
    if (latest && content.kind === "slides") slidesSaving.keep(latest);
    const into = service ?? order.start({ name: en.newService, parts: [] });
    const added = addToService(into, content, current, order.newId);
    order.change(() => added.service);
    order.setCurrent(added.id);
    if (content.kind === "text") {
      setOpened({ kind: "message", id: added.id, text: content.text });
      setIsText(false);
    }
    setListing(false);
    setView("service");
  };
  const partWithSlides = (id: string) =>
    service?.items.find(({ content }) => content?.kind === "slides" && content.slides === id);
  const addSlides = (of: Presentation) => {
    setSongsVersion((version) => version + 1);
    const already = partWithSlides(of.id);
    if (already) openItem(already, true);
    else addContent({ kind: "slides", slides: of.id, title: nameOfSlides(of) }, of);
  };
  const fillPart = (item: ServiceItem, content: ServiceContent) => {
    enterUsed.current = performance.now();
    const put = (next: ServiceItem) => {
      order.change((before) => changeItem(before, item.id, { content: next.content }));
      openItem(next, true);
    };
    put({ ...item, content });
    if (!item.content) return;
    noteServiceChange(en.partChanged(partName(item)), () => put(item));
  };
  const removePart = (item: ServiceItem) => {
    const position = service?.items.indexOf(item) ?? 0;
    order.change((before) => removeItem(before, item.id));
    order.setCurrent(null);
    noteServiceChange(en.partRemoved(partName(item)), () => {
      order.change((before) => ({ ...before, items: before.items.toSpliced(position, 0, item) }));
    });
  };
  const emptyPart = (item: ServiceItem) => {
    order.change((before) => changeItem(before, item.id, { content: null }));
    openItem({ ...item, content: null });
    noteServiceChange(en.partEmptied(partName(item)), () => {
      order.change((before) => changeItem(before, item.id, { content: item.content }));
      openItem(item, true);
    });
  };
  /** What was ready belonged to the service from before, and so did its Undo. */
  const clearPreview = () => {
    lastOpened.current = "";
    wantsLive.current = null;
    setOpened(null);
    setIsText(false);
    setSelected(0);
    setNotice(null);
  };
  const nameForNext = (name: string) => nameForDay(name, ownProfile?.worshipDay ?? 0, new Date());
  const withService = (id: string, use: (found: Service) => void) => {
    bridge
      .getService(id)
      .then((found) => {
        if (!found) throw new Error("No such service");
        clearPreview();
        use(found);
        setListing(false);
      })
      .catch(fail(en.couldNotOpenService));
  };
  const deleteService = ({ id, name }: ServiceSummary) => {
    const reload = () => setListVersion((version) => version + 1);
    bridge.deleteService(id).then(() => {
      if (service?.id === id) {
        order.open(null);
        clearPreview();
        setListing(true);
      }
      reload();
      const undo = () => {
        bridge.restoreService(id).then(() => {
          reload();
          setNotice(null);
        }, fail(en.couldNotOpenService));
      };
      setNotice({ text: en.wasDeleted(name.trim() || en.newService), undo });
    }, fail(en.couldNotOpenService));
  };
  const chooseBible = (id: string) => {
    changeSettings({ bible: id });
    if (!shownChapter) return;
    const verse = parseInt(slides[index]?.id ?? "1", 10);
    openChapter(id, shownChapter.book, shownChapter.chapter, verse);
  };
  const chooseTheme = (id: string | null) => {
    setProblem(null);
    if (lookScope === "church" || !own) {
      if (id) changeSettings({ theme: id });
      return;
    }
    if (!song) {
      if (!presentation) return;
      const { theme: _old, ...plain } = presentation;
      changeSlides(id ? { ...plain, theme: id } : plain);
      return;
    }
    const { theme: _old, ...plain } = song;
    bridge
      .saveSong(id ? { ...plain, theme: id } : plain)
      .then((kept) => setOpened({ kind: "song", song: kept }), fail(en.couldNotSaveSong));
  };
  const reloadThemes = () => bridge.getThemes().then(setThemes);
  const saveTheme = async (theme: Theme) => {
    const before = themes.find(({ id }) => id === theme.id);
    try {
      const kept = await bridge.saveTheme(theme);
      await reloadThemes();
      setStyled(null);
      if (!before) chooseTheme(kept.id);
      const undo = () => {
        const back = before ? bridge.saveTheme(before) : bridge.removeTheme(kept.id);
        back.then(reloadThemes).then(() => setNotice(null), fail(en.couldNotSaveLook));
      };
      setNotice({ text: en.lookSaved(kept.name), undo });
      setProblem(null);
    } catch {
      setProblem(en.couldNotSaveLook);
    }
  };
  const removeTheme = async (id: string) => {
    const before = themes.find((theme) => theme.id === id);
    if (!before) return;
    try {
      await bridge.removeTheme(id);
      await reloadThemes();
      setStyled(null);
      const undo = () => {
        bridge
          .saveTheme(before)
          .then(reloadThemes)
          .then(() => setNotice(null), fail(en.couldNotSaveLook));
      };
      const isOurs = builtInThemes.some((theme) => theme.id === id);
      setNotice({ text: (isOurs ? en.lookRestored : en.lookDeleted)(before.name), undo });
    } catch {
      setProblem(en.couldNotSaveLook);
    }
  };
  const importTheme = () => {
    bridge.importTheme().then(async (theme) => {
      if (!theme) return;
      await reloadThemes();
      setPictures(await bridge.getPictures());
      chooseTheme(theme.id);
    }, fail(en.couldNotOpenLook));
  };
  const addPicture = async (file: File): Promise<Picture | null> => {
    setAdding(true);
    try {
      const { about, source } = await readPicture(file);
      const picture = await bridge.addPicture(about, source);
      setPictures(await bridge.getPictures());
      setProblem(null);
      return picture;
    } catch (error) {
      console.error("Could not add a picture", error);
      setProblem(en.couldNotAddPicture);
      return null;
    } finally {
      setAdding(false);
    }
  };
  /** One drop is enough: the picture becomes a look and is chosen at once. */
  const addBackground = async (file: File) => {
    const picture = await addPicture(file);
    if (!picture) return;
    if (styled) {
      setStyled({ ...styled, look: withPicture(styled.look, picture) });
    } else {
      const look = withPicture({ ...plainLook, background: "#000000", color: "#ffffff" }, picture);
      await saveTheme({ id: "", name: picture.name, look });
    }
  };
  /** A picture that is not a background does not belong in that list. */
  const unlistNew = async (picture: Picture) => {
    if (pictures.some(({ id }) => id === picture.id)) return;
    await bridge.removePicture(picture.id);
    setPictures(await bridge.getPictures());
  };
  /** For a logo or a slide. */
  const addOtherPicture = async (file: File) => {
    const picture = await addPicture(file);
    if (picture) await unlistNew(picture);
    return picture;
  };
  const keepLessonPicture: KeepPicture = async (about, source) => {
    const picture = await bridge.addPicture(about, source);
    await unlistNew(picture);
    return picture;
  };
  const addLogo = async (file: File) => {
    const picture = await addOtherPicture(file);
    if (picture) changeSettings({ logo: picture.id });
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

  const isEditingSlides = place === "worship" && view === "slides" && presentation !== null;
  const isChoosingTemplate = place === "worship" && view === "begin";
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (place === "welcome" || isChildAlone) return;
      if (presenting) {
        const button = event.target instanceof Element && event.target.closest("button, select");
        const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
        if (event.key === "Escape") setPresenting(false);
        if (button && [" ", "Enter"].includes(event.key)) return;
        const type = commandForKey(event.key === "Enter" ? " " : event.key, {
          isTextField: false,
          hasModifier,
        });
        if (!type) return;
        event.preventDefault();
        if (!isBounce(event.key, event.timeStamp) && !event.repeat) press(type);
        return;
      }
      // The editor has its own keys. There, B and C are letters and not commands.
      if (isEditingSlides || isChoosingTemplate) return;
      if (place === "home" && event.key === "Enter") enterUsed.current = event.timeStamp;
      const target = event.target instanceof Element ? event.target : null;
      const isTextField = target?.closest("textarea, input, select:open") != null;
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      const wantsSearch = hasModifier
        ? event.key.toLowerCase() === "f" && !event.altKey
        : event.key === "/" && !isTextField;
      if (wantsSearch && view !== "edit") {
        event.preventDefault();
        // At once, because the search box must be there before it can be selected.
        flushSync(() => {
          setPlace("worship");
          if (view === "settings" || view === "looks" || view === "screens") {
            setStyled(null);
            setView("songs");
          }
        });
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
      if (place !== "worship" && target?.closest("button") && [" ", "Enter"].includes(event.key)) {
        return;
      }
      if (event.key.toLowerCase() === "n" && !isTextField && !hasModifier) {
        if (place !== "worship" || view === "edit" || styled) return;
        event.preventDefault();
        if (!isBounce(event.key, event.timeStamp) && !event.repeat) openNextItem();
        return;
      }
      const isLine =
        view === "service" &&
        place === "worship" &&
        !event.defaultPrevented &&
        target instanceof HTMLInputElement &&
        ["text", "search"].includes(target.type);
      const line = isLine ? target.value : undefined;
      const type = commandForKey(event.key, { isTextField, hasModifier, line });
      if (type) {
        // Also stops Space from pressing the button that was clicked last.
        event.preventDefault();
        // A held key must not flash the screen or race through slides.
        if (!isBounce(event.key, event.timeStamp) && !event.repeat) press(type);
      } else if (event.key === "Enter" && !isTextField && !hasModifier) {
        if (place === "home" && !event.repeat) enterWorship();
        if (place !== "worship" || event.timeStamp - enterUsed.current < SETTLE_TIME) return;
        const button = target?.closest("button");
        const isChosenSlide = button?.matches(":is(.slides, .order) [aria-pressed=true]");
        if (button && !isChosenSlide && !event.repeat) return;
        event.preventDefault();
        if (!event.repeat) goLive();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  useEffect(() => {
    const allow = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      const file = event.dataTransfer?.files[0];
      if (!file) return;
      event.preventDefault();
      if (adding || view === "edit" || place === "welcome" || isChildAlone) return;
      if (isEditingSlides || isChoosingTemplate || presenting) return;
      if (isPowerPoint(file)) {
        startFromHome(() => void openFile(file));
        return;
      }
      setPlace("worship");
      setView("looks");
      void addBackground(file);
    };
    window.addEventListener("dragover", allow);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", allow);
      window.removeEventListener("drop", drop);
    };
  });

  const onScreen = live && currentSlide(live);
  const liveId = live?.deck?.itemId === deck.itemId ? onScreen?.id : undefined;
  // A chapter is longer than the window. What comes after the verse must be in sight too.
  const reveal = (which: string, block: ScrollLogicalPosition) => {
    slideList.current?.querySelector(which)?.scrollIntoView({ block });
  };
  // Not after each click, or the slides would move away under a double click.
  useEffect(
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- only when something is opened or added
    () => reveal("[aria-pressed=true]", "center"),
    [deck.itemId, openVerse, place, slides.length],
  );
  const followLive = useEffectEvent(() => {
    const before = lastLive.current;
    lastLive.current = liveId;
    reveal("[data-live=true]", "nearest");
    // The Preview goes along with the live slide, or Go Live would jump back.
    // Another slide that is being prepared stays where it is.
    if (before === undefined || liveId === undefined || slides[index]?.id !== before) return;
    setSelected(slides.findIndex(({ id }) => id === liveId));
  });
  // eslint-disable-next-line react/exhaustive-effect-dependencies -- when another slide goes live
  useEffect(() => followLive(), [liveId]);
  const noteLost = (slide: Slide | null) => {
    const picture = slide?.image ?? slide?.look.picture;
    if (picture) setLost((before) => [...before, picture]);
  };
  const isPictureLost = [previewed, onScreen].some((slide) => {
    return [slide?.look.picture, slide?.image].some((id) => id !== undefined && lost.includes(id));
  });
  const reaching = projector.output === "on" && onScreen !== null;
  const isDeckLive = live?.deck?.itemId === deck.itemId && deck.itemId !== "";
  const liveItems = service?.items.filter(({ id, content }) => {
    const itemId = live?.deck?.itemId;
    return itemId === `part:${id}` || (itemId !== undefined && showsContent(content, itemId));
  });
  // The part that was sent keeps its mark when it shows something else now, or a part has the same.
  const liveItem =
    sentFrom && sentFrom.itemId === live?.deck?.itemId
      ? sentFrom.part
      : (liveItems?.[0]?.id ?? null);
  const liveTitle = live?.deck ? live.deck.title || en.aMessage : null;
  const addButton = view !== "service" && (
    <button type="button" className="add" disabled={!contentNow()} onClick={() => addContent()}>
      {en.addToService}
    </button>
  );
  const screenMessage = screens.status.message;
  const otherLook = appLook === "service" ? "daylight" : "service";
  const toggles = [
    { type: "black", label: en.black, shortcut: "B", on: live?.cover === "black" },
    { type: "clear", label: en.clear, shortcut: "C", on: live?.textHidden === true },
    { type: "logo", label: en.logo, shortcut: "L", on: live?.cover === "logo" },
  ] as const;

  const alerts = (
    <div className="alerts">
      {storageProblem && <p role="alert">{storageMessages[storageProblem]}</p>}
      {projector.output === "disconnected" && <p role="alert">{en.projectorDisconnected}</p>}
      {projector.output === "blocked" && <p role="alert">{en.projectorBlocked}</p>}
      {screens.status.screens
        .filter(({ output }) => output === "disconnected")
        .map(({ id, name }) => (
          <p key={id} role="alert">
            {en.screenDisconnected(name || en.screenWithoutName)}
          </p>
        ))}
      <FindProjector
        status={projector}
        taken={screens.status.screens.map(({ choice }) => choice)}
        isAsked={isFindingProjector}
        onSettings={() => void bridge.openDisplaySettings()}
        onChoose={choose}
        onClose={() => setIsFindingProjector(false)}
      />
      {isPictureLost && <p role="alert">{en.pictureMissing}</p>}
      {problem && <p role="alert">{problem}</p>}
      {notice && (
        <div className="notice">
          <output>{notice.text}</output>
          {notice.undo && (
            <button type="button" onClick={notice.undo}>
              {en.undo}
            </button>
          )}
          {notice.action && (
            <button type="button" onClick={notice.action.run}>
              {notice.action.label}
            </button>
          )}
          <button type="button" className="quiet" onClick={() => setNotice(null)}>
            {en.close}
          </button>
        </div>
      )}
    </div>
  );

  if (place === "welcome") {
    const finish = () => {
      changeSettings({ welcomed: true });
      setPlace("home");
    };
    return (
      // Its own key, or React would turn the Skip button, with its focus, into another button.
      <div className="app" key="welcome">
        <header>
          <Mark small />
          <strong>{en.suiteName}</strong>
          <button type="button" className="quiet" onClick={finish}>
            {en.skip}
          </button>
        </header>
        <div className="below">
          {alerts}
          <Welcome
            {...{ settings, profiles, bibles, themes, adding, still }}
            onChange={changeSettings}
            onLogo={(file) => void addLogo(file)}
            onDone={finish}
          />
        </div>
      </div>
    );
  }

  const settingsPanel = (
    <SettingsPanel
      settings={settings}
      profiles={profiles}
      bibles={bibles}
      onChange={changeSettings}
      adding={adding}
      onLogo={(file) => void addLogo(file)}
      onImport={importSongs}
      onExport={exportSongs}
    />
  );
  const header = (
    <header>
      {place === "home" ? (
        <>
          <Mark small />
          <strong>{en.suiteName}</strong>
        </>
      ) : (
        <>
          <button type="button" className="quiet to-home" onClick={() => setPlace("home")}>
            <Mark small />
            {en.home}
          </button>
          <h1>{{ settings: en.settings, children: en.children, worship: en.appName }[place]}</h1>
        </>
      )}
      <button
        type="button"
        className="quiet"
        title={en.modeHint}
        onClick={() => setAppLook(otherLook)}
      >
        {otherLook === "daylight" ? en.daylightLook : en.serviceLook}
      </button>
      {place === "home" && (
        <button type="button" className="quiet" onClick={() => setPlace("settings")}>
          {en.settings}
        </button>
      )}
      {(place === "worship" || screenMessage !== null) && (
        <button
          type="button"
          className="quiet to-screens"
          title={en.screensHint}
          aria-pressed={place === "worship" && view === "screens"}
          data-showing={screenMessage !== null}
          onClick={() => {
            setPlace("worship");
            setStyled(null);
            setView("screens");
          }}
        >
          {screenMessage ? en.messageIsShowing : en.screens}
        </button>
      )}
      <ProjectorPicker
        status={projector}
        onChoose={choose}
        onHelp={() => setIsFindingProjector(true)}
      />
    </header>
  );

  const covers = (
    <div>
      {toggles.map(({ type, label, shortcut, on }) => (
        <button
          key={type}
          type="button"
          title={en.coverHints[type]}
          aria-pressed={on}
          onClick={() => press(type)}
        >
          {label}
          <kbd aria-hidden="true">{shortcut}</kbd>
        </button>
      ))}
    </div>
  );

  if (isChoosingTemplate) {
    return (
      <Gallery
        {...{ themes, alerts }}
        templates={(profiles.find(({ id }) => id === settings.profile) ?? profiles[0]!).slides}
        churchTheme={settings.theme}
        onBegin={beginSlides}
        isOpening={adding}
        onOpenFile={(file) => void openFile(file)}
        onCancel={() => leaveGallery.current()}
      />
    );
  }
  const editedSlides = isEditingSlides ? presentation : null;
  if (editedSlides || presenting) {
    const isOurs =
      editedSlides !== null && live?.deck?.itemId === presentationItemId(editedSlides.id);
    return (
      <>
        {editedSlides && (
          <SlideEditor
            key={editedSlides.id}
            {...{ themes, pictures, adding, alerts }}
            presentation={editedSlides}
            start={slides[index]?.id}
            churchTheme={settings.theme}
            isSaved={slidesSaving.isSaved}
            active={!presenting}
            liveSlide={isOurs ? onScreen?.id : undefined}
            isLiveOlder={isOurs && shown !== editedSlides}
            projector={<ProjectorPicker status={projector} onChoose={choose} />}
            onChange={changeSlides}
            onAddPicture={addOtherPicture}
            onPresent={present}
            onUpdateLive={(of) => {
              send({ type: "update", deck: deckOf(of) });
              setShown(of);
            }}
            onMissing={() => setProblem(en.pictureMissing)}
            onNew={chooseTemplate}
            onOpenFile={(file) => void openFile(file)}
            onSaveFile={(of) => void saveFile(of)}
            onDelete={deleteAllSlides}
            isInService={partWithSlides(editedSlides.id) !== undefined}
            onAddToService={addSlides}
            onDone={(last) => {
              dropUnused(last);
              setSongsVersion((version) => version + 1);
              setView("songs");
            }}
          />
        )}
        {leftOut.length > 0 && !presenting && (
          <FileReport missing={leftOut} onClose={() => setLeftOut([])} />
        )}
        {presenting && (
          <PresenterView
            {...{ live, reaching, still, alerts, covers, send }}
            title={presentation ? nameOfSlides(presentation) : (live?.deck?.title ?? "")}
            notesOf={(id) => presentation?.slides.find((one) => one.id === id)?.notes ?? ""}
            status={liveStatus(live, projector)}
            projector={<ProjectorPicker status={projector} onChoose={choose} />}
            onEnd={() => setPresenting(false)}
            onMissing={noteLost}
          />
        )}
      </>
    );
  }

  if (place === "children") {
    return (
      <div className="app children-app" data-alone={isChildAlone}>
        {!isChildAlone && header}
        <div className="below">
          {alerts}
          <div className="children-place">
            <Children
              {...{ bridge, ours, pictures, bibles, live, reaching, still, send, covers }}
              bible={settings.bible}
              onKeepPicture={keepLessonPicture}
              onNotice={setNotice}
              status={liveStatus(live, projector)}
              profile={profiles.find(({ id }) => id === settings.profile) ?? profiles[0]!}
              state={children}
              onState={setChildren}
              onProblem={fail(en.couldNotOpenChildren)}
            />
          </div>
        </div>
      </div>
    );
  }

  if (place !== "worship") {
    return (
      <div className="app">
        {header}
        <div className="below">
          {alerts}
          {place === "home" ? (
            <Home
              {...{ bridge, settings, themes, still, live, onScreen, reaching }}
              onTask={startTask}
              onChildren={() => setPlace("children")}
              onOpenSong={(id) => startFromHome(() => openRecent(id))}
            />
          ) : (
            <main className="library page">{settingsPanel}</main>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {header}

      <main>
        {alerts}

        <section className="library">
          {view === "edit" && edited ? (
            <SongEditor
              song={edited}
              hymnals={hymnals}
              onChange={setEdited}
              onSave={saveSong}
              onCancel={() => leaveEditor(song)}
              onDelete={() => song && deleteSong(song)}
            />
          ) : styled ? (
            <LookEditor
              theme={styled}
              pictures={pictures}
              adding={adding}
              onChange={setStyled}
              onSave={(theme) => void saveTheme(theme)}
              onCancel={() => setStyled(null)}
              onRemove={() => void removeTheme(styled.id)}
              onAdd={(file) => void addBackground(file)}
              onExport={() => {
                bridge.exportTheme(styled).catch(fail(en.couldNotSaveLook));
              }}
            />
          ) : (
            <>
              <nav>
                {(["songs", "service", "text", "looks", "settings"] as const).map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={view === name}
                    onClick={() => {
                      if (name === "text") showText();
                      else setView(name);
                    }}
                  >
                    {
                      {
                        songs: en.find,
                        service: en.service,
                        text: en.quickText,
                        looks: en.looks,
                        settings: en.settings,
                      }[name]
                    }
                  </button>
                ))}
              </nav>
              <Library
                bridge={bridge}
                inputRef={searchBox}
                query={query}
                onQuery={setQuery}
                only={only}
                onOnly={setOnly}
                ownHymnal={ownHymnal}
                bibles={bibles}
                bible={settings.bible}
                onBible={chooseBible}
                openId={isText ? null : chapter ? openVerse : (own?.id ?? null)}
                version={songsVersion}
                showResults={view === "songs"}
                onSearch={() => setView("songs")}
                onOpen={openSong}
                onOpenSlides={openSlides}
                onOpenVerse={(at) => {
                  // A whole chapter has a title without a verse.
                  const verse = at.title.includes(":") ? at.verse : undefined;
                  openChapter(settings.bible, at.book, at.chapter, verse, at.title);
                }}
                onGoLive={() => goLive()}
                onMoveSlide={(type) => send({ type })}
                onProblem={fail(en.couldNotOpenSong)}
              />
              {view === "service" &&
                (service && !listing ? (
                  <ServicePanel
                    {...{ bridge, service, current, liveItem, liveTitle }}
                    isSaved={order.isSaved}
                    onChange={order.change}
                    onAddPart={(label) =>
                      order.change((before) => ({
                        ...before,
                        items: [...before.items, { id: order.newId(), label, content: null }],
                      }))
                    }
                    bible={settings.bible}
                    ownHymnal={ownHymnal}
                    version={songsVersion}
                    onOpen={openItem}
                    onFill={fillPart}
                    onProblem={fail(en.couldNotOpenSong)}
                    onGoLive={goLiveWith}
                    onEmpty={emptyPart}
                    onRemove={removePart}
                    onAll={() => setListing(true)}
                  />
                ) : (
                  <ServiceList
                    bridge={bridge}
                    templates={profiles.find(({ id }) => id === settings.profile)?.templates ?? []}
                    version={listVersion}
                    onStart={(template) => {
                      clearPreview();
                      const isBlank = template.parts.length === 0;
                      const name = isBlank ? template.name : nameForNext(template.name);
                      order.start({ ...template, name });
                      setListing(false);
                    }}
                    onOpen={(id) => withService(id, order.open)}
                    onAgain={(id, withContent) =>
                      withService(id, (found) => {
                        const name = nameForNext(found.name.trim() || en.newService);
                        const again = serviceAgain(found, name, order.newId);
                        order.start(withContent ? again : withoutContent(again));
                      })
                    }
                    onDelete={deleteService}
                    onProblem={fail(en.couldNotOpenService)}
                  />
                ))}
              {view === "text" && (
                <div className="quick-text">
                  <label htmlFor="draft">{en.textToShow}</label>
                  <textarea
                    id="draft"
                    aria-describedby="draft-hint"
                    value={draft}
                    onChange={(event) => {
                      setDraft(event.target.value);
                      if (!isText) {
                        setIsText(true);
                        setSelected(0);
                      }
                      bridge
                        .saveDraft(event.target.value)
                        .catch(() => setStorageProblem("notSaving"));
                    }}
                  />
                  <small id="draft-hint">{en.textHint}</small>
                  {isText && addButton}
                </div>
              )}
              {view === "looks" && (
                <LooksPanel
                  themes={themes}
                  chosen={lookScope === "song" && !own?.theme ? null : chosenTheme.id}
                  scope={lookScope}
                  own={isText || !own ? null : song ? en.thisSong : en.theseSlides}
                  adding={adding}
                  onScope={setScope}
                  onChoose={chooseTheme}
                  onCustomize={() => setStyled(chosenTheme)}
                  onAdd={(file) => void addBackground(file)}
                  onImport={importTheme}
                />
              )}
              {view === "screens" && (
                <ScreensPanel
                  {...{ bridge, projector, live, themes, still }}
                  desk={screens}
                  churchTheme={settings.theme}
                  onRemoved={(screen, position) =>
                    setNotice({
                      text: en.screenRemoved(screen.name || en.screenWithoutName),
                      undo: () => {
                        screens.change((before) => before.toSpliced(position, 0, screen));
                        setNotice(null);
                      },
                    })
                  }
                />
              )}
              {view === "settings" && settingsPanel}
              {(view === "songs" || view === "text") && (
                <div className="begin-new">
                  <button type="button" onClick={() => edit(emptySong)}>
                    {en.newSong}
                  </button>
                  <button type="button" onClick={chooseTemplate}>
                    {en.newSlides}
                  </button>
                </div>
              )}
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
              {previewed ? (
                <Screen
                  slide={previewed}
                  deck={slides}
                  still={still}
                  noFade
                  onMissing={() => noteLost(previewed)}
                />
              ) : (
                <p>{view === "service" && service ? en.previewEmptyService : en.previewEmpty}</p>
              )}
            </div>
          </figure>
          <figure data-testid="live" className="live" data-reaching={reaching}>
            <figcaption>
              <strong>{en.live}</strong>
              <output data-warning={isUnseen(live, projector.output)}>
                {liveStatus(live, projector)}
              </output>
              {isUnseen(live, projector.output) && !isFindingProjector && (
                <button type="button" className="find" onClick={() => setIsFindingProjector(true)}>
                  {en.findProjector.title}
                </button>
              )}
            </figcaption>
            <div className="frame">
              {live && (onScreen || live.cover !== "none" || screenMessage?.on.includes(FRONT)) ? (
                <OutputScreen
                  live={live}
                  view={{ shows: "same" }}
                  message={screenMessage?.on.includes(FRONT) ? screenMessage.text : null}
                  still={still}
                  onMissing={() => noteLost(onScreen)}
                />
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
                <>
                  <button type="button" className="quiet" onClick={() => edit(shownSong)}>
                    {en.editSong}
                  </button>
                  {addButton}
                </>
              )}
            </div>
          )}

          {shownSlides && (
            <div className="deck-title">
              <h2>{nameOfSlides(shownSlides)}</h2>
              <span>{en.slideCount(slides.length)}</span>
              <button type="button" className="quiet" onClick={() => setView("slides")}>
                {en.editSlides}
              </button>
              <button
                type="button"
                className="quiet"
                title={en.slideEditor.presentHint}
                onClick={() => present(shownSlides, index)}
              >
                {en.slideEditor.present}
              </button>
              {addButton}
            </div>
          )}

          {shownChapter && (
            <div className="deck-title">
              <h2>{shownChapter.title}</h2>
              <span>{bibles.find(({ id }) => id === shownChapter.bible)?.name}</span>
              {(["previous", "next"] as const).map((side) => {
                const to = shownChapter[side];
                return (
                  <button
                    key={side}
                    type="button"
                    className="quiet"
                    disabled={!to}
                    onClick={() => to && openChapter(shownChapter.bible, to.book, to.chapter)}
                  >
                    {side === "previous" ? en.previousChapter : en.nextChapter}
                  </button>
                );
              })}
              {addButton}
            </div>
          )}

          {view === "service" && currentItem && !currentItem.content && slides.length === 0 && (
            <div className="empty-part">
              <h2>{partName(currentItem)}</h2>
              <p>{currentItem.needs ? en.partWaits : en.nothingInPart}</p>
            </div>
          )}

          {slides.length === 0 &&
            !isText &&
            view !== "edit" &&
            !(view === "service" && currentItem) && (
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- lets the keyboard scroll it
              <div className="begin" tabIndex={0}>
                <ol aria-label={en.howToStart}>
                  {en.threeSteps.map(([name, about]) => (
                    <li key={name}>
                      <b>{name}</b>
                      <span>{about}</span>
                    </li>
                  ))}
                </ol>
                <RecentSongs bridge={bridge} onOpen={openRecent} />
              </div>
            )}
          {slides.length > 1 && (
            <div className="card-size">
              <button
                type="button"
                aria-label={en.smallerCards}
                title={en.smallerCards}
                disabled={cardSize === 1}
                onClick={() => setCardSize(cardSize - 1)}
              >
                <CardsIcon rows={3} />
              </button>
              <button
                type="button"
                aria-label={en.largerCards}
                title={en.largerCards}
                disabled={cardSize === LARGEST_CARDS}
                onClick={() => setCardSize(cardSize + 1)}
              >
                <CardsIcon rows={2} />
              </button>
            </div>
          )}
          {slides.length > 0 && (
            <ol className="slides" data-size={cardSize} ref={slideList} aria-label={en.slides}>
              {slides.map((slide, position) => {
                const isLive =
                  isDeckLive &&
                  onScreen?.id === slide.id &&
                  onScreen.text === slide.text &&
                  onScreen.heading === slide.heading;
                return (
                  <li key={slide.id}>
                    <button
                      type="button"
                      aria-pressed={position === index}
                      data-live={isLive}
                      data-drawn={slide.layout !== undefined}
                      onClick={() => setSelected(position)}
                      onDoubleClick={() => goLive(position)}
                    >
                      <b aria-hidden="true">{slide.verse ?? position + 1}</b>
                      <i className="spoken">
                        {slide.verse
                          ? en.verse(slide.verse, Number(slide.id.split(".")[1]), isLive)
                          : en.slide(position + 1, isLive)}
                        {slide.layout && ` ${slide.heading || slide.text.split("\n")[0]}`}
                      </i>
                      {slide.layout ? (
                        <span className="thumbnail" aria-hidden="true">
                          <Screen slide={slide} still />
                        </span>
                      ) : (
                        <span>
                          {slide.section && <em>{en.section(slide.section)}</em>}
                          {slide.text}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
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
            title={en.goLiveHint}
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
        {covers}
      </footer>
    </div>
  );
}

const nameOfSlides = ({ title, slides }: Presentation) =>
  title.trim() || (slides[0] && slideName(slides[0])) || en.newSlides;
