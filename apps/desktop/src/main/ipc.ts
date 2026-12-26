import { ipcMain } from "electron";
import type { BrowserWindow, IpcMainInvokeEvent } from "electron";
import type { Bibles, OwnLessons, Presentations, Services } from "@bth/content";
import type { LiveCommand, LiveState } from "@bth/core";
import {
  channels,
  liveCommandSchema,
  newPictureSchema,
  newSoundSchema,
  ownLessonSchema,
  presentationSchema,
  projectorChoiceSchema,
  serviceSchema,
  slideFileSchema,
  songSchema,
  journeysSchema,
  songSettingsSchema,
  themeSchema,
} from "@bth/protocol";
import type { OperatorBridge, StorageProblem, NewPicture } from "@bth/protocol";
import { z } from "zod";
import type { Output } from "./output";

type Methods = Omit<OperatorBridge, "version">;
type Answer<Method extends keyof Methods> = Awaited<ReturnType<Methods[Method]>>;

/** The part of the operator's bridge that is about songs, without the messages. */
export interface SongDesk {
  search: (query: string) => Answer<"searchSongs">;
  recent: () => Answer<"getRecentSongs">;
  get: (id: string) => Answer<"getSong">;
  save: (...song: Parameters<OperatorBridge["saveSong"]>) => Answer<"saveSong">;
  remove: (id: string) => void;
  restore: (id: string) => void;
  importFiles: () => Promise<Answer<"importSongs">>;
  exportFiles: () => Promise<Answer<"exportSongs">>;
  forChildren: () => Answer<"getChildrenShelf">;
  journeys: () => Answer<"getJourneys">;
  saveJourneys: (...journeys: Parameters<OperatorBridge["saveJourneys"]>) => void;
  profiles: () => Answer<"getProfiles">;
  settings: () => Answer<"getSongSettings">;
  saveSettings: (...settings: Parameters<OperatorBridge["saveSongSettings"]>) => void;
}

/** The part of the operator's bridge that is about themes and pictures. */
export interface LookDesk {
  themes: () => Answer<"getThemes">;
  save: (...theme: Parameters<OperatorBridge["saveTheme"]>) => Answer<"saveTheme">;
  remove: (id: string) => void;
  exportFile: OperatorBridge["exportTheme"];
  importFile: OperatorBridge["importTheme"];
  pictures: () => Answer<"getPictures">;
  addPicture: (picture: NewPicture) => ReturnType<OperatorBridge["addPicture"]>;
  addSound: (sound: { path: string }) => ReturnType<OperatorBridge["addSound"]>;
  removePicture: (id: string) => void;
  readPicture: OperatorBridge["readPicture"];
  saveSlideFile: OperatorBridge["saveSlideFile"];
}

interface IpcOptions {
  operator: () => BrowserWindow | null;
  output: Output;
  getState: () => LiveState;
  send: (command: LiveCommand) => void;
  getDraft: () => string;
  saveDraft: (text: string) => void;
  wasInterrupted: boolean;
  getStorageProblem: () => StorageProblem | null;
  songs: SongDesk;
  looks: LookDesk;
  bibles: Bibles;
  presentations: Presentations;
  lessons: OwnLessons;
  services: Services;
}

const idSchema = z.string().max(100);

const verseSearchSchema = z.object({ bible: idSchema, query: z.string().max(1000) });

const chapterSchema = z.object({
  bible: idSchema,
  book: z.string().max(3),
  chapter: z.int().min(1).max(150),
});

const draftSchema = z.string().max(1_000_000);

/** The only way into the main process from a page. Every handler checks who asks, and for what. */
export function handleMessages(options: IpcOptions): void {
  const { output, songs, looks, bibles, presentations, lessons, services } = options;
  const isFrom = (event: IpcMainInvokeEvent, window: BrowserWindow | null) =>
    window !== null &&
    event.sender === window.webContents &&
    event.senderFrame === window.webContents.mainFrame;

  const handle = (
    channel: string,
    windows: () => (BrowserWindow | null)[],
    run: (value: unknown) => unknown,
  ) => {
    ipcMain.handle(channel, (event, value: unknown) => {
      if (!windows().some((window) => isFrom(event, window))) throw new Error("Not allowed");
      return run(value);
    });
  };
  const operatorOnly = () => [options.operator()];

  handle(channels.getState, () => [options.operator(), output.window], options.getState);
  handle(
    channels.outputReady,
    () => [output.window],
    () => output.show(),
  );
  handle(channels.command, operatorOnly, (value) => options.send(liveCommandSchema.parse(value)));
  handle(channels.getProjector, operatorOnly, () => output.status);
  handle(channels.chooseProjector, operatorOnly, (value) =>
    output.choose(projectorChoiceSchema.nullable().parse(value)),
  );
  handle(channels.getDraft, operatorOnly, options.getDraft);
  handle(channels.saveDraft, operatorOnly, (value) => options.saveDraft(draftSchema.parse(value)));
  handle(channels.searchSongs, operatorOnly, (value) =>
    songs.search(z.string().max(1000).parse(value)),
  );
  handle(channels.getRecentSongs, operatorOnly, songs.recent);
  handle(channels.getSong, operatorOnly, (value) => songs.get(idSchema.parse(value)));
  handle(channels.saveSong, operatorOnly, (value) => songs.save(songSchema.parse(value)));
  handle(channels.deleteSong, operatorOnly, (value) => songs.remove(idSchema.parse(value)));
  handle(channels.restoreSong, operatorOnly, (value) => songs.restore(idSchema.parse(value)));
  handle(channels.importSongs, operatorOnly, songs.importFiles);
  handle(channels.exportSongs, operatorOnly, songs.exportFiles);
  handle(channels.getChildrenShelf, operatorOnly, songs.forChildren);
  handle(channels.getJourneys, operatorOnly, songs.journeys);
  handle(channels.saveJourneys, operatorOnly, (value) =>
    songs.saveJourneys(journeysSchema.parse(value)),
  );
  handle(channels.getOwnLessons, operatorOnly, lessons.list);
  handle(channels.saveOwnLesson, operatorOnly, (value) =>
    lessons.save(ownLessonSchema.parse(value)),
  );
  handle(channels.deleteOwnLesson, operatorOnly, (value) => lessons.remove(idSchema.parse(value)));
  handle(channels.restoreOwnLesson, operatorOnly, (value) =>
    lessons.restore(idSchema.parse(value)),
  );
  handle(channels.addSound, operatorOnly, (value) => looks.addSound(newSoundSchema.parse(value)));
  handle(channels.getProfiles, operatorOnly, songs.profiles);
  handle(channels.getSongSettings, operatorOnly, songs.settings);
  handle(channels.saveSongSettings, operatorOnly, (value) =>
    songs.saveSettings(songSettingsSchema.parse(value)),
  );
  handle(channels.getBibles, operatorOnly, bibles.list);
  handle(channels.searchBible, operatorOnly, (value) => {
    const { bible, query } = verseSearchSchema.parse(value);
    return bibles.search(bible, query);
  });
  handle(channels.getChapter, operatorOnly, (value) => {
    const { bible, book, chapter } = chapterSchema.parse(value);
    return bibles.chapter(bible, book, chapter);
  });
  handle(channels.searchPresentations, operatorOnly, (value) =>
    presentations.search(z.string().max(1000).parse(value)),
  );
  handle(channels.getPresentation, operatorOnly, (value) =>
    presentations.get(idSchema.parse(value)),
  );
  handle(channels.savePresentation, operatorOnly, (value) =>
    presentations.save(presentationSchema.parse(value)),
  );
  handle(channels.deletePresentation, operatorOnly, (value) =>
    presentations.remove(idSchema.parse(value)),
  );
  handle(channels.restorePresentation, operatorOnly, (value) =>
    presentations.restore(idSchema.parse(value)),
  );
  handle(channels.getServices, operatorOnly, services.list);
  handle(channels.getService, operatorOnly, (value) => services.get(idSchema.parse(value)));
  handle(channels.saveService, operatorOnly, (value) => services.save(serviceSchema.parse(value)));
  handle(channels.deleteService, operatorOnly, (value) => services.remove(idSchema.parse(value)));
  handle(channels.restoreService, operatorOnly, (value) => services.restore(idSchema.parse(value)));
  handle(channels.getThemes, operatorOnly, looks.themes);
  handle(channels.saveTheme, operatorOnly, (value) => looks.save(themeSchema.parse(value)));
  handle(channels.removeTheme, operatorOnly, (value) => looks.remove(idSchema.parse(value)));
  handle(channels.exportTheme, operatorOnly, (value) => looks.exportFile(themeSchema.parse(value)));
  handle(channels.importTheme, operatorOnly, looks.importFile);
  handle(channels.getPictures, operatorOnly, looks.pictures);
  handle(channels.addPicture, operatorOnly, (value) =>
    looks.addPicture(newPictureSchema.parse(value)),
  );
  handle(channels.removePicture, operatorOnly, (value) =>
    looks.removePicture(idSchema.parse(value)),
  );
  handle(channels.readPicture, operatorOnly, (value) => looks.readPicture(idSchema.parse(value)));
  handle(channels.saveSlideFile, operatorOnly, (value) =>
    looks.saveSlideFile(slideFileSchema.parse(value)),
  );
  handle(channels.wasInterrupted, operatorOnly, () => options.wasInterrupted);
  handle(channels.getStorageProblem, operatorOnly, options.getStorageProblem);
}
