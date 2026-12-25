import { randomUUID } from "node:crypto";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import type { Looks } from "@bth/content";
import type { Theme } from "@bth/core";
import { lookSchema, pictureSchema } from "@bth/protocol";
import { z } from "zod";

const LARGEST_FILE = 310_000_000;

const headSchema = z.object({
  format: z.literal("beyond-worship-theme"),
  version: z.literal(1),
  name: z.string().trim().min(1).max(200),
  look: lookSchema,
  picture: pictureSchema.optional(),
});

/** One file with everything: a line of JSON, then the picture or video as it is. */
export function writeThemeFile(file: string, { name, look }: Theme, looks: Looks): void {
  const from = look.picture ? looks.pictureFile(look.picture) : null;
  const known = looks.pictures().find(({ id }) => id === look.picture);
  const picture = {
    name: known?.name ?? name,
    // Without a record of its brightness, expect everything from black to white.
    darkest: known?.darkest ?? 0,
    brightest: known?.brightest ?? 1,
  };
  const head = { format: "beyond-worship-theme", version: 1, name, look };
  const line = Buffer.from(`${JSON.stringify(from ? { ...head, picture } : head)}\n`);
  writeFileSync(file, from ? Buffer.concat([line, readFileSync(from)]) : line);
}

export function readThemeFile(file: string, looks: Looks): Theme {
  if (statSync(file).size > LARGEST_FILE) throw new Error("The file is too large");
  const content = readFileSync(file);
  const end = content.indexOf("\n");
  const line = content.subarray(0, end < 0 ? content.length : end).toString("utf8");
  const { name, look, picture } = headSchema.parse(JSON.parse(line));
  if (picture) look.picture = looks.addPicture(picture, content.subarray(end + 1)).id;
  const theme = { id: randomUUID(), name, look };
  looks.saveTheme(theme);
  return theme;
}
