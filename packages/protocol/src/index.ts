import {
  ages,
  layouts,
  LEAST_TURN,
  LONGEST_MESSAGE,
  MOST_SCREENS,
  MOST_TURN,
  pageLayouts,
  partNeeds,
  screenKinds,
  travellers,
} from "@bth/core";
import type {
  Age,
  BibleChapter,
  BibleInfo,
  BibleResult,
  ChurchPage,
  ExtraScreen,
  Journeys,
  LiveCommand,
  LiveState,
  Lesson,
  LocalHymnal,
  OwnLesson,
  Picture,
  Presentation,
  PresentationResult,
  QuizBoard,
  QuizQuestion,
  ScreenMessage,
  ScreenView,
  Service,
  ServiceSummary,
  ServiceTemplate,
  SlideTemplate,
  Song,
  SongNumber,
  Theme,
} from "@bth/core";
import { z } from "zod";
import { lookSchema, pictureIdSchema } from "./look";
import { pageSchema } from "./slides";

export { lookSchema } from "./look";
export {
  designSchema,
  presentationSchema,
  presentationSlideSchema,
  slideClipSchema,
  slideObjectsSchema,
} from "./slides";
export type { SlideClip } from "./slides";

const videoIdSchema = z.string().regex(/^[0-9a-f]{64}\.(mp4|webm)$/);
const soundIdSchema = z.string().regex(/^[0-9a-f]{64}\.(mp3|m4a|ogg|wav)$/);

export const themeSchema: z.ZodType<Theme> = z.object({
  id: z.string().max(100),
  name: z.string().trim().min(1).max(200),
  look: lookSchema,
});

export const pictureSchema = z.object({
  name: z.string().trim().min(1).max(300),
  darkest: z.number().min(0).max(1),
  brightest: z.number().min(0).max(1),
});

/** As large as a video may be, because one can come out of a PowerPoint file. */
const LARGEST_PICTURE = 300_000_000;

/** The largest files that a teacher or operator can add, in bytes. docs/media.md says why. */
export const mediaLimits = {
  picture: 50_000_000,
  gif: 50_000_000,
  video: 300_000_000,
  sound: 50_000_000,
};

export type AboutPicture = Omit<Picture, "id">;

/** A still picture, made by the page. A video or GIF is only named, because it can be large. */
export type NewPicture = AboutPicture & ({ bytes: Uint8Array } | { path: string });

export const newPictureSchema: z.ZodType<NewPicture> = z.union([
  pictureSchema.extend({
    bytes: z.instanceof(Uint8Array).refine(({ length }) => length <= LARGEST_PICTURE),
  }),
  pictureSchema.extend({ path: z.string().min(1).max(5000) }),
]);

/** A picture as it lies on the disk, for a file that takes it elsewhere. */
export interface PictureContent {
  bytes: Uint8Array<ArrayBuffer>;
  type: string;
}

/** A PowerPoint file that a page has made. The main process asks where it goes. */
export interface SlideFile {
  name: string;
  bytes: Uint8Array;
}
const LARGEST_SLIDE_FILE = 1_000_000_000;
export const slideFileSchema: z.ZodType<SlideFile> = z.strictObject({
  name: z.string().max(500),
  bytes: z
    .instanceof(Uint8Array)
    .refine(({ length }) => length > 0 && length <= LARGEST_SLIDE_FILE),
});

/** A sound file that the teacher chose. */
export const newSoundSchema: z.ZodType<{ path: string }> = z.object({
  path: z.string().min(1).max(5000),
});

const teamNumber = z.int().min(0).max(3);
const spotSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  zoom: z.number().min(1).max(20),
});
const boardSchema: z.ZodType<QuizBoard> = z.object({
  phase: z.enum(["start", "reading", "asking", "answering", "frozen", "told", "over"]),
  title: z.string().max(500),
  number: z.int(),
  count: z.int(),
  kind: z.enum(["choice", "truth", "clues", "picture", "order"]).nullable(),
  ask: z.string().max(500),
  options: z
    .array(z.object({ text: z.string().max(300), state: z.enum(["open", "wrong", "right"]) }))
    .max(4),
  clues: z.array(z.string().max(300)).max(10),
  picture: pictureIdSchema.exactOptional(),
  spot: spotSchema.exactOptional(),
  why: z.string().max(500),
  verse: z.string().max(300),
  teams: z.array(z.object({ name: z.string().max(100), score: z.int(), streak: z.int() })).max(4),
  road: z.object({ at: z.int().min(0), length: z.int().min(0), hasMoved: z.boolean() }).nullable(),
  answering: teamNumber.nullable(),
  out: z.array(teamNumber).max(4),
  won: z.object({ team: teamNumber, points: z.int(), streak: z.int() }).nullable(),
  time: z.number().positive(),
  left: z.number().min(0),
  endsAt: z.number().nullable(),
});

const slideSchema = z.object({
  id: z.string().max(100),
  text: z.string().max(20_000),
  look: lookSchema,
  section: z.string().max(20).exactOptional(),
  footer: z.string().max(3000).exactOptional(),
  reference: z.string().max(300).exactOptional(),
  verse: z.string().max(20).exactOptional(),
  layout: z.enum([...layouts, "cover", "story"]).exactOptional(),
  heading: z.string().max(2000).exactOptional(),
  image: pictureIdSchema.exactOptional(),
  video: videoIdSchema.exactOptional(),
  sound: soundIdSchema.exactOptional(),
  board: boardSchema.exactOptional(),
  page: pageSchema.exactOptional(),
  skipped: z.literal(true).exactOptional(),
});

const deckSchema = z.object({
  itemId: z.string().max(100),
  kind: z.string().max(50),
  title: z.string().max(500),
  slides: z.array(slideSchema).max(500),
});

export const liveCommandSchema: z.ZodType<LiveCommand> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("goLive"), deck: deckSchema, index: z.int() }),
  z.object({ type: z.literal("update"), deck: deckSchema }),
  z.object({ type: z.literal("next") }),
  z.object({ type: z.literal("previous") }),
  z.object({ type: z.literal("black") }),
  z.object({ type: z.literal("clear") }),
  z.object({ type: z.literal("logo"), picture: pictureIdSchema.exactOptional() }),
  z.object({ type: z.literal("play"), now: z.number() }),
  z.object({ type: z.literal("pause"), now: z.number() }),
  z.object({ type: z.literal("stop") }),
]);

const shortText = z.string().max(1000);
const sectionName = z.string().regex(/^[vcpbieo](\d+[a-z]?)?$/);

export const songSchema: z.ZodType<Song> = z.object({
  id: z.string().max(100),
  title: z.string().trim().min(1).max(500),
  author: shortText,
  copyright: shortText,
  ccli: z.string().max(100),
  language: z.string().max(50),
  sections: z
    .array(z.object({ name: sectionName, text: z.string().min(1).max(20_000) }))
    .min(1)
    .max(200),
  order: z.array(sectionName).max(200),
  numbers: z.array(z.object({ hymnal: z.string().max(200), number: z.string().max(20) })).max(50),
  theme: z.string().max(100).exactOptional(),
});

const partText = z.string().max(500);
const contentSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("song"), song: z.string().max(100), title: partText }),
  z.object({
    kind: z.literal("bible"),
    bible: z.string().max(100),
    book: z.string().max(3),
    chapter: z.int().min(1).max(150),
    verse: z.int().min(1).max(200),
    title: partText,
  }),
  z.object({ kind: z.literal("slides"), slides: z.string().max(90), title: partText }),
  z.object({ kind: z.literal("text"), text: z.string().max(100_000), title: partText }),
]);

const ageWordsSchema = (longest: number) => {
  const words = z.string().max(longest);
  return z.union([words, z.object({ young: words, middle: words, older: words })]);
};

const lessonLine = z.string().max(300);
const question = {
  id: z.string().min(1).max(100),
  ages: z.array(z.enum(ages)).max(ages.length),
  ask: lessonLine,
  why: lessonLine,
  verse: lessonLine,
};
/** Four, because each has a letter from A to D. */
const quizLines = z.array(lessonLine).max(4);
/** An unfinished question is kept too. It is left out when children play. */
const questionSchema: z.ZodType<QuizQuestion> = z.discriminatedUnion("kind", [
  z.object({ ...question, kind: z.literal("choice"), options: quizLines }),
  z.object({ ...question, kind: z.literal("truth"), isTrue: z.boolean() }),
  z.object({
    ...question,
    kind: z.literal("clues"),
    options: quizLines,
    clues: z.array(lessonLine).max(10),
  }),
  z.object({
    ...question,
    kind: z.literal("picture"),
    options: quizLines,
    picture: pictureIdSchema.or(z.literal("")),
    spot: spotSchema,
  }),
  z.object({ ...question, kind: z.literal("order"), events: quizLines }),
]);

export const ownLessonSchema: z.ZodType<OwnLesson> = z.object({
  id: z.string().min(1).max(80),
  title: z.string().max(200),
  pages: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        layout: z.enum(pageLayouts),
        heading: ageWordsSchema(500),
        text: ageWordsSchema(5000),
        teacher: z.string().max(10_000),
        reference: z.string().max(300),
        learn: z.boolean(),
        picture: pictureIdSchema.exactOptional(),
        sound: z.object({ id: soundIdSchema, name: lessonLine }).exactOptional(),
        guide: z.object({ name: lessonLine, hint: shortText, given: lessonLine }).exactOptional(),
      }),
    )
    // With a verse in four steps on each page, a deck still holds them all.
    .max(120),
  questions: z.array(questionSchema).max(200),
});

export const serviceSchema: z.ZodType<Service> = z.object({
  id: z.string().min(1).max(100),
  name: z.string().max(200),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(90),
        label: z.string().max(200),
        content: contentSchema.nullable(),
        needs: z.enum(partNeeds).optional(),
      }),
    )
    .max(500),
});

/** What this church chose. */
export interface SongSettings {
  /** Empty when the church did not say. */
  churchName: string;
  /** Whether the first questions were answered or skipped. */
  welcomed: boolean;
  profile: string;
  /** Two letters, such as GH. Empty when the church did not say. */
  country: string;
  /** What the church speaks, its main language first. */
  languages: string[];
  /** The theme of every song that has none of its own, and of quick text. */
  theme: string;
  /** The most lines on one slide of a song. */
  lines: number;
  /** The Bible that is searched and shown. */
  bible: string;
  /** The picture behind the Logo button. Null shows ours. */
  logo: string | null;
  /** The service that is open, so it is there again after a power cut. */
  service: string | null;
}

export const defaultSongSettings: SongSettings = {
  churchName: "",
  welcomed: false,
  profile: "general",
  country: "",
  languages: ["English"],
  theme: "sapphire",
  lines: 4,
  bible: "kjv",
  logo: null,
  service: null,
};

export const songSettingsSchema: z.ZodType<SongSettings> = z.object({
  churchName: z.string().max(200).default(""),
  welcomed: z.boolean().default(false),
  profile: z.string().max(100),
  country: z.string().max(2).default(""),
  languages: z.array(z.string().min(1).max(100)).min(1).max(50).default(["English"]),
  theme: z.string().max(100),
  lines: z.int().min(1).max(12),
  bible: z.string().max(100).default("kjv"),
  logo: pictureIdSchema.nullable().default(null),
  service: z.string().max(100).nullable().default(null),
});

const storyIdSchema = z.string().min(1).max(100);

/** Only animals and stars: nothing here says who a child is. */
export const journeysSchema: z.ZodType<Journeys> = z.record(
  z.templateLiteral([z.enum(ages), ":", z.enum(travellers)]),
  z.strictObject({
    stops: z.record(storyIdSchema, z.literal([1, 2, 3])),
    again: z.array(storyIdSchema).max(1000),
  }),
);

export interface SongResult {
  id: string;
  title: string;
  author: string;
  numbers: SongNumber[];
  /** The title in other books, when this one has another. */
  knownAs?: string;
  /** The line that matches the search best. */
  line: string;
}

/** How a church speaks about its children's classes. */
export interface ChildrenWords {
  group: string;
  ages: Partial<Record<Age, string>>;
  /** What it adds to the templates for new lessons. */
  pages: ChurchPage[];
}

export interface ChurchProfile {
  id: string;
  name: string;
  /** The hymnals it sings from, the usual one first. */
  hymnals: string[];
  /** Hymnals for other languages. */
  local: LocalHymnal[];
  /** The day of the main service, from 0 for Sunday. */
  worshipDay: number;
  templates: ServiceTemplate[];
  children: ChildrenWords;
  /** Slides to begin with, those that this church needs most first. */
  slides: SlideTemplate[];
}

/** What there is for a children's class. */
export interface ChildrenShelf {
  lessons: Lesson[];
  songs: SongResult[];
}

export interface ImportReport {
  added: number;
  /** Songs that were here already. */
  skipped: number;
  /** Names of files that could not be read. */
  failed: string[];
}

export type ProjectorChoice =
  | { type: "window" }
  | { type: "display"; id: number; label: string; width: number; height: number };

export const projectorChoiceSchema: z.ZodType<ProjectorChoice> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("window") }),
  z.object({
    type: z.literal("display"),
    id: z.number(),
    label: z.string().max(500),
    width: z.number(),
    height: z.number(),
  }),
]);

export interface DisplayInfo {
  id: number;
  label: string;
  width: number;
  height: number;
  hasOperator: boolean;
  /** The screen of a laptop. */
  isBuiltIn: boolean;
}

export interface ProjectorStatus {
  displays: DisplayInfo[];
  choice: ProjectorChoice | null;
  output: "on" | "off" | "disconnected" | "blocked";
}

/** A screen with the display that it has. */
export interface MoreScreen extends ExtraScreen {
  choice: ProjectorChoice | null;
}

export interface ScreenStatus extends MoreScreen {
  output: ProjectorStatus["output"];
  view: ScreenView;
  /** Its slides or theme are different now from what it shows. */
  isChanged: boolean;
}

export interface ScreensStatus {
  screens: ScreenStatus[];
  message: ScreenMessage | null;
}

export const moreScreensSchema: z.ZodType<MoreScreen[]> = z
  .array(
    z.object({
      id: z.string().min(1).max(100),
      name: z.string().max(60),
      shows: z.enum(screenKinds),
      theme: z.string().max(100).exactOptional(),
      slides: z.string().max(100).exactOptional(),
      seconds: z.number().min(LEAST_TURN).max(MOST_TURN),
      choice: projectorChoiceSchema.nullable(),
    }),
  )
  .max(MOST_SCREENS)
  .refine((screens) => new Set(screens.map(({ id }) => id)).size === screens.length);

export const screenMessageSchema: z.ZodType<ScreenMessage | null> = z
  .object({
    text: z.string().trim().min(1).max(LONGEST_MESSAGE),
    on: z.array(z.string().max(100)).max(MOST_SCREENS + 1),
  })
  .nullable();

/** What a window shows besides the live slide. */
export interface OutputView {
  view: ScreenView;
  message: string | null;
  /** Its own name, while the operator looks which screen is which. */
  name: string | null;
  /** Only the projector is, so nothing is heard twice. */
  loud: boolean;
}

export type StorageProblem = "damaged" | "newer" | "unavailable" | "notSaving";

/** Raise `version` and keep old methods when this changes, so mixed versions can still talk. */
export interface LiveBridge {
  version: 1;
  getState: () => Promise<LiveState>;
  onState: (listener: (state: LiveState) => void) => () => void;
}

export interface OutputBridge extends LiveBridge {
  /** Tells the main process the first picture is drawn, so the window can be shown. */
  ready: () => Promise<void>;
  getView: () => Promise<OutputView | null>;
  onView: (listener: (view: OutputView) => void) => () => void;
}

export interface OperatorBridge extends LiveBridge {
  send: (command: LiveCommand) => Promise<void>;
  getProjector: () => Promise<ProjectorStatus>;
  onProjector: (listener: (status: ProjectorStatus) => void) => () => void;
  chooseProjector: (choice: ProjectorChoice | null) => Promise<void>;
  /** Of the system. Linux has no one place for them. */
  openDisplaySettings: () => Promise<void>;
  getScreens: () => Promise<ScreensStatus>;
  onScreens: (listener: (status: ScreensStatus) => void) => () => void;
  /** These are all the screens there are, besides the projector. */
  setScreens: (screens: MoreScreen[]) => Promise<void>;
  /** Shows its slides and its theme as they are now. */
  refreshScreen: (id: string) => Promise<void>;
  showMessage: (message: ScreenMessage | null) => Promise<void>;
  /** Every screen shows its name for a moment. */
  showNames: () => Promise<void>;
  getDraft: () => Promise<string>;
  saveDraft: (text: string) => Promise<void>;
  searchSongs: (query: string) => Promise<SongResult[]>;
  /** The songs that were shown last, the newest first. */
  getRecentSongs: () => Promise<SongResult[]>;
  getSong: (id: string) => Promise<Song | null>;
  /** A song with an empty id is new. Returns the song as it was saved. */
  saveSong: (song: Song) => Promise<Song>;
  deleteSong: (id: string) => Promise<void>;
  restoreSong: (id: string) => Promise<void>;
  /** Asks for files. Returns null when the user cancels. */
  importSongs: () => Promise<ImportReport | null>;
  /** Asks for a folder. Returns how many songs were written, or null when the user cancels. */
  exportSongs: () => Promise<number | null>;
  getChildrenShelf: () => Promise<ChildrenShelf>;
  /** How far the children came on their Bible journeys. */
  getJourneys: () => Promise<Journeys>;
  saveJourneys: (journeys: Journeys) => Promise<void>;
  /** The lesson that was changed last comes first. */
  getOwnLessons: () => Promise<OwnLesson[]>;
  saveOwnLesson: (lesson: OwnLesson) => Promise<void>;
  deleteOwnLesson: (id: string) => Promise<void>;
  restoreOwnLesson: (id: string) => Promise<void>;
  /** Keeps a copy of a sound file that the user chose. Returns its id. */
  addSound: (file: File) => Promise<string>;
  getProfiles: () => Promise<ChurchProfile[]>;
  getSongSettings: () => Promise<SongSettings>;
  saveSongSettings: (settings: SongSettings) => Promise<void>;
  getBibles: () => Promise<BibleInfo[]>;
  searchBible: (bible: string, query: string) => Promise<BibleResult[]>;
  /** Null when this Bible does not have it. */
  getChapter: (bible: string, book: string, chapter: number) => Promise<BibleChapter | null>;
  searchPresentations: (query: string) => Promise<PresentationResult[]>;
  getPresentation: (id: string) => Promise<Presentation | null>;
  savePresentation: (presentation: Presentation) => Promise<void>;
  deletePresentation: (id: string) => Promise<void>;
  restorePresentation: (id: string) => Promise<void>;
  /** The service that was changed last comes first. */
  getServices: () => Promise<ServiceSummary[]>;
  getService: (id: string) => Promise<Service | null>;
  saveService: (service: Service) => Promise<void>;
  deleteService: (id: string) => Promise<void>;
  restoreService: (id: string) => Promise<void>;
  getThemes: () => Promise<Theme[]>;
  /** A theme with an empty id is new. Returns the theme as it was saved. */
  saveTheme: (theme: Theme) => Promise<Theme>;
  /** Deletes an own theme, or gives a changed theme of the app its original look back. */
  removeTheme: (id: string) => Promise<void>;
  /** Asks where to save it. False when the user cancels. */
  exportTheme: (theme: Theme) => Promise<boolean>;
  /** Asks for a file. Null when the user cancels. */
  importTheme: () => Promise<Theme | null>;
  getPictures: () => Promise<Picture[]>;
  /** Give the bytes of a WebP picture, or the video or GIF file that the user chose. */
  addPicture: (about: AboutPicture, source: Uint8Array | File) => Promise<Picture>;
  removePicture: (id: string) => Promise<void>;
  /** Null when it is lost. */
  readPicture: (id: string) => Promise<PictureContent | null>;
  /** Asks where to save it. False when the user cancels. */
  saveSlideFile: (file: SlideFile) => Promise<boolean>;
  /** Whether the app ended by accident while something was live. */
  wasInterrupted: () => Promise<boolean>;
  getStorageProblem: () => Promise<StorageProblem | null>;
  onStorageProblem: (listener: (problem: StorageProblem | null) => void) => () => void;
}

export { channels } from "./channels";
