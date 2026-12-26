import { randomUUID } from "node:crypto";
import { dialog } from "electron";
import type { BrowserWindow, OpenDialogOptions } from "electron";
import { childrenHymns, lessons, profiles, slideTemplates } from "@bth/content";
import { hymnalsOf } from "@bth/core";
import { defaultSongSettings, journeysSchema, songSettingsSchema } from "@bth/protocol";
import { en } from "@bth/ui/en";
import type { SongDesk } from "./ipc";
import { readSongFiles, writeSongFiles } from "./songFiles";
import type { Storage } from "./storage";

/** As many as fit on the home screen of a small laptop. */
const RECENT_SONGS = 4;

/** Everything the operator can do with songs. */
export function createSongDesk(
  { settings, songs }: Storage,
  operator: () => BrowserWindow | null,
  today: string,
): SongDesk {
  const readSettings = () => {
    const saved = songSettingsSchema.safeParse(settings.get("songs"));
    return saved.success ? saved.data : defaultSongSettings;
  };
  const ask = async (options: OpenDialogOptions): Promise<string[]> => {
    const window = operator();
    if (!window) return [];
    return (await dialog.showOpenDialog(window, options)).filePaths;
  };

  return {
    search: (query) => {
      const { profile, country, languages } = readSettings();
      const church = profiles.find(({ id }) => id === profile);
      return songs.search(query, church ? hymnalsOf(church, country, languages) : []);
    },
    recent: () => songs.recent(RECENT_SONGS),
    get: songs.get,
    forChildren: () => ({
      lessons,
      songs: childrenHymns.flatMap((number) => {
        const id = `christ-in-song-1908:${String(number).padStart(3, "0")}`;
        // A church may have deleted it.
        const song = songs.get(id);
        if (!song) return [];
        const { title, author, numbers, sections } = song;
        return [{ id, title, author, numbers, line: sections[0]?.text.split("\n")[0] ?? "" }];
      }),
    }),
    save: (song) => {
      const saved = song.id === "" ? { ...song, id: randomUUID() } : song;
      songs.save(saved);
      return saved;
    },
    remove: songs.remove,
    restore: songs.restore,
    importFiles: async () => {
      const files = await ask({
        title: en.importSongs,
        buttonLabel: en.importButton,
        filters: [{ name: "OpenLyrics", extensions: ["xml"] }],
        properties: ["openFile", "multiSelections"],
      });
      if (files.length === 0) return null;
      const { songs: found, failed } = readSongFiles(files);
      const added = songs.add(found);
      return { added, skipped: found.length - added, failed };
    },
    exportFiles: async () => {
      const [folder] = await ask({
        title: en.exportSongs,
        buttonLabel: en.exportButton,
        properties: ["openDirectory", "createDirectory"],
      });
      if (!folder) return null;
      const all = songs.all();
      writeSongFiles(all, folder, today);
      return all.length;
    },
    profiles: () =>
      profiles.map((profile) => {
        const { id, name, hymnals, local, worshipDay, templates, children } = profile;
        return {
          id,
          name,
          hymnals,
          local,
          worshipDay,
          templates,
          children,
          slides: slideTemplates(profile),
        };
      }),
    journeys: () => {
      const saved = journeysSchema.safeParse(settings.get("journeys"));
      return saved.success ? saved.data : {};
    },
    saveJourneys: (value) => settings.set("journeys", value),
    settings: readSettings,
    saveSettings: (value) => settings.set("songs", value),
  };
}
