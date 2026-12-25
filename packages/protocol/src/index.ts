import { layouts } from "@bth/core";
import type {
  Age,
  BibleChapter,
  BibleInfo,
  BibleResult,
  LiveCommand,
  LiveState,
  Lesson,
  Picture,
  Presentation,
  PresentationResult,
  QuizBoard,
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

const teamNumber = z.int().min(0).max(3);
const boardSchema: z.ZodType<QuizBoard> = z.object({
  phase: z.enum(["start", "reading", "asking", "answering", "told", "over"]),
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
  spot: z
    .object({
      x: z.number().min(0).max(100),
      y: z.number().min(0).max(100),
      zoom: z.number().min(1).max(20),
    })
    .exactOptional(),
  why: z.string().max(500),
  verse: z.string().max(300),
  teams: z
    .array(z.object({ name: z.string().max(100), score: z.int(), streak: z.int() }))
    .min(1)
    .max(4),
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

export const serviceSchema: z.ZodType<Service> = z.object({
  id: z.string().min(1).max(100),
  name: z.string().max(200),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(90),
        label: z.string().max(200),
        content: contentSchema.nullable(),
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
  theme: z.string().max(100),
  lines: z.int().min(1).max(12),
  bible: z.string().max(100).default("kjv"),
  logo: pictureIdSchema.nullable().default(null),
  service: z.string().max(100).nullable().default(null),
});

export interface SongResult {
  id: string;
  title: string;
  author: string;
  numbers: SongNumber[];
  /** The line that matches the search best. */
  line: string;
}

/** How a church speaks about its children's classes. */
export interface ChildrenWords {
  group: string;
  ages: Partial<Record<Age, string>>;
}

export interface ChurchProfile {
  id: string;
  name: string;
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
}

export interface ProjectorStatus {
  displays: DisplayInfo[];
  choice: ProjectorChoice | null;
  output: "on" | "off" | "disconnected" | "blocked";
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
}

export interface OperatorBridge extends LiveBridge {
  send: (command: LiveCommand) => Promise<void>;
  getProjector: () => Promise<ProjectorStatus>;
  onProjector: (listener: (status: ProjectorStatus) => void) => () => void;
  chooseProjector: (choice: ProjectorChoice | null) => Promise<void>;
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
