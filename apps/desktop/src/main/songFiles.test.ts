import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Song } from "@bth/core";
import { afterEach, beforeEach, expect, test } from "vitest";
import { readSongFiles, writeSongFiles } from "./songFiles";

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "bth-"));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const song = (title: string, words: string): Song => ({
  id: title,
  title,
  author: "",
  copyright: "",
  ccli: "",
  language: "",
  sections: [{ name: "v1", text: words }],
  order: [],
  numbers: [],
});

test("written songs can be read again, whatever their titles are", () => {
  const titles = ["River", "river", 'A/B\\C: "what?" <1>', "CON", "...", "é".repeat(300)];
  const target = writeSongFiles(
    titles.map((title) => song(title, `${title} words`)),
    folder,
    "2026-12-25",
  );
  const files = readdirSync(target);
  expect(files).toHaveLength(titles.length);
  for (const file of files) expect(file).toMatch(/^[^<>:"/\\|?*]{1,120}\.xml$/);
  const { songs, failed } = readSongFiles(files.map((file) => join(target, file)));
  expect(failed).toEqual([]);
  expect(songs.map(({ title }) => title).toSorted()).toEqual(titles.toSorted());
  expect(new Set(songs.map(({ id }) => id)).size).toBe(titles.length);
});

test("never writes over an earlier export", () => {
  const first = writeSongFiles([song("A", "one")], folder, "2026-12-25");
  const second = writeSongFiles([song("A", "two")], folder, "2026-12-25");
  expect(second).not.toBe(first);
  expect(readFileSync(join(first, "A.xml"), "utf8")).toContain("one");
});

test("names the files that cannot be read, and still reads the others", () => {
  const good = join(writeSongFiles([song("A", "one")], folder, "2026-12-25"), "A.xml");
  const bad = join(folder, "bad.xml");
  writeFileSync(bad, "not a song");
  const result = readSongFiles([bad, good, join(folder, "missing.xml")]);
  expect(result.songs).toHaveLength(1);
  expect(result.failed).toEqual(["bad.xml", "missing.xml"]);
});
