import { fontNames, themes } from "@bth/core";
import type { FontName, LiveCommand, LiveState, Song, SongNumber, ThemeName } from "@bth/core";
import { z } from "zod";

const colorSchema = z.string().regex(/^#[0-9a-f]{6}$/i);
const fontSchema = z.enum(fontNames);

const slideSchema = z.object({
  id: z.string().max(100),
  text: z.string().max(20_000),
  section: z.string().max(20).exactOptional(),
  footer: z.string().max(3000).exactOptional(),
  background: colorSchema,
  color: colorSchema,
  font: fontSchema,
  glow: colorSchema.exactOptional(),
});

const deckSchema = z.object({
  itemId: z.string().max(100),
  kind: z.string().max(50),
  title: z.string().max(500),
  slides: z.array(slideSchema).max(500),
});

export const liveCommandSchema: z.ZodType<LiveCommand> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("goLive"), deck: deckSchema, index: z.int() }),
  z.object({ type: z.literal("next") }),
  z.object({ type: z.literal("previous") }),
  z.object({ type: z.literal("black") }),
  z.object({ type: z.literal("clear") }),
  z.object({ type: z.literal("logo") }),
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
});

/** How words look on the screen, and what kind of church this is. */
export interface SongSettings {
  profile: string;
  theme: ThemeName;
  /** Null uses the letters of the theme. */
  font: FontName | null;
  /** The most lines on one slide of a song. */
  lines: number;
}

export const defaultSongSettings: SongSettings = {
  profile: "general",
  theme: "sapphire",
  font: null,
  lines: 4,
};

export const songSettingsSchema: z.ZodType<SongSettings> = z.object({
  profile: z.string().max(100),
  theme: z.enum(Object.keys(themes) as ThemeName[]),
  font: fontSchema.nullable(),
  lines: z.int().min(1).max(12),
});

export interface SongResult {
  id: string;
  title: string;
  author: string;
  numbers: SongNumber[];
  /** The line that matches the search best. */
  line: string;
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
  getSong: (id: string) => Promise<Song | null>;
  /** A song with an empty id is new. Returns the song as it was saved. */
  saveSong: (song: Song) => Promise<Song>;
  deleteSong: (id: string) => Promise<void>;
  restoreSong: (id: string) => Promise<void>;
  /** Asks for files. Returns null when the user cancels. */
  importSongs: () => Promise<ImportReport | null>;
  /** Asks for a folder. Returns how many songs were written, or null when the user cancels. */
  exportSongs: () => Promise<number | null>;
  getProfiles: () => Promise<{ id: string; name: string }[]>;
  getSongSettings: () => Promise<SongSettings>;
  saveSongSettings: (settings: SongSettings) => Promise<void>;
  getStorageProblem: () => Promise<StorageProblem | null>;
  onStorageProblem: (listener: (problem: StorageProblem | null) => void) => () => void;
}

export { channels } from "./channels";
