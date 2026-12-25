import { createHash } from "node:crypto";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { builtInThemes, starterPictures } from "@bth/core";
import type { Look, Picture, Theme } from "@bth/core";

export interface Looks {
  /** The church's own themes, newest first, then the ones that come with the app. */
  themes: () => Theme[];
  /** Saving under the id of a theme that comes with the app changes how that one looks. */
  saveTheme: (theme: Theme) => void;
  /** Deletes an own theme. A changed theme of the app gets its original look back. */
  removeTheme: (id: string) => void;
  pictures: () => Picture[];
  /** Keeps a copy, so the file it came from may disappear. */
  addPicture: (picture: Omit<Picture, "id">, bytes: Uint8Array) => Picture;
  /** Takes it off the list. The file stays, because themes and live slides may use it. */
  removePicture: (id: string) => void;
  pictureFile: (id: string) => string | null;
}

const PICTURE_ID = /^[0-9a-f]{64}\.(webp|gif|mp4|webm)$/;

/** The kinds of file that every computer can show, known by how they begin. */
const kinds: [string, RegExp][] = [
  ["webp", /^RIFF[\s\S]{4}WEBP/],
  ["gif", /^GIF8[79]a/],
  ["mp4", /^[\s\S]{4}ftyp/],
  ["webm", /^[^ -~]E\u00DF\u00A3/],
];

export function createLooks(db: DatabaseSync, folder: string): Looks {
  const allThemes = db.prepare("SELECT id, name, look FROM themes ORDER BY number DESC");
  const writeTheme = db.prepare(
    `INSERT INTO themes (id, name, look, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, look = excluded.look,
       updated_at = excluded.updated_at`,
  );
  const deleteTheme = db.prepare("DELETE FROM themes WHERE id = ?");
  const allPictures = db.prepare(
    "SELECT id, name, darkest, brightest FROM pictures WHERE listed = 1 ORDER BY number DESC",
  );
  const writePicture = db.prepare(
    `INSERT INTO pictures (id, name, darkest, brightest, listed, added_at) VALUES (?, ?, ?, ?, 1, ?)
     ON CONFLICT (id) DO UPDATE SET listed = 1`,
  );
  const unlist = db.prepare("UPDATE pictures SET listed = 0 WHERE id = ?");

  return {
    themes: () => {
      const saved = allThemes.all().map(toTheme);
      const isOurs = ({ id }: Theme) => builtInThemes.some((theme) => theme.id === id);
      return [
        ...saved.filter((theme) => !isOurs(theme)),
        ...builtInThemes.map((theme) => saved.find(({ id }) => id === theme.id) ?? theme),
      ];
    },
    saveTheme: ({ id, name, look }) => {
      writeTheme.run(id, name, JSON.stringify(look), new Date().toISOString());
    },
    removeTheme: (id) => {
      deleteTheme.run(id);
    },
    pictures: () => [
      ...allPictures.all().map((row) => ({
        id: `${row["id"]}`,
        name: `${row["name"]}`,
        darkest: Number(row["darkest"]),
        brightest: Number(row["brightest"]),
      })),
      ...starterPictures,
    ],
    addPicture: ({ name, darkest, brightest }, bytes) => {
      const start = Buffer.from(bytes.subarray(0, 12)).toString("latin1");
      const kind = kinds.find(([, pattern]) => pattern.test(start))?.[0];
      if (!kind) throw new Error("This is not a picture or video that can be shown");
      const id = `${createHash("sha256").update(bytes).digest("hex")}.${kind}`;
      const file = join(folder, id);
      if (!existsSync(file)) {
        mkdirSync(folder, { recursive: true });
        // Renamed at the end, so a half-written picture never looks like a good one.
        writeFileSync(`${file}.partial`, bytes);
        renameSync(`${file}.partial`, file);
      }
      writePicture.run(id, name, darkest, brightest, new Date().toISOString());
      return { id, name, darkest, brightest };
    },
    removePicture: (id) => {
      unlist.run(id);
    },
    pictureFile: (id) => {
      if (!PICTURE_ID.test(id)) return null;
      const file = join(folder, id);
      return existsSync(file) ? file : null;
    },
  };
}

function toTheme(row: Record<string, SQLOutputValue>): Theme {
  return {
    id: `${row["id"]}`,
    name: `${row["name"]}`,
    look: JSON.parse(`${row["look"]}`) as Look,
  };
}
