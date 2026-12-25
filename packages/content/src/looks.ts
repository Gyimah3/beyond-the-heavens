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
  /** Keeps a copy of a sound for a lesson. Returns its id. */
  addSound: (bytes: Uint8Array) => string;
  /** Takes it off the list. The file stays, because themes and live slides may use it. */
  removePicture: (id: string) => void;
  /** Where a picture, a video or a sound lies. */
  pictureFile: (id: string) => string | null;
}

const FILE_ID = /^[0-9a-f]{64}\.(webp|gif|mp4|webm|mp3|m4a|ogg|wav)$/;

type Kinds = [string, RegExp][];

/** The kinds of file that every computer can show, known by how they begin. */
const pictureKinds: Kinds = [
  ["webp", /^RIFF[\s\S]{4}WEBP/],
  ["gif", /^GIF8[79]a/],
  ["mp4", /^[\s\S]{4}ftyp/],
  ["webm", /^[^ -~]E\u00DF\u00A3/],
];

const soundKinds: Kinds = [
  ["mp3", /^(ID3|\u00FF[\u00E0-\u00FF])/],
  ["m4a", /^[\s\S]{4}ftyp/],
  ["ogg", /^OggS/],
  ["wav", /^RIFF[\s\S]{4}WAVE/],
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

  /** Named by its content, so the same file is kept once. Null when it is of another kind. */
  const keep = (bytes: Uint8Array, kinds: Kinds): string | null => {
    const start = Buffer.from(bytes.subarray(0, 12)).toString("latin1");
    const kind = kinds.find(([, pattern]) => pattern.test(start))?.[0];
    if (!kind) return null;
    const id = `${createHash("sha256").update(bytes).digest("hex")}.${kind}`;
    const file = join(folder, id);
    if (!existsSync(file)) {
      mkdirSync(folder, { recursive: true });
      // Renamed at the end, so a half-written file never looks like a good one.
      writeFileSync(`${file}.partial`, bytes);
      renameSync(`${file}.partial`, file);
    }
    return id;
  };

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
      const id = keep(bytes, pictureKinds);
      if (!id) throw new Error("This is not a picture or video that can be shown");
      writePicture.run(id, name, darkest, brightest, new Date().toISOString());
      return { id, name, darkest, brightest };
    },
    addSound: (bytes) => {
      const id = keep(bytes, soundKinds);
      if (!id) throw new Error("This is not a sound that can be played");
      return id;
    },
    removePicture: (id) => {
      unlist.run(id);
    },
    pictureFile: (id) => {
      if (!FILE_ID.test(id)) return null;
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
