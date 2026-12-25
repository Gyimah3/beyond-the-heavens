import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseOpenLyrics, toOpenLyrics } from "@bth/core";
import type { Song } from "@bth/core";
import { songSchema } from "@bth/protocol";

const LARGEST_FILE = 5_000_000;

export function readSongFiles(files: string[]): { songs: Song[]; failed: string[] } {
  const songs: Song[] = [];
  const failed: string[] = [];
  for (const file of files) {
    try {
      if (statSync(file).size > LARGEST_FILE) throw new Error("The file is too large");
      const song = parseOpenLyrics(readFileSync(file, "utf8"));
      songs.push(songSchema.parse({ ...song, id: randomUUID() }));
    } catch (error) {
      console.error("Could not import a song", error);
      failed.push(basename(file));
    }
  }
  return { songs, failed };
}

/** Writes one file for each song into a new folder, and returns that folder. */
export function writeSongFiles(songs: Song[], parent: string, today: string): string {
  const name = `Beyond Worship songs ${today}`;
  let folder = join(parent, name);
  for (let copy = 2; existsSync(folder); copy += 1) folder = join(parent, `${name} (${copy})`);
  mkdirSync(folder);

  const taken = new Set<string>();
  const now = new Date().toISOString();
  for (const song of songs) {
    const title = fileName(song.title);
    let file = title;
    // Windows and macOS see "River" and "river" as the same name.
    for (let copy = 2; taken.has(file.toLowerCase()); copy += 1) file = `${title} (${copy})`;
    taken.add(file.toLowerCase());
    writeFileSync(join(folder, `${file}.xml`), toOpenLyrics(song, now));
  }
  return folder;
}

function fileName(title: string): string {
  const clean = title
    .normalize("NFC")
    // eslint-disable-next-line no-control-regex -- not allowed in Windows file names
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 80)
    .replace(/^[. ]+|[. ]+$/g, "");
  const reserved = /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean);
  return clean === "" || reserved ? `Song ${clean}`.trim() : clean;
}
